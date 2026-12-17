from datetime import date, datetime
from functools import lru_cache
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.flood_event import FloodEvent


router = APIRouter(
    prefix="/api/flood-events",
    tags=["Flood Events"],
)


# =========================================================
# FILE PATHS
# =========================================================

PROJECT_ROOT = Path(__file__).resolve().parents[3]
NOTEBOOKS_DIR = PROJECT_ROOT / "ml" / "notebooks"

# Required LOFO research files
FOLD_FILE = NOTEBOOKS_DIR / "LOFO_calendar_correct_fold_results.csv"
PREDICTION_FILE = NOTEBOOKS_DIR / "LOFO_calendar_correct_predictions.csv"
IMPORTANCE_FILE = NOTEBOOKS_DIR / "event_level_feature_importance.csv"
CHARACTERISTICS_FILE = NOTEBOOKS_DIR / "event_characteristics.csv"

# Optional V4 research files
V4_PREDICTIONS_FILE = NOTEBOOKS_DIR / "V4_difficulty_predictions.csv"
V4_CLASSIFIER_SUMMARY_FILE = (
    NOTEBOOKS_DIR / "V4_difficulty_classifier_summary.csv"
)
V4_CORRELATIONS_FILE = (
    NOTEBOOKS_DIR / "V4_event_difficulty_correlations.csv"
)

HORIZONS = [1, 3, 5]


# =========================================================
# HELPER FUNCTIONS
# =========================================================

def format_date(value):
    """Convert date values into ISO strings."""

    if value is None or pd.isna(value):
        return None

    if isinstance(value, (date, datetime)):
        return value.isoformat()[:10]

    return str(value)


def safe_float(value):
    """Convert values into JSON-safe floats."""

    try:
        if value is None or pd.isna(value):
            return None

        number = float(value)

        if not (-float("inf") < number < float("inf")):
            return None

        return number

    except (TypeError, ValueError, OverflowError):
        return None


def safe_int(value):
    """Convert values into JSON-safe integers."""

    try:
        number = safe_float(value)

        if number is None:
            return None

        return int(number)

    except (TypeError, ValueError, OverflowError):
        return None


# =========================================================
# REQUIRED RESEARCH CSV READER
# =========================================================

@lru_cache(maxsize=16)
def read_csv_file(path):
    """
    Read a required research CSV.

    Missing required LOFO files produce an informative HTTP 500.
    """

    if not path.exists():
        raise HTTPException(
            status_code=500,
            detail=f"Required research file not found: {path.name}",
        )

    try:
        return pd.read_csv(path)

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to read research file: {path.name}",
        ) from exc


# =========================================================
# OPTIONAL RESEARCH CSV READER
# =========================================================

@lru_cache(maxsize=16)
def read_optional_csv_file(path):
    """
    Read an optional research CSV.

    If the file does not exist or cannot be read,
    return an empty DataFrame instead of HTTP 500.
    """

    if not path.exists():
        return pd.DataFrame()

    try:
        return pd.read_csv(path)

    except Exception:
        return pd.DataFrame()


# =========================================================
# LOFO EVENT DIFFICULTY
# =========================================================

def get_event_difficulty(fold_df, episode_id, horizon):
    """
    Calculate retrospective LOFO event difficulty.

    LOW:
        MAE <= 0.75 * median MAE

    MEDIUM:
        MAE <= 1.25 * median MAE

    HIGH:
        MAE > 1.25 * median MAE
    """

    required = {"episode_id", "horizon_days"}

    if not required.issubset(fold_df.columns):
        return None

    mae_column = (
        "MAE"
        if "MAE" in fold_df.columns
        else "mae"
    )

    if mae_column not in fold_df.columns:
        return None

    horizon_df = fold_df[
        pd.to_numeric(
            fold_df["horizon_days"],
            errors="coerce",
        ) == horizon
    ].copy()

    if horizon_df.empty:
        return None

    event_mae = pd.to_numeric(
        horizon_df[mae_column],
        errors="coerce",
    ).dropna()

    if event_mae.empty:
        return None

    median_mae = float(event_mae.median())

    selected = horizon_df[
        pd.to_numeric(
            horizon_df["episode_id"],
            errors="coerce",
        ) == episode_id
    ]

    if selected.empty:
        return None

    row = selected.iloc[0]

    mae = safe_float(row[mae_column])

    if mae is None:
        return None

    if mae <= 0.75 * median_mae:
        difficulty = "LOW"

    elif mae <= 1.25 * median_mae:
        difficulty = "MEDIUM"

    else:
        difficulty = "HIGH"

    return {
        "mae": mae,
        "rmse": safe_float(row.get("RMSE", row.get("rmse"))),
        "r2": safe_float(row.get("R2", row.get("r2"))),
        "warning_accuracy": safe_float(
            row.get("warning_accuracy")
        ),
        "n_test": safe_int(row.get("n_test")),
        "median_mae": median_mae,
        "difficulty": difficulty,
    }


# =========================================================
# FLOOD EVENTS ENDPOINT
# =========================================================

@router.get("/")
def get_flood_events(db: Session = Depends(get_db)):
    """Retrieve historical flood events from the database."""

    try:

        events = (
            db.query(FloodEvent)
            .order_by(
                FloodEvent.start_date.asc(),
                FloodEvent.episode_id.asc(),
            )
            .all()
        )

        results = []

        for event in events:

            results.append({
                "episode_id": event.episode_id,

                "start_date": format_date(
                    event.start_date
                ),

                "end_date": format_date(
                    event.end_date
                ),

                "duration_days": safe_int(
                    event.duration_days
                ),

                "peak_discharge": safe_float(
                    event.peak_discharge
                ),

                "peak_date": format_date(
                    event.peak_date
                ),
            })

        return results

    except SQLAlchemyError as exc:

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve flood events from the database.",
        ) from exc


# =========================================================
# EVENT ANALYSIS ENDPOINT
# =========================================================

@router.get("/{episode_id}/analysis")
def get_flood_event_analysis(episode_id: int):
    """
    Retrieve event-level research results.

    LOFO:
        Required research data.

    V4:
        Optional event-difficulty classification data.
    """

    # -----------------------------------------------------
    # 1. READ REQUIRED LOFO FILES
    # -----------------------------------------------------

    folds = read_csv_file(FOLD_FILE)

    predictions = read_csv_file(
        PREDICTION_FILE
    )

    importance = read_csv_file(
        IMPORTANCE_FILE
    )

    characteristics = read_csv_file(
        CHARACTERISTICS_FILE
    )

    # -----------------------------------------------------
    # 2. VALIDATE REQUIRED LOFO COLUMNS
    # -----------------------------------------------------

    required_columns = {

        "folds": {
            "episode_id",
            "horizon_days",
            "MAE",
            "RMSE",
        },

        "predictions": {
            "date",
            "episode_id",
            "horizon_days",
            "actual_future_discharge",
            "predicted_discharge",
            "absolute_error",
        },

        "importance": {
            "episode_id",
            "horizon_days",
            "feature",
            "importance",
        },

        "characteristics": {
            "episode_id",
        },
    }

    datasets = {
        "folds": folds,
        "predictions": predictions,
        "importance": importance,
        "characteristics": characteristics,
    }

    for name, required in required_columns.items():

        missing = required - set(datasets[name].columns)

        if missing:

            raise HTTPException(
                status_code=500,
                detail=(
                    f"{name} CSV is missing required columns: "
                    f"{', '.join(sorted(missing))}"
                ),
            )

    # -----------------------------------------------------
    # 3. LOFO METRICS
    # -----------------------------------------------------

    metrics = []

    for horizon in HORIZONS:

        result = get_event_difficulty(
            folds,
            episode_id,
            horizon,
        )

        if result is None:

            result = {
                "mae": None,
                "rmse": None,
                "r2": None,
                "warning_accuracy": None,
                "n_test": None,
                "median_mae": None,
                "difficulty": "UNAVAILABLE",
            }

        metrics.append({
            "horizon_days": horizon,
            **result,
        })

    # -----------------------------------------------------
    # 4. LOFO PREDICTIONS
    # -----------------------------------------------------

    prediction_df = predictions[
        pd.to_numeric(
            predictions["episode_id"],
            errors="coerce",
        ) == episode_id
    ].copy()

    prediction_df["horizon_days"] = pd.to_numeric(
        prediction_df["horizon_days"],
        errors="coerce",
    )

    prediction_df = prediction_df[
        prediction_df["horizon_days"].isin(HORIZONS)
    ].copy()

    prediction_df["date"] = pd.to_datetime(
        prediction_df["date"],
        errors="coerce",
    )

    prediction_df = prediction_df.dropna(
        subset=["date", "horizon_days"]
    )

    prediction_df["target_date"] = (
        prediction_df["date"]
        + pd.to_timedelta(
            prediction_df["horizon_days"],
            unit="D",
        )
    )

    prediction_results = []

    for _, row in prediction_df.iterrows():

        prediction_results.append({

            "date": format_date(
                row["date"]
            ),

            "target_date": format_date(
                row["target_date"]
            ),

            "horizon_days": safe_int(
                row["horizon_days"]
            ),

            "actual_future_discharge": safe_float(
                row["actual_future_discharge"]
            ),

            "predicted_discharge": safe_float(
                row["predicted_discharge"]
            ),

            "absolute_error": safe_float(
                row["absolute_error"]
            ),

            "actual_warning": (
                str(row["actual_warning"])
                if "actual_warning" in prediction_df.columns
                and pd.notna(row.get("actual_warning"))
                else None
            ),

            "predicted_warning": (
                str(row["predicted_warning"])
                if "predicted_warning" in prediction_df.columns
                and pd.notna(row.get("predicted_warning"))
                else None
            ),
        })

    # -----------------------------------------------------
    # 5. EVENT-LEVEL FEATURE IMPORTANCE
    # -----------------------------------------------------

    importance_df = importance[
        pd.to_numeric(
            importance["episode_id"],
            errors="coerce",
        ) == episode_id
    ].copy()

    importance_results = []

    for _, row in importance_df.iterrows():

        importance_results.append({

            "horizon_days": safe_int(
                row["horizon_days"]
            ),

            "feature": str(
                row["feature"]
            ),

            "importance": safe_float(
                row["importance"]
            ),

            "importance_std": safe_float(
                row.get("importance_std")
            ),
        })

    # -----------------------------------------------------
    # 6. EVENT CHARACTERISTICS
    # -----------------------------------------------------

    characteristics_df = characteristics[
        pd.to_numeric(
            characteristics["episode_id"],
            errors="coerce",
        ) == episode_id
    ]

    event_characteristics = {}

    if not characteristics_df.empty:

        row = characteristics_df.iloc[0]

        for column in characteristics_df.columns:

            value = row[column]

            if pd.isna(value):

                event_characteristics[column] = None

            elif column in {
                "start",
                "end",
                "peak_date",
                "start_date",
                "end_date",
            }:

                event_characteristics[column] = format_date(
                    value
                )

            else:

                converted = safe_float(value)

                event_characteristics[column] = (
                    converted
                    if converted is not None
                    else str(value)
                )

    # =====================================================
    # 7. OPTIONAL V4 RESEARCH FILES
    # =====================================================

    # These files are optional.
    # Their absence must NEVER cause HTTP 500.

    v4_predictions = read_optional_csv_file(
        V4_PREDICTIONS_FILE
    )

    v4_summary = read_optional_csv_file(
        V4_CLASSIFIER_SUMMARY_FILE
    )

    v4_correlations = read_optional_csv_file(
        V4_CORRELATIONS_FILE
    )

    # -----------------------------------------------------
    # 8. V4 EVENT CLASSIFICATION
    # -----------------------------------------------------

    v4_event_results = []

    required_v4_prediction_columns = {
        "episode_id",
        "horizon_days",
        "actual_high_difficulty",
        "predicted_high_difficulty",
        "probability_high_difficulty",
    }

    if (
        not v4_predictions.empty
        and required_v4_prediction_columns.issubset(
            v4_predictions.columns
        )
    ):

        v4_event_rows = v4_predictions[
            pd.to_numeric(
                v4_predictions["episode_id"],
                errors="coerce",
            ) == episode_id
        ].copy()

        for _, row in v4_event_rows.iterrows():

            horizon = safe_int(
                row["horizon_days"]
            )

            if horizon not in HORIZONS:
                continue

            v4_event_results.append({

                "horizon_days": horizon,

                "actual_high_difficulty": safe_int(
                    row["actual_high_difficulty"]
                ),

                "predicted_high_difficulty": safe_int(
                    row["predicted_high_difficulty"]
                ),

                "probability_high_difficulty": safe_float(
                    row["probability_high_difficulty"]
                ),
            })

    # -----------------------------------------------------
    # 9. V4 CLASSIFIER SUMMARY
    # -----------------------------------------------------

    v4_summary_results = []

    required_v4_summary_columns = {
        "horizon_days",
        "events",
        "balanced_accuracy",
        "MCC",
        "TN",
        "FP",
        "FN",
        "TP",
    }

    if (
        not v4_summary.empty
        and required_v4_summary_columns.issubset(
            v4_summary.columns
        )
    ):

        for _, row in v4_summary.iterrows():

            horizon = safe_int(
                row["horizon_days"]
            )

            if horizon not in HORIZONS:
                continue

            v4_summary_results.append({

                "horizon_days": horizon,

                "events": safe_int(
                    row["events"]
                ),

                "balanced_accuracy": safe_float(
                    row["balanced_accuracy"]
                ),

                "mcc": safe_float(
                    row["MCC"]
                ),

                "tn": safe_int(
                    row["TN"]
                ),

                "fp": safe_int(
                    row["FP"]
                ),

                "fn": safe_int(
                    row["FN"]
                ),

                "tp": safe_int(
                    row["TP"]
                ),
            })

    # -----------------------------------------------------
    # 10. V4 EVENT-DIFFICULTY CORRELATIONS
    # -----------------------------------------------------

    v4_correlation_results = []

    required_v4_correlation_columns = {
        "horizon_days",
        "feature",
        "spearman_rho",
        "p_value",
        "n_events",
    }

    if (
        not v4_correlations.empty
        and required_v4_correlation_columns.issubset(
            v4_correlations.columns
        )
    ):

        for _, row in v4_correlations.iterrows():

            horizon = safe_int(
                row["horizon_days"]
            )

            if horizon not in HORIZONS:
                continue

            v4_correlation_results.append({

                "horizon_days": horizon,

                "feature": str(
                    row["feature"]
                ),

                "spearman_rho": safe_float(
                    row["spearman_rho"]
                ),

                "p_value": safe_float(
                    row["p_value"]
                ),

                "n_events": safe_int(
                    row["n_events"]
                ),
            })

    # -----------------------------------------------------
    # 11. FINAL API RESPONSE
    # -----------------------------------------------------

    return {

        "episode_id": episode_id,

        "metrics": metrics,

        "predictions": prediction_results,

        "feature_importance": importance_results,

        "characteristics": event_characteristics,

        "v4_difficulty": {

            "event_classification": v4_event_results,

            "classifier_summary": v4_summary_results,

            "correlations": v4_correlation_results,

            "classification_available": bool(
                v4_event_results
            ),

        },

    }