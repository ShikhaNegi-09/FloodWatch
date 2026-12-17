
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException, Query


# ---------------------------------------------------------
# ROUTER AND PATHS
# ---------------------------------------------------------

router = APIRouter(tags=["Historical Data"])

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_PATH = PROJECT_ROOT / "ml" / "data" / "feature_matrix_full.csv"


# ---------------------------------------------------------
# WARNING THRESHOLDS
# ---------------------------------------------------------

YELLOW = 1114.16
ORANGE = 1362.21
RED = 1898.58

VALID_WARNING_LEVELS = {
    "normal",
    "yellow",
    "orange",
    "red",
    "all levels",
}


# ---------------------------------------------------------
# ALLOWED VARIABLES
# ---------------------------------------------------------

ALLOWED_VARIABLES = {
    "discharge_grdc",
    "rainfall_mm",
    "temperature_c",
    "et_mm",
    "soil_moisture",
    "bagre_storage",
    "bagre_storage_30d",
    "discharge_proxy",
    "discharge_proxy_bc",
}


# ---------------------------------------------------------
# DATA LOADING AND VALIDATION
# ---------------------------------------------------------

def load_data():
    if not DATA_PATH.exists():
        raise HTTPException(
            status_code=500,
            detail="Historical dataset not found.",
        )

    try:
        df = pd.read_csv(DATA_PATH)

        if df.empty:
            raise HTTPException(
                status_code=500,
                detail="Historical dataset is empty.",
            )

        if "date" not in df.columns:
            raise HTTPException(
                status_code=500,
                detail="Dataset is missing the date column.",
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

        df = (
            df.sort_values("date")
            .reset_index(drop=True)
        )

        return df

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not load historical dataset: {exc}",
        ) from exc


# ---------------------------------------------------------
# WARNING LEVEL CALCULATION
# ---------------------------------------------------------

def calculate_warning_level(discharge):
    if pd.isna(discharge):
        return None

    if discharge < YELLOW:
        return "Normal"

    if discharge < ORANGE:
        return "Yellow"

    if discharge < RED:
        return "Orange"

    return "Red"


# ---------------------------------------------------------
# HISTORICAL DATA ENDPOINT
# ---------------------------------------------------------

@router.get("/api/historical-data/")
def get_historical_data(
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    variable: str = Query(default="discharge_grdc"),
    warning_level: str | None = Query(default=None),
    limit: int = Query(default=500, ge=1, le=5000),
):

    df = load_data()

    # -----------------------------------------------------
    # VALIDATE SELECTED VARIABLE
    # -----------------------------------------------------

    if variable not in ALLOWED_VARIABLES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported variable: {variable}",
        )

    if variable not in df.columns:
        raise HTTPException(
            status_code=400,
            detail=f"Variable '{variable}' is unavailable in the dataset.",
        )

    # -----------------------------------------------------
    # VALIDATE DATE RANGE
    # -----------------------------------------------------

    start = None
    end = None

    if start_date:
        start = pd.to_datetime(
            start_date,
            errors="coerce",
        )

        if pd.isna(start):
            raise HTTPException(
                status_code=400,
                detail="Invalid start_date. Use YYYY-MM-DD.",
            )

        start = start.normalize()

    if end_date:
        end = pd.to_datetime(
            end_date,
            errors="coerce",
        )

        if pd.isna(end):
            raise HTTPException(
                status_code=400,
                detail="Invalid end_date. Use YYYY-MM-DD.",
            )

        end = end.normalize()

    if start is not None and end is not None and start > end:
        raise HTTPException(
            status_code=400,
            detail="start_date cannot be later than end_date.",
        )

    if start is not None:
        df = df[df["date"] >= start]

    if end is not None:
        df = df[df["date"] < end + pd.Timedelta(days=1)]

    # -----------------------------------------------------
    # VALIDATE AND APPLY WARNING FILTER
    # -----------------------------------------------------

    if warning_level:
        selected_level = warning_level.strip().lower()
        

        if selected_level not in VALID_WARNING_LEVELS:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Invalid warning level. Choose Normal, "
                    "Yellow, Orange, Red, or All levels."
                ),
            )

        if selected_level != "all levels":

            if "discharge_grdc" not in df.columns:
                raise HTTPException(
                    status_code=500,
                    detail="Observed discharge column is unavailable.",
                )

            df["discharge_grdc"] = pd.to_numeric(
                df["discharge_grdc"],
                errors="coerce",
            )

            df["calculated_warning_level"] = (
                df["discharge_grdc"].apply(
                    calculate_warning_level
                )
            )

            df = df[
                df["calculated_warning_level"].str.lower()
                == selected_level
            ]

    # -----------------------------------------------------
    # VALIDATE SELECTED NUMERIC VARIABLE
    # -----------------------------------------------------

    df[variable] = pd.to_numeric(
        df[variable],
        errors="coerce",
    )

    df = df.dropna(subset=[variable])

    # -----------------------------------------------------
    # SORT AND APPLY LIMIT
    # -----------------------------------------------------

    df = (
        df.sort_values("date")
        .tail(limit)
        .copy()
    )

    # -----------------------------------------------------
    # PREPARE API RESPONSE
    # -----------------------------------------------------

    result = df[["date", variable]].copy()

    result = result.rename(
        columns={variable: "value"}
    )

    result["date"] = result["date"].dt.strftime(
        "%Y-%m-%d"
    )

    result = result.astype(object).where(
        pd.notna(result),
        None,
    )

    return {
        "count": len(result),
        "variable": variable,
        "data": result.to_dict(orient="records"),
    }
