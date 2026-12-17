
import pandas as pd
from datetime import date

from fastapi import APIRouter, HTTPException, Query

from app.services.forecast_service import forecast, load_dataset


router = APIRouter(
    prefix="/api/forecast",
    tags=["Forecast"],
)


@router.get("/available-dates")
def get_available_forecast_dates():
    """
    Return historical forecast origins for which observed discharge
    is available at all three target horizons: 1, 3, and 5 calendar days.
    """
    try:
        df = load_dataset()

        required_columns = {"date", "discharge_grdc"}
        missing_columns = required_columns - set(df.columns)

        if missing_columns:
            raise HTTPException(
                status_code=500,
                detail=f"Dataset is missing required columns: {sorted(missing_columns)}",
            )

        if df.empty:
            return {
                "count": 0,
                "dates": [],
            }

        df = df.copy()
        df["date"] = pd.to_datetime(df["date"], errors="coerce")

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

        # Keep only dates with actual observed discharge.
        observed = df.loc[
            df["discharge_grdc"].notna(),
            "date",
        ].dt.normalize()

        observed_dates = set(observed)

        # A forecast origin is eligible only if observed discharge
        # exists at exactly +1, +3, and +5 calendar days.
        available_dates = []

        for origin in sorted(observed_dates):
            target_dates = [
                origin + pd.Timedelta(days=horizon)
                for horizon in (1, 3, 5)
            ]

            if all(target in observed_dates for target in target_dates):
                available_dates.append(origin.date().isoformat())

        return {
            "count": len(available_dates),
            "dates": available_dates,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to load available forecast dates.",
        ) from exc


@router.get("/")
def get_forecast(
    as_of_date: date = Query(
        ...,
        description="Historical forecast origin date (YYYY-MM-DD)",
    ),
):
    """
    Generate 1-day, 3-day, and 5-day discharge forecasts
    for the selected historical origin date.
    """
    try:
        results = forecast(as_of_date.isoformat())

        if not isinstance(results, list):
            raise HTTPException(
                status_code=500,
                detail="Forecast service returned an invalid response.",
            )

        return {
            "project": "FloodWatch",
            "forecast_origin": as_of_date.isoformat(),
            "forecasts": results,
        }

    except HTTPException:
        raise

    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Forecast generation failed.",
        ) from exc
