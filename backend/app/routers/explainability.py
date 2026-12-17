
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException, Query

router = APIRouter(tags=["Explainability"])

PROJECT_ROOT = Path(__file__).resolve().parents[3]

CSV_PATH = (
    PROJECT_ROOT
    / "ml"
    / "notebooks"
    / "event_level_feature_importance.csv"
)

RESULTS_PATH = (
    PROJECT_ROOT
    / "ml"
    / "notebooks"
    / "LOFO_calendar_correct_fold_results.csv"
)

VALID_HORIZONS = (1, 3, 5)
VALID_DIFFICULTIES = ("low", "medium", "high")


def load_csv(path: Path, description: str) -> pd.DataFrame:
    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail=f"{description} file was not found: {path.name}",
        )

    try:
        return pd.read_csv(path)
    except (OSError, pd.errors.ParserError, UnicodeDecodeError) as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not read {description} file: {exc}",
        )


def classify_difficulty(mae: float, median_mae: float) -> str:
    if mae <= median_mae * 0.75:
        return "low"

    if mae <= median_mae * 1.25:
        return "medium"

    return "high"


@router.get("/api/explainability/{horizon}")
def get_explainability(
    horizon: int,
    difficulty: str = Query("high"),
):
    selected_difficulty = difficulty.strip().lower()

    if horizon not in VALID_HORIZONS:
        raise HTTPException(
            status_code=400,
            detail="Horizon must be 1, 3, or 5 days.",
        )

    if selected_difficulty not in VALID_DIFFICULTIES:
        raise HTTPException(
            status_code=400,
            detail="Difficulty must be low, medium, or high.",
        )

    importance_df = load_csv(
        CSV_PATH,
        "Feature-importance CSV",
    )

    results_df = load_csv(
        RESULTS_PATH,
        "LOFO evaluation CSV",
    )

    importance_required = {
        "horizon_days",
        "episode_id",
        "feature",
        "importance",
    }

    results_required = {
        "horizon_days",
        "episode_id",
        "MAE",
    }

    missing_importance = importance_required - set(importance_df.columns)

    if missing_importance:
        raise HTTPException(
            status_code=500,
            detail=(
                "Feature-importance CSV is missing columns: "
                + ", ".join(sorted(missing_importance))
            ),
        )

    missing_results = results_required - set(results_df.columns)

    if missing_results:
        raise HTTPException(
            status_code=500,
            detail=(
                "LOFO results CSV is missing columns: "
                + ", ".join(sorted(missing_results))
            ),
        )

    # Convert CSV fields to numeric values.
    importance_df["horizon_days"] = pd.to_numeric(
        importance_df["horizon_days"],
        errors="coerce",
    )

    importance_df["episode_id"] = pd.to_numeric(
        importance_df["episode_id"],
        errors="coerce",
    )

    importance_df["importance"] = pd.to_numeric(
        importance_df["importance"],
        errors="coerce",
    )

    results_df["horizon_days"] = pd.to_numeric(
        results_df["horizon_days"],
        errors="coerce",
    )

    results_df["episode_id"] = pd.to_numeric(
        results_df["episode_id"],
        errors="coerce",
    )

    results_df["MAE"] = pd.to_numeric(
        results_df["MAE"],
        errors="coerce",
    )

    # Keep valid LOFO event records for the selected horizon.
    results_df = results_df[
        (results_df["horizon_days"] == horizon)
        & (results_df["MAE"] >= 0)
    ].dropna(
        subset=["episode_id", "MAE"]
    )

    if results_df.empty:
        return []

    # Classify events using the median MAE for this horizon.
    median_mae = results_df["MAE"].median()

    results_df["difficulty"] = results_df["MAE"].apply(
        lambda mae: classify_difficulty(mae, median_mae)
    )

    selected_events = set(
        results_df.loc[
            results_df["difficulty"] == selected_difficulty,
            "episode_id",
        ].tolist()
    )

    if not selected_events:
        return []

    # Select feature importance records for the chosen events.
    filtered = importance_df[
        (importance_df["horizon_days"] == horizon)
        & (importance_df["episode_id"].isin(selected_events))
    ].dropna(
        subset=["episode_id", "feature", "importance"]
    ).copy()

    filtered["feature"] = filtered["feature"].astype(str).str.strip()

    filtered = filtered[
        filtered["feature"] != ""
    ]

    if filtered.empty:
        return []

    # Calculate mean feature importance across selected events.
    grouped = (
        filtered.groupby("feature", as_index=False)
        .agg(
            importance=("importance", "mean"),
            event_count=("episode_id", "nunique"),
        )
        .sort_values(
            "importance",
            ascending=False,
        )
    )

    return [
        {
            "feature": str(row["feature"]),
            "importance": round(float(row["importance"]), 4),
            "event_count": int(row["event_count"]),
        }
        for _, row in grouped.iterrows()
    ]
