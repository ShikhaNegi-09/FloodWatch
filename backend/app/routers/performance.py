
from datetime import date
from pathlib import Path
import copy
import threading
import time

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error


router = APIRouter(
    prefix="/api/performance",
    tags=["Model Performance"],
)

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DATA_PATH = PROJECT_ROOT / "ml" / "data" / "feature_matrix_full.csv"

TRAIN_END = pd.Timestamp("2005-12-31")
HORIZONS = (1, 3, 5)


# =========================================
# Performance evaluation cache
# =========================================

PERFORMANCE_CACHE = {}
PERFORMANCE_CACHE_LOCK = threading.Lock()

CACHE_TTL_SECONDS = 6 * 60 * 60
MAX_CACHE_ENTRIES = 20


def get_cache_key(start_date, end_date):
    """Create a cache key using dates and dataset file information."""

    try:
        dataset_stat = DATA_PATH.stat()
    except OSError as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to access the historical feature dataset.",
        ) from exc

    return (
        start_date.isoformat(),
        end_date.isoformat(),
        dataset_stat.st_mtime_ns,
        dataset_stat.st_size,
    )


def get_cached_performance(cache_key):
    """Return cached results if they are still valid."""

    current_time = time.monotonic()

    with PERFORMANCE_CACHE_LOCK:
        cached = PERFORMANCE_CACHE.get(cache_key)

        if cached is None:
            return None

        created_at, result = cached

        if current_time - created_at > CACHE_TTL_SECONDS:
            PERFORMANCE_CACHE.pop(cache_key, None)
            return None

        return copy.deepcopy(result)


def save_cached_performance(cache_key, result):
    """Store successful evaluation results."""

    current_time = time.monotonic()

    with PERFORMANCE_CACHE_LOCK:

        expired_keys = [
            key
            for key, (created_at, _) in PERFORMANCE_CACHE.items()
            if current_time - created_at > CACHE_TTL_SECONDS
        ]

        for key in expired_keys:
            PERFORMANCE_CACHE.pop(key, None)

        while len(PERFORMANCE_CACHE) >= MAX_CACHE_ENTRIES:
            oldest_key = next(iter(PERFORMANCE_CACHE))
            PERFORMANCE_CACHE.pop(oldest_key, None)

        PERFORMANCE_CACHE[cache_key] = (
            current_time,
            copy.deepcopy(result),
        )


# =========================================
# Model features
# =========================================

CANDIDATE_FEATURES = [
    "rainfall_mm",
    "temperature_c",
    "et_mm",
    "soil_moisture",
    "bagre_storage",
    "bagre_storage_30d",
    *[f"discharge_lag{i}" for i in range(1, 11)],
    *[f"rainfall_lag{i}" for i in range(1, 6)],
]


# =========================================
# Dataset loading and validation
# =========================================

def load_dataset():
    """Load and validate the historical feature dataset."""

    if not DATA_PATH.exists():
        raise HTTPException(
            status_code=500,
            detail="The historical feature dataset was not found.",
        )

    try:
        df = pd.read_csv(DATA_PATH)

        required = {"date", "discharge_grdc"}

        if not required.issubset(df.columns):
            raise HTTPException(
                status_code=500,
                detail="Dataset must contain date and discharge_grdc columns.",
            )

        df["date"] = pd.to_datetime(
            df["date"],
            errors="coerce",
        )

        if df["date"].isna().any():
            raise HTTPException(
                status_code=500,
                detail="Dataset contains invalid dates.",
            )

        if df["date"].duplicated().any():
            raise HTTPException(
                status_code=500,
                detail="Dataset contains duplicate dates.",
            )

        df = df.sort_values("date").reset_index(drop=True)

        df["discharge_grdc"] = pd.to_numeric(
            df["discharge_grdc"],
            errors="coerce",
        )

        # Calendar-based seasonal features.
        df["month"] = df["date"].dt.month

        day = df["date"].dt.dayofyear

        df["sin_doy"] = np.sin(
            2 * np.pi * day / 365.25
        )

        df["cos_doy"] = np.cos(
            2 * np.pi * day / 365.25
        )

        features = [
            column
            for column in CANDIDATE_FEATURES
            if column in df.columns
        ]

        features += [
            "month",
            "sin_doy",
            "cos_doy",
        ]

        if not features:
            raise HTTPException(
                status_code=500,
                detail="No usable predictor columns were found.",
            )

        for column in features:
            df[column] = pd.to_numeric(
                df[column],
                errors="coerce",
            )

        return df, features

    except HTTPException:
        raise

    except (
        OSError,
        ValueError,
        KeyError,
        pd.errors.ParserError,
    ) as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to load the historical feature dataset.",
        ) from exc


# =========================================
# Calendar-correct target alignment
# =========================================

def align_calendar_target(df, horizon):
    """
    Match each forecast origin to the exact calendar target date.

    Missing calendar dates are not replaced by the next available row.
    """

    origins = df.copy()

    origins["target_date"] = (
        origins["date"]
        + pd.to_timedelta(horizon, unit="D")
    )

    target_lookup = df[
        ["date", "discharge_grdc"]
    ].rename(
        columns={
            "date": "target_date",
            "discharge_grdc": "target_discharge",
        }
    )

    aligned = origins.merge(
        target_lookup,
        on="target_date",
        how="left",
        validate="one_to_one",
    )

    return aligned


# =========================================
# Model performance endpoint
# =========================================

@router.get("/")
def get_model_performance(
    start_date: date = Query(
        ...,
        description="First forecast origin date",
    ),
    end_date: date = Query(
        ...,
        description="Last forecast origin date",
    ),
):
    """
    Evaluate historical forecasts using exact calendar-date alignment.

    Training origins and their target observations must both be
    available by 2005-12-31.

    Test forecast origins must fall within the selected date range.
    Their target observations must also be available and must not
    extend beyond the selected end date.
    """

    start = pd.Timestamp(start_date)
    end = pd.Timestamp(end_date)

    # Validate the selected date range.
    if start > end:
        raise HTTPException(
            status_code=422,
            detail="start_date must be on or before end_date.",
        )

    if start <= TRAIN_END:
        raise HTTPException(
            status_code=422,
            detail=(
                "The evaluation start date must be after 2005-12-31, "
                "because the current training cutoff is fixed at that date."
            ),
        )

    # =====================================
    # Check cached evaluation results
    # =====================================

    cache_key = get_cache_key(start_date, end_date)

    cached_result = get_cached_performance(cache_key)

    if cached_result is not None:
        return cached_result

    # =====================================
    # Load dataset for a new evaluation
    # =====================================

    df, features = load_dataset()

    if start > df["date"].max() or end <= TRAIN_END:
        raise HTTPException(
            status_code=422,
            detail=(
                "The selected date range is outside the supported "
                "evaluation period."
            ),
        )

    results = []

    # =====================================
    # Evaluate each forecast horizon
    # =====================================

    for horizon in HORIZONS:

        aligned = align_calendar_target(
            df,
            horizon,
        )

        # Training origins and targets must both be
        # on or before the fixed training cutoff.
        train_mask = (
            (aligned["date"] <= TRAIN_END)
            & (aligned["target_date"] <= TRAIN_END)
            & aligned["target_discharge"].notna()
        )

        # Test origins must fall inside the selected
        # date range, with targets available by its end.
        test_mask = (
            (aligned["date"] >= start)
            & (aligned["date"] <= end)
            & (aligned["target_date"] <= end)
            & aligned["target_discharge"].notna()
        )

        X_train = aligned.loc[
            train_mask,
            features,
        ].copy()

        y_train = aligned.loc[
            train_mask,
            "target_discharge",
        ].astype(float)

        X_test = aligned.loc[
            test_mask,
            features,
        ].copy()

        y_test = aligned.loc[
            test_mask,
            "target_discharge",
        ].astype(float)

        # Exclude rows where every predictor is missing.
        train_usable = X_train.notna().any(axis=1)
        test_usable = X_test.notna().any(axis=1)

        X_train = X_train.loc[train_usable]
        y_train = y_train.loc[train_usable]

        X_test = X_test.loc[test_usable]
        y_test = y_test.loc[test_usable]

        if len(X_train) < 30:
            raise HTTPException(
                status_code=422,
                detail=(
                    f"Insufficient training data for the "
                    f"{horizon}-day horizon."
                ),
            )

        if X_test.empty:
            results.append({
                "horizon_days": horizon,
                "training_rows": int(len(X_train)),
                "test_rows": 0,
                "model_mae": None,
                "model_rmse": None,
                "baseline_mae": None,
                "baseline_rmse": None,
                "message": (
                    "No valid observed targets in the selected period."
                ),
            })

            continue

        try:
            # Fit imputation using training data only.
            imputer = SimpleImputer(
                strategy="median",
            )

            X_train_imputed = imputer.fit_transform(
                X_train,
            )

            X_test_imputed = imputer.transform(
                X_test,
            )

            model = RandomForestRegressor(
                n_estimators=250,
                random_state=42,
                n_jobs=-1,
                max_features="sqrt",
                min_samples_leaf=2,
            )

            model.fit(
                X_train_imputed,
                y_train,
            )

            predictions = model.predict(
                X_test_imputed,
            )

            # Persistence baseline:
            # observed discharge at the forecast origin.
            baseline = aligned.loc[
                X_test.index,
                "discharge_grdc",
            ].astype(float)

            actual_values = y_test.to_numpy()
            predicted_values = predictions
            baseline_values = baseline.to_numpy()

            valid = (
                np.isfinite(actual_values)
                & np.isfinite(predicted_values)
                & np.isfinite(baseline_values)
            )

            actual = actual_values[valid]
            predicted = predicted_values[valid]
            baseline_values = baseline_values[valid]

            if len(actual) == 0:
                results.append({
                    "horizon_days": horizon,
                    "training_rows": int(len(X_train)),
                    "test_rows": 0,
                    "model_mae": None,
                    "model_rmse": None,
                    "baseline_mae": None,
                    "baseline_rmse": None,
                    "message": (
                        "No finite prediction and observation pairs."
                    ),
                })

                continue

            results.append({
                "horizon_days": horizon,
                "training_rows": int(len(X_train)),
                "test_rows": int(len(actual)),

                "model_mae": float(
                    mean_absolute_error(
                        actual,
                        predicted,
                    )
                ),

                "model_rmse": float(
                    np.sqrt(
                        mean_squared_error(
                            actual,
                            predicted,
                        )
                    )
                ),

                "baseline_mae": float(
                    mean_absolute_error(
                        actual,
                        baseline_values,
                    )
                ),

                "baseline_rmse": float(
                    np.sqrt(
                        mean_squared_error(
                            actual,
                            baseline_values,
                        )
                    )
                ),
            })

        except (ValueError, TypeError) as exc:
            raise HTTPException(
                status_code=500,
                detail=(
                    f"Evaluation failed for the "
                    f"{horizon}-day horizon."
                ),
            ) from exc

    # =====================================
    # Build and cache final response
    # =====================================

    response = {
        "project": "FloodWatch",
        "data_type": "date_filtered_historical_evaluation",
        "start_date": start.date().isoformat(),
        "end_date": end.date().isoformat(),
        "training_cutoff": TRAIN_END.date().isoformat(),
        "features_used": len(features),
        "baseline": (
            "Persistence: origin-date observed discharge"
        ),
        "results": results,
    }

    save_cached_performance(cache_key, response)

    return response
