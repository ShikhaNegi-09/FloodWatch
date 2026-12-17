
from pathlib import Path
import warnings

import joblib
import numpy as np
import pandas as pd
import sklearn


# Project paths
PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_PATH = PROJECT_ROOT / "ml" / "data" / "feature_matrix_full.csv"
MODEL_DIR = PROJECT_ROOT / "ml" / "models"

# Flood warning thresholds (m³/s)
YELLOW = 1114.16
ORANGE = 1362.21
RED = 1898.58

HORIZONS = (1, 3, 5)


def warning_level(discharge: float) -> str:
    """Convert predicted discharge into a warning category."""
    if discharge < YELLOW:
        return "Normal"
    if discharge < ORANGE:
        return "Yellow"
    if discharge < RED:
        return "Orange"
    return "Red"


def load_dataset() -> pd.DataFrame:
    """Load and validate the feature matrix and construct calendar features."""
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Forecast dataset not found: {DATA_PATH}"
        )

    try:
        df = pd.read_csv(DATA_PATH)
    except (OSError, pd.errors.ParserError) as exc:
        raise ValueError(
            "Unable to read the forecasting dataset."
        ) from exc

    required_columns = {
        "date",
        "discharge_grdc",
    }

    missing = sorted(required_columns - set(df.columns))

    if missing:
        raise ValueError(
            f"Dataset is missing required columns: {missing}"
        )

    df["date"] = pd.to_datetime(
        df["date"],
        errors="coerce",
    )

    if df["date"].isna().any():
        raise ValueError(
            "Some dataset dates could not be parsed."
        )

    if df["date"].duplicated().any():
        raise ValueError(
            "Duplicate dates found in the forecasting dataset."
        )

    df = (
        df.sort_values("date")
        .reset_index(drop=True)
    )

    day = df["date"].dt.dayofyear

    df["sin_doy"] = np.sin(
        2 * np.pi * day / 365.25
    )

    df["cos_doy"] = np.cos(
        2 * np.pi * day / 365.25
    )

    return df


def load_models() -> dict:
    """Load and validate the trained forecasting models."""
    models = {}

    for horizon in HORIZONS:
        model_path = (
            MODEL_DIR / f"floodwatch_rf_{horizon}day.joblib"
        )

        if not model_path.exists():
            raise FileNotFoundError(
                f"Trained model not found: {model_path}"
            )

        try:
            bundle = joblib.load(model_path)
        except Exception as exc:
            raise ValueError(
                f"Unable to load model artifact: {model_path.name}"
            ) from exc

        if not isinstance(bundle, dict):
            raise ValueError(
                f"Invalid model artifact: {model_path.name}"
            )

        required = {
            "model",
            "imputer",
            "features",
            "horizon_days",
        }

        missing = required - set(bundle.keys())

        if missing:
            raise ValueError(
                f"Model artifact {model_path.name} is missing fields: "
                f"{sorted(missing)}"
            )

        if bundle["horizon_days"] != horizon:
            raise ValueError(
                f"Incorrect horizon in model artifact: {model_path.name}"
            )

        features = bundle["features"]

        if (
            not isinstance(features, list)
            or not features
            or not all(isinstance(name, str) for name in features)
        ):
            raise ValueError(
                f"Invalid feature list in model artifact: {model_path.name}"
            )

        if len(features) != len(set(features)):
            raise ValueError(
                f"Duplicate features found in model artifact: {model_path.name}"
            )

        if not callable(getattr(bundle["model"], "predict", None)):
            raise ValueError(
                f"Model artifact has no valid predict method: {model_path.name}"
            )

        if not callable(getattr(bundle["imputer"], "transform", None)):
            raise ValueError(
                f"Model artifact has no valid imputer: {model_path.name}"
            )

        trained_version = bundle.get("sklearn_version")

        if trained_version is None:
            warnings.warn(
                f"Model {model_path.name} has no recorded "
                "scikit-learn version. Consider retraining it.",
                UserWarning,
            )

        elif trained_version != sklearn.__version__:
            warnings.warn(
                f"Model {model_path.name} was trained with "
                f"scikit-learn {trained_version}, but the current "
                f"version is {sklearn.__version__}. "
                "Version compatibility should be checked.",
                UserWarning,
            )

        models[horizon] = bundle

    return models



def forecast(as_of_date):
    """
    Predict discharge 1, 3, and 5 calendar days after the
    selected historical forecast origin.

    Only allow dates where observed discharge is available
    at the origin and at every forecast target date.
    """
    try:
        origin = pd.Timestamp(as_of_date).normalize()
    except (TypeError, ValueError) as exc:
        raise ValueError(
            "Invalid forecast origin date."
        ) from exc

    if pd.isna(origin):
        raise ValueError(
            "Invalid forecast origin date."
        )

    df = load_dataset()

    # Build a date-to-observed-discharge lookup.
    observed = df.set_index(
        df["date"].dt.normalize()
    )["discharge_grdc"]

    # The selected origin must have observed discharge.
    if origin not in observed.index or pd.isna(observed.loc[origin]):
        raise ValueError(
            f"No observed discharge is available for forecast origin "
            f"{origin.date()}."
        )

    # All three exact calendar-day targets must have observations.
    unavailable_targets = []

    for horizon in HORIZONS:
        target_date = origin + pd.Timedelta(days=horizon)

        if (
            target_date not in observed.index
            or pd.isna(observed.loc[target_date])
        ):
            unavailable_targets.append(
                target_date.date().isoformat()
            )

    if unavailable_targets:
        raise ValueError(
            "Forecast unavailable because observed discharge is missing "
            f"for required target date(s): {', '.join(unavailable_targets)}."
        )

    row = df.loc[
        df["date"].dt.normalize() == origin
    ]

    if row.empty:
        raise ValueError(
            f"No dataset row exists for forecast origin {origin.date()}."
        )

    models = load_models()
    results = []

    for horizon in HORIZONS:
        bundle = models[horizon]
        features = bundle["features"]

        missing = [
            name for name in features
            if name not in row.columns
        ]

        if missing:
            raise ValueError(
                f"Dataset is missing model features for "
                f"{horizon}-day forecast: {missing}"
            )

        X = row[features].copy()

        # Ensure all model inputs are numeric.
        for column in features:
            X[column] = pd.to_numeric(
                X[column],
                errors="coerce",
            )

        if X.isna().all(axis=1).iloc[0]:
            raise ValueError(
                f"All model features are missing for {origin.date()}."
            )

        try:
            X_imputed = bundle["imputer"].transform(X)
            prediction = bundle["model"].predict(X_imputed)

        except (ValueError, TypeError, AttributeError) as exc:
            raise ValueError(
                f"Prediction failed for the {horizon}-day horizon: {exc}"
            ) from exc

        if len(prediction) != 1:
            raise ValueError(
                f"Unexpected prediction output for the {horizon}-day horizon."
            )

        predicted = float(prediction[0])

        if not np.isfinite(predicted):
            raise ValueError(
                f"Model returned an invalid prediction for "
                f"the {horizon}-day horizon."
            )

        predicted = max(0.0, predicted)

        forecast_date = (
            origin + pd.Timedelta(days=horizon)
        )

        results.append(
            {
                "forecast_origin": origin.date().isoformat(),
                "forecast_date": forecast_date.date().isoformat(),
                "horizon_days": horizon,
                "predicted_discharge": round(predicted, 3),
                "warning_level": warning_level(predicted),
            }
        )

    return results
