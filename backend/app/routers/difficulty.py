from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException

router = APIRouter(tags=["Event Difficulty"])

BASE_PATH = Path(__file__).resolve().parents[3] / "ml" / "notebooks"

FOLD_PATH = BASE_PATH / "LOFO_calendar_correct_fold_results.csv"
PREDICTIONS_PATH = BASE_PATH / "LOFO_calendar_correct_predictions.csv"
CHARACTERISTICS_PATH = BASE_PATH / "event_characteristics.csv"
CORRELATIONS_PATH = BASE_PATH / "V4_event_difficulty_correlations.csv"

CLASSIFIER_SUMMARY_PATH = (
    BASE_PATH / "V4_difficulty_classifier_summary.csv"
)
CLASSIFIER_PREDICTIONS_PATH = (
    BASE_PATH / "V4_difficulty_predictions.csv"
)

VALID_HORIZONS = (1, 3, 5)

FOLD_REQUIRED = {
    "horizon_days",
    "episode_id",
    "MAE",
    "RMSE",
}

PREDICTION_REQUIRED = {
    "date",
    "episode_id",
    "horizon_days",
    "actual_future_discharge",
    "predicted_discharge",
}


def read_csv(path, required=None, optional=False):
    if not path.exists():
        if optional:
            return pd.DataFrame()

        raise HTTPException(
            status_code=404,
            detail=f"Research data file not found: {path.name}",
        )

    try:
        df = pd.read_csv(path)

    except (
        OSError,
        pd.errors.ParserError,
        UnicodeDecodeError,
    ) as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to read {path.name}.",
        ) from exc

    missing = (required or set()) - set(df.columns)

    if missing:
        raise HTTPException(
            status_code=500,
            detail=(
                f"Missing columns in {path.name}: "
                f"{sorted(missing)}"
            ),
        )

    return df


def clean_id(value):
    if pd.isna(value):
        return None

    try:
        number = float(value)

        return (
            int(number)
            if number.is_integer()
            else value
        )

    except (TypeError, ValueError):
        return str(value).strip()


def clean(value):
    if value is None or pd.isna(value):
        return None

    if hasattr(value, "item"):
        value = value.item()

    if isinstance(value, (int, float)):
        return round(float(value), 6)

    return str(value)


def difficulty_level(mae, median):
    # Preserve existing project classification thresholds.
    if mae <= median * 0.75:
        return "LOW"

    if mae <= median * 1.25:
        return "MEDIUM"

    return "HIGH"


def load_folds():
    df = read_csv(
        FOLD_PATH,
        FOLD_REQUIRED,
    )

    for col in ("horizon_days", "MAE", "RMSE"):
        df[col] = pd.to_numeric(
            df[col],
            errors="coerce",
        )

    df = df.dropna(
        subset=[
            "horizon_days",
            "episode_id",
            "MAE",
            "RMSE",
        ]
    ).copy()

    return df[
        df.horizon_days.isin(VALID_HORIZONS)
        & (df.MAE >= 0)
        & (df.RMSE >= 0)
    ].copy()


def load_characteristics():
    df = read_csv(
        CHARACTERISTICS_PATH,
        {"episode_id"},
        optional=True,
    )

    if not df.empty:
        df["episode_id"] = df.episode_id.map(clean_id)

    return df


def load_predictions():
    df = read_csv(
        PREDICTIONS_PATH,
        PREDICTION_REQUIRED,
    )

    df["episode_id"] = pd.to_numeric(
        df.episode_id,
        errors="coerce",
    )

    df["horizon_days"] = pd.to_numeric(
        df.horizon_days,
        errors="coerce",
    )

    df["date"] = pd.to_datetime(
        df.date,
        errors="coerce",
    )

    df["target_date"] = (
        df.date
        + pd.to_timedelta(
            df.horizon_days,
            unit="D",
        )
    )

    for col in (
        "actual_future_discharge",
        "predicted_discharge",
    ):
        df[col] = pd.to_numeric(
            df[col],
            errors="coerce",
        )

    return df.dropna(
        subset=[
            "episode_id",
            "horizon_days",
            "target_date",
            "actual_future_discharge",
            "predicted_discharge",
        ]
    )


def peak_metrics(
    prediction_rows,
    event_start,
    event_end,
):
    """
    Compare observed and predicted maxima over matched
    target dates inside the event window.
    """

    if (
        prediction_rows.empty
        or not event_start
        or not event_end
    ):
        return {
            "peak_metrics_available": False,
            "peak_metrics_reason": (
                "Missing prediction rows or event-window dates."
            ),
        }

    start = pd.to_datetime(
        event_start,
        errors="coerce",
    )

    end = pd.to_datetime(
        event_end,
        errors="coerce",
    )

    if (
        pd.isna(start)
        or pd.isna(end)
        or start > end
    ):
        return {
            "peak_metrics_available": False,
            "peak_metrics_reason": "Invalid event-window dates.",
        }

    rows = prediction_rows[
        (prediction_rows.target_date >= start)
        & (prediction_rows.target_date <= end)
    ].copy()

    if rows.empty:
        return {
            "peak_metrics_available": False,
            "peak_metrics_reason": (
                "No forecast target dates fall inside this event window."
            ),
        }

    actual_row = rows.loc[
        rows.actual_future_discharge.idxmax()
    ]

    predicted_row = rows.loc[
        rows.predicted_discharge.idxmax()
    ]

    actual_peak = float(
        actual_row.actual_future_discharge
    )

    predicted_peak = float(
        predicted_row.predicted_discharge
    )

    magnitude_error = predicted_peak - actual_peak

    timing_error = (
        predicted_row.target_date
        - actual_row.target_date
    ).total_seconds() / 86400

    percentage_error = (
        abs(magnitude_error) / abs(actual_peak) * 100
        if actual_peak != 0
        else None
    )

    return {
        "peak_metrics_available": True,

        "observed_peak_discharge": clean(
            actual_peak
        ),

        "predicted_peak_discharge": clean(
            predicted_peak
        ),

        "peak_magnitude_error": clean(
            magnitude_error
        ),

        "peak_magnitude_absolute_error": clean(
            abs(magnitude_error)
        ),

        "peak_magnitude_percentage_error": clean(
            percentage_error
        ),

        "peak_prediction_direction": (
            "OVERPREDICTION"
            if magnitude_error > 0
            else "UNDERPREDICTION"
            if magnitude_error < 0
            else "MATCH"
        ),

        "observed_peak_date": (
            actual_row.target_date.strftime("%Y-%m-%d")
        ),

        "predicted_peak_date": (
            predicted_row.target_date.strftime("%Y-%m-%d")
        ),

        "peak_timing_error_days": clean(
            timing_error
        ),

        "peak_timing_interpretation": (
            "LATE"
            if timing_error > 0
            else "EARLY"
            if timing_error < 0
            else "ON TIME"
        ),

        "peak_evaluation_points": int(len(rows)),
    }


def build_records(horizon):
    folds = load_folds()

    folds = folds[
        folds.horizon_days == horizon
    ].copy()

    if folds.empty:
        return []

    median = float(folds.MAE.median())

    chars = load_characteristics()

    if not chars.empty:
        folds["episode_id"] = (
            folds.episode_id.map(clean_id)
        )

        folds = folds.merge(
            chars,
            on="episode_id",
            how="left",
            suffixes=("", "_characteristic"),
        )

    predictions = load_predictions()

    records = []

    for _, row in folds.iterrows():

        event_id = clean_id(row.episode_id)

        if isinstance(event_id, (int, float)):
            event_predictions = predictions[
                (predictions.episode_id == float(event_id))
                & (predictions.horizon_days == horizon)
            ]
        else:
            event_predictions = pd.DataFrame()

        record = {
            "episode_id": event_id,
            "horizon_days": horizon,

            "mae": clean(row.MAE),
            "rmse": clean(row.RMSE),

            "r2": clean(row.get("R2")),

            "warning_accuracy": clean(
                row.get("warning_accuracy")
            ),

            "n_test": clean(
                row.get("n_test")
            ),

            "median_mae": clean(median),

            "difficulty": difficulty_level(
                float(row.MAE),
                median,
            ),

            "test_start": clean(
                row.get("test_start")
            ),

            "test_end": clean(
                row.get("test_end")
            ),
        }

        characteristic_fields = [
            "start",
            "end",
            "duration_days",
            "peak_discharge",
            "peak_date",
            "rise_rate_m3s_per_day",
            "max_rainfall_event",
            "soil_moisture_onset",
            "reservoir_storage_onset",
            "antecedent_discharge",
            "rainfall_cum_3d",
            "rainfall_cum_7d",
            "rainfall_cum_14d",
            "rainfall_cum_30d",
        ]

        for key in characteristic_fields:
            if key in row.index:
                record[key] = clean(row[key])

        record.update(
            peak_metrics(
                event_predictions,
                row.get("start"),
                row.get("end"),
            )
        )

        records.append(record)

    return records


@router.get("/api/difficulty/{horizon}")
def get_event_difficulty(horizon: int):

    if horizon not in VALID_HORIZONS:
        raise HTTPException(
            status_code=400,
            detail="Horizon must be 1, 3, or 5 days.",
        )

    return build_records(horizon)


@router.get(
    "/api/difficulty/{horizon}/events/{episode_id}"
)
def get_event_difficulty_detail(
    horizon: int,
    episode_id: int,
):

    if horizon not in VALID_HORIZONS:
        raise HTTPException(
            status_code=400,
            detail="Horizon must be 1, 3, or 5 days.",
        )

    records = build_records(horizon)

    event = next(
        (
            r for r in records
            if str(r["episode_id"]) == str(episode_id)
        ),
        None,
    )

    if event is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "Event has no LOFO evaluation for this horizon."
            ),
        )

    predictions = load_predictions()

    rows = predictions[
        (predictions.episode_id == episode_id)
        & (predictions.horizon_days == horizon)
    ].sort_values("target_date")

    series = []

    for _, row in rows.iterrows():
        series.append({
            "date": row.date.strftime("%Y-%m-%d"),

            "target_date": (
                row.target_date.strftime("%Y-%m-%d")
            ),

            "actual": clean(
                row.actual_future_discharge
            ),

            "predicted": clean(
                row.predicted_discharge
            ),

            "absolute_error": clean(
                row.get("absolute_error")
            ),
        })

    return {
        "event": event,
        "predictions": series,
    }


@router.get(
    "/api/difficulty/research/correlations"
)
def get_difficulty_correlations():

    df = read_csv(
        CORRELATIONS_PATH,
        {
            "horizon_days",
            "feature",
            "spearman_rho",
            "p_value",
            "n_events",
        },
        optional=True,
    )

    if df.empty:
        return []

    return [
        {
            "horizon_days": clean(r.horizon_days),
            "feature": str(r.feature),
            "spearman_rho": clean(r.spearman_rho),
            "p_value": clean(r.p_value),
            "n_events": clean(r.n_events),
        }
        for _, r in df.iterrows()
    ]


@router.get(
    "/api/difficulty/research/classifier"
)
def get_difficulty_classifier():

    summary = read_csv(
        CLASSIFIER_SUMMARY_PATH,
        {
            "horizon_days",
            "events",
            "balanced_accuracy",
            "MCC",
            "TN",
            "FP",
            "FN",
            "TP",
        },
        optional=True,
    )

    predictions = read_csv(
        CLASSIFIER_PREDICTIONS_PATH,
        {
            "horizon_days",
            "episode_id",
            "actual_high_difficulty",
            "predicted_high_difficulty",
            "probability_high_difficulty",
        },
        optional=True,
    )

    summary_records = []

    if not summary.empty:
        summary_records = [
            {
                "horizon_days": clean(r.horizon_days),
                "events": clean(r.events),

                "balanced_accuracy": clean(
                    r.balanced_accuracy
                ),

                "mcc": clean(r.MCC),

                "tn": clean(r.TN),
                "fp": clean(r.FP),
                "fn": clean(r.FN),
                "tp": clean(r.TP),
            }
            for _, r in summary.iterrows()
        ]

    prediction_records = []

    if not predictions.empty:
        prediction_records = [
            {
                "horizon_days": clean(r.horizon_days),
                "episode_id": clean_id(r.episode_id),

                "actual_high_difficulty": clean(
                    r.actual_high_difficulty
                ),

                "predicted_high_difficulty": clean(
                    r.predicted_high_difficulty
                ),

                "probability_high_difficulty": clean(
                    r.probability_high_difficulty
                ),
            }
            for _, r in predictions.iterrows()
        ]

    return {
        "summary": summary_records,
        "predictions": prediction_records,
    }