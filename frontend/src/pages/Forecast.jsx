import { useEffect, useMemo, useRef, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";

import {
  getForecast,
  getAvailableForecastDates,
  getHistoricalData,
} from "../services/api";

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50";

const HORIZONS = [
  { label: "1-Day Forecast", days: 1 },
  { label: "3-Day Forecast", days: 3 },
  { label: "5-Day Forecast", days: 5 },
];

const WARNING_THRESHOLDS = [
  {
    level: "Yellow",
    value: 1114.16,
    description: "Yellow warning threshold",
    color: "#facc15",
  },
  {
    level: "Orange",
    value: 1362.21,
    description: "Orange warning threshold",
    color: "#fb923c",
  },
  {
    level: "Red",
    value: 1898.58,
    description: "Red warning threshold",
    color: "#f87171",
  },
];

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatDischarge(value) {
  const number = toFiniteNumber(value);

  return number === null ? "Unavailable" : `${number.toFixed(2)} m³/s`;
}

function formatDate(dateString) {
  if (!dateString) return "Unavailable";

  const date = new Date(`${dateString}T00:00:00`);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function warningClasses(level) {
  switch (String(level || "").toLowerCase()) {
    case "normal":
      return "bg-green-500/15 text-green-300";
    case "yellow":
      return "bg-yellow-500/15 text-yellow-300";
    case "orange":
      return "bg-orange-500/15 text-orange-300";
    case "red":
      return "bg-red-500/15 text-red-300";
    default:
      return "bg-slate-500/15 text-slate-300";
  }
}

// ---------------------------------------------------------
// FORECAST TOOLTIP
// ---------------------------------------------------------

function ForecastTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-white/10 bg-slate-950 p-3 shadow-xl">
      <p className="mb-2 text-xs text-slate-400">{formatDate(label)}</p>

      {payload.map((item) => (
        <p
          key={item.dataKey}
          className="text-sm font-semibold"
          style={{ color: item.color }}
        >
          {item.name}: {formatDischarge(item.value)}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------
// WARNING THRESHOLDS DISPLAY
// ---------------------------------------------------------

function WarningThresholds() {
  return (
    <section className={glassCard}>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white">
          Flood Warning Thresholds
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Configured discharge thresholds used to interpret forecast warning
          categories.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {WARNING_THRESHOLDS.map((item) => (
          <div
            key={item.level}
            className="rounded-xl border border-white/10 bg-white/[0.035] p-4"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-sm font-semibold text-white">
                {item.level} Level
              </span>
            </div>

            <p className="mt-3 text-2xl font-bold text-white">
              {item.value.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>

            <p className="mt-1 text-xs text-slate-400">m³/s</p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-500">
        These are the project's configured thresholds. The warning category
        displayed for each forecast is supplied by the forecasting backend.
      </p>
    </section>
  );
}

// ---------------------------------------------------------
// FORECAST RESULT CARD
// ---------------------------------------------------------

function ForecastCard({ item, horizonDays, originDate }) {
  const predicted = toFiniteNumber(item?.predicted_discharge);
  const observed = toFiniteNumber(item?.observed_discharge);

  const absoluteError =
    predicted !== null && observed !== null
      ? Math.abs(observed - predicted)
      : null;

  return (
    <article className={glassCard}>
      <p className="text-sm text-slate-400">{horizonDays}-Day Forecast</p>

      <p className="mt-3 text-3xl font-bold text-white">
        {predicted === null ? "—" : predicted.toFixed(2)}
      </p>

      <p className="mt-1 text-sm text-slate-500">Predicted discharge (m³/s)</p>

      <div className="mt-4">
        <p className="text-sm text-slate-400">Warning category</p>

        <span
          className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${warningClasses(
            item?.warning_level,
          )}`}
        >
          {item?.warning_level ?? "Unavailable"}
        </span>
      </div>

      <div className="mt-3 space-y-3">
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <p className="text-xs text-slate-500">Forecast origin</p>
          <p className="mt-1 text-sm font-medium text-white">
            {formatDate(item?.forecast_origin || originDate)}
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <p className="text-xs text-slate-500">Target date</p>
          <p className="mt-1 text-sm font-medium text-white">
            {formatDate(item?.forecast_date)}
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <p className="text-xs text-slate-500">Observed discharge</p>
          <p className="mt-1 text-sm font-medium text-white">
            {observed === null ? "Not available" : formatDischarge(observed)}
          </p>
          {observed === null && (
            <p className="mt-1 text-xs text-slate-500">
              No observed target value was returned for this date.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <p className="text-xs text-slate-500">Absolute prediction error</p>
          <p className="mt-1 text-sm font-medium text-white">
            {absoluteError === null
              ? "Cannot be verified"
              : `${absoluteError.toFixed(2)} m³/s`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            |Observed discharge − predicted discharge|
          </p>
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------
// OBSERVED VS PREDICTED CHART
// ---------------------------------------------------------

function ObservedVsPredictedChart({ forecasts }) {
  const chartData = useMemo(() => {
    return forecasts
      .filter((item) => item?.forecast_date)
      .map((item) => ({
        date: item.forecast_date,
        predicted: toFiniteNumber(item.predicted_discharge),
        observed: toFiniteNumber(item.observed_discharge),
        horizon: `${item.horizon_days}-day`,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [forecasts]);

  if (chartData.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center rounded-xl border border-white/10 bg-white/[0.035] text-sm text-slate-400">
        Generate a forecast to display the comparison chart.
      </div>
    );
  }

  const hasObservedValues = chartData.some((row) => row.observed !== null);

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.035] p-5">
      <h2 className="text-lg font-semibold text-white">
        Observed vs Random Forest Prediction
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        Each point represents the target date for one forecast horizon. The
        chart compares model predictions with observed discharge whenever the
        corresponding observation is available.
      </p>

      {!hasObservedValues && (
        <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3 text-xs leading-5 text-amber-200">
          Observed discharge is unavailable for these target dates. Predictions
          are displayed, but their errors cannot be verified.
        </p>
      )}

      <div className="mt-5 h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.08)"
            />

            <XAxis
              dataKey="date"
              stroke="#94a3b8"
              tick={{ fontSize: 10 }}
              tickFormatter={(value) => value.slice(5)}
              minTickGap={20}
            />

            <YAxis
              stroke="#94a3b8"
              tick={{ fontSize: 10 }}
              width={75}
              label={{
                value: "Discharge (m³/s)",
                angle: -90,
                position: "insideLeft",
                fill: "#94a3b8",
                fontSize: 10,
              }}
            />

            <Tooltip content={<ForecastTooltip />} />
            <Legend />

            {WARNING_THRESHOLDS.map((threshold) => (
              <ReferenceLine
                key={threshold.level}
                y={threshold.value}
                stroke={threshold.color}
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: `${threshold.level}: ${threshold.value}`,
                  position: "insideTopRight",
                  fill: threshold.color,
                  fontSize: 10,
                }}
              />
            ))}

            <Line
              type="monotone"
              dataKey="observed"
              name="Observed discharge"
              stroke="#34d399"
              strokeWidth={2.5}
              connectNulls={false}
              activeDot={{ r: 5 }}
              dot={{ r: 4 }}
            />

            <Line
              type="monotone"
              dataKey="predicted"
              name="Random Forest prediction"
              stroke="#38bdf8"
              strokeWidth={2.5}
              connectNulls={false}
              activeDot={{ r: 5 }}
              dot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 text-xs text-slate-400">
              <th className="px-3 py-2">Horizon</th>
              <th className="px-3 py-2">Target date</th>
              <th className="px-3 py-2">Observed (m³/s)</th>
              <th className="px-3 py-2">Predicted (m³/s)</th>
            </tr>
          </thead>

          <tbody>
            {chartData.map((row) => (
              <tr key={row.date} className="border-b border-white/[0.06]">
                <td className="px-3 py-2 text-slate-300">{row.horizon}</td>
                <td className="px-3 py-2 text-slate-300">
                  {formatDate(row.date)}
                </td>
                <td className="px-3 py-2 text-slate-300">
                  {row.observed === null
                    ? "Unavailable"
                    : row.observed.toFixed(2)}
                </td>
                <td className="px-3 py-2 text-slate-300">
                  {row.predicted === null
                    ? "Unavailable"
                    : row.predicted.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">
        This chart compares the three selected forecast targets. It is not a
        continuous historical backtest and does not by itself establish model
        performance across all historical dates.
      </p>
    </section>
  );
}

// ---------------------------------------------------------
// MAIN FORECAST COMPONENT
// ---------------------------------------------------------

function Forecast() {
  const [forecastDate, setForecastDate] = useState("");
  const [forecastDates, setForecastDates] = useState([]);
  const [datesLoading, setDatesLoading] = useState(true);

  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [observedError, setObservedError] = useState("");

  const requestIdRef = useRef(0);

  // -------------------------------------------------------
  // LOAD ELIGIBLE FORECAST DATES
  // -------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function loadDates() {
      try {
        setDatesLoading(true);
        setError("");

        const dates = await getAvailableForecastDates();

        if (cancelled) return;

        if (!Array.isArray(dates)) {
          throw new Error(
            "The backend returned an invalid forecast-date list.",
          );
        }

        setForecastDates(dates);
        setForecast(null);

        if (dates.length > 0) {
          setForecastDate(dates[dates.length - 1]);
        } else {
          setForecastDate("");
          setError("No eligible historical forecast dates are available.");
        }
      } catch (err) {
        if (!cancelled) {
          setForecastDates([]);
          setForecastDate("");
          setError(err.message || "Unable to load forecast dates.");
        }
      } finally {
        if (!cancelled) {
          setDatesLoading(false);
        }
      }
    }

    loadDates();

    return () => {
      cancelled = true;
    };
  }, []);

  // -------------------------------------------------------
  // GENERATE FORECAST AND RETRIEVE OBSERVED VALUES
  // -------------------------------------------------------

  const handleForecast = async () => {
    if (!forecastDate) {
      setError("Please select a forecast date.");
      return;
    }

    if (!forecastDates.includes(forecastDate)) {
      setError("Please select a valid forecast date from the available dates.");
      return;
    }

    const requestId = ++requestIdRef.current;

    setLoading(true);
    setError("");
    setObservedError("");
    setForecast(null);

    try {
      const data = await getForecast(forecastDate);

      if (!data || !Array.isArray(data.forecasts)) {
        throw new Error("Unexpected forecast response format.");
      }

      const forecastByHorizon = new Map(
        data.forecasts.map((item) => [Number(item.horizon_days), item]),
      );

      const missingHorizons = HORIZONS.filter(
        ({ days }) => !forecastByHorizon.has(days),
      );

      if (missingHorizons.length > 0) {
        throw new Error(
          `Forecast response is missing: ${missingHorizons
            .map((item) => `${item.days}-day`)
            .join(", ")} prediction(s).`,
        );
      }

      const normalizedForecasts = HORIZONS.map(({ days }) => {
        const item = forecastByHorizon.get(days);
        const predicted = toFiniteNumber(item.predicted_discharge);

        if (predicted === null) {
          throw new Error(
            `The ${days}-day forecast has no valid predicted discharge value.`,
          );
        }

        return {
          ...item,
          horizon_days: days,
          forecast_origin:
            item.forecast_origin || data.forecast_origin || forecastDate,
          forecast_date: item.forecast_date,
          predicted_discharge: predicted,
          observed_discharge: null,
        };
      });

      if (requestId !== requestIdRef.current) return;

      // Keep the predictions visible even if observed lookup fails.
      const forecastResult = {
        ...data,
        forecast_origin: data.forecast_origin || forecastDate,
        forecasts: normalizedForecasts,
      };

      setForecast(forecastResult);

      const targetDates = normalizedForecasts
        .map((item) => item.forecast_date)
        .filter(Boolean)
        .sort();

      if (targetDates.length === 0) {
        throw new Error(
          "Forecast target dates were missing from the response.",
        );
      }

      // Retrieve actual observed discharge for target dates.
      try {
        const observedResponse = await getHistoricalData({
          startDate: targetDates[0],
          endDate: targetDates[targetDates.length - 1],
          variable: "discharge_grdc",
          warningLevel: "All levels",
          limit: 500,
        });

        if (requestId !== requestIdRef.current) return;

        if (!Array.isArray(observedResponse?.data)) {
          throw new Error("Invalid observed-discharge response.");
        }

        const observedByDate = new Map(
          observedResponse.data.map((row) => [
            row.date,
            toFiniteNumber(row.value),
          ]),
        );

        setForecast((current) => {
          if (!current || requestId !== requestIdRef.current) {
            return current;
          }

          return {
            ...current,
            forecasts: current.forecasts.map((item) => ({
              ...item,
              observed_discharge:
                observedByDate.get(item.forecast_date) ?? null,
            })),
          };
        });
      } catch (observedLookupError) {
        if (requestId === requestIdRef.current) {
          console.error(
            "Observed discharge lookup failed:",
            observedLookupError,
          );

          setObservedError(
            "Predictions loaded, but observed discharge could not be retrieved. Prediction errors are unavailable.",
          );
        }
      }
    } catch (err) {
      if (requestId === requestIdRef.current) {
        console.error("Forecast request failed:", err);
        setError(err.message || "Unable to load forecast.");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const forecasts = forecast?.forecasts ?? [];

  // -------------------------------------------------------
  // RENDER
  // -------------------------------------------------------

  return (
    <div className="space-y-8">
      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
            RESEARCH EXPERIMENT 01
          </p>

          <h1 className="mt-2 text-3xl font-bold text-white">
            Multi-Horizon Flood Forecasting
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Generate Random Forest river-discharge predictions for 1, 3 and 5
            calendar days ahead using the historical forecasting dataset.
          </p>

          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3">
            <p className="text-sm font-semibold text-amber-200">
              Historical forecasts — not live alerts
            </p>

            <p className="mt-1 text-xs leading-5 text-amber-100/80">
              Forecasts are generated from historical data. They must not be
              used to assess current flood risk. Observed discharge is available
              through 28 February 2007. Forecast errors can only be verified
              when an observed target value is available. A prediction without
              an observed target can be displayed, but its accuracy cannot be
              verified from that missing observation.
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-slate-500">Model</p>
          <p className="text-sm font-semibold text-white">Random Forest</p>
        </div>
      </div>

      {/* FORECAST DATE SELECTION */}

      <section className={glassCard}>
        <h2 className="text-xl font-semibold text-white">Forecast Selection</h2>

        <p className="mt-1 text-sm leading-6 text-slate-400">
          Choose an eligible historical forecast-origin date. FloodWatch will
          generate three predictions for the same origin date: 1-day, 3-day and
          5-day ahead.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <label>
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Forecast origin date
            </span>

            <input
              type="date"
              value={forecastDate}
              onChange={(event) => {
                requestIdRef.current += 1;
                setForecastDate(event.target.value);
                setForecast(null);
                setError("");
                setObservedError("");
                setLoading(false);
              }}
              disabled={datesLoading || forecastDates.length === 0}
              min={forecastDates[0] || undefined}
              max={forecastDates[forecastDates.length - 1] || undefined}
              className={inputClass}
            />
          </label>

          <div className="self-end">
            <button
              type="button"
              onClick={handleForecast}
              disabled={
                loading ||
                datesLoading ||
                forecastDates.length === 0 ||
                !forecastDate
              }
              className="rounded-lg bg-cyan-400/15 px-4 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Loading..." : "Get Forecast"}
            </button>
          </div>
        </div>

        {datesLoading && (
          <p className="mt-4 text-sm text-slate-400">
            Loading eligible forecast dates...
          </p>
        )}

        {error && (
          <p role="alert" className="mt-4 text-sm text-red-300">
            {error}
          </p>
        )}

        {observedError && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200"
          >
            {observedError}
          </p>
        )}
      </section>

      {/* FORECAST CARDS */}

      <WarningThresholds />

      <section>
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-white">
            Historical Forecast Results
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Predictions and verification values for each forecast horizon.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {HORIZONS.map(({ days }) => {
            const item = forecasts.find(
              (result) => Number(result.horizon_days) === days,
            );

            return (
              <ForecastCard
                key={days}
                item={item}
                horizonDays={days}
                originDate={forecast?.forecast_origin}
              />
            );
          })}
        </div>
      </section>

      {/* OBSERVED VS PREDICTED CHART */}

      <ObservedVsPredictedChart forecasts={forecasts} />

      {/* FORECAST DETAILS */}

      <section className={glassCard}>
        <h2 className="text-xl font-semibold text-white">Forecast Details</h2>

        <p className="mt-1 text-sm text-slate-500">
          {forecast
            ? `Forecast origin: ${formatDate(forecast.forecast_origin)}`
            : "Select a forecast date and click Get Forecast to generate predictions."}
        </p>

        {forecast && (
          <pre className="mt-5 max-h-[520px] overflow-auto rounded-lg border border-white/10 bg-black/20 p-4 text-xs text-slate-300">
            {JSON.stringify(forecast, null, 2)}
          </pre>
        )}
      </section>

      <p className="text-xs leading-5 text-slate-500">
        Observed discharge is retrieved independently for the forecast target
        dates. If the target date has no observed value in the dataset, the
        prediction remains visible but its absolute error is not calculated.
        Warning categories are returned by the forecasting backend using its
        configured thresholds.
      </p>
    </div>
  );
}

export default Forecast;
