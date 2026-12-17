import { useEffect, useMemo, useState } from "react";

import {
  getFloodEvents,
  getFloodEventAnalysis,
  getHistoricalData,
} from "../services/api";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-[#14283a] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50";

const HORIZONS = [1, 3, 5];

const WARNING_THRESHOLDS = [
  { value: 1114.16, label: "Yellow", color: "#facc15" },
  { value: 1362.21, label: "Orange", color: "#fb923c" },
  { value: 1898.58, label: "Red", color: "#f87171" },
];

function formatNumber(value, digits = 2) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function DifficultyBadge({ level }) {
  const normalized = String(level || "").toUpperCase();

  const styles = {
    LOW: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
    MEDIUM: "border-yellow-400/20 bg-yellow-400/10 text-yellow-300",
    HIGH: "border-red-400/20 bg-red-400/10 text-red-300",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${
        styles[normalized] || "border-white/10 bg-white/5 text-slate-400"
      }`}
    >
      {normalized || "Unavailable"}
    </span>
  );
}

function MetricCard({ label, value, description }) {
  return (
    <div className={glassCard}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>

      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

function SectionTitle({ eyebrow, title, description }) {
  return (
    <div className="mb-5">
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          {eyebrow}
        </p>
      )}

      <h2 className="mt-1 text-xl font-semibold text-white">{title}</h2>

      {description && (
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      )}
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-lg border border-white/10 bg-[#101e2d] p-3 shadow-xl">
      <p className="mb-2 text-xs text-slate-400">{formatDate(label)}</p>

      {payload.map((item) => (
        <p key={item.dataKey} className="text-sm text-white">
          {item.name}:{" "}
          <span className="font-semibold">{formatNumber(item.value)} m³/s</span>
        </p>
      ))}
    </div>
  );
}

function ImportanceTooltip({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-white/10 bg-[#101e2d] p-3 shadow-xl">
      <p className="text-sm font-semibold text-white">{item.feature}</p>

      <p className="mt-1 text-sm text-cyan-300">
        Importance: {formatNumber(item.importance, 4)}
      </p>

      <p className="text-xs text-slate-400">
        Standard deviation: {formatNumber(item.importance_std, 4)}
      </p>
    </div>
  );
}

function ObservedHydrograph({ data }) {
  if (!data.length) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-slate-400">
        No observed discharge data is available for this event.
      </div>
    );
  }

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{
            top: 10,
            right: 20,
            left: 10,
            bottom: 10,
          }}
        >
          <CartesianGrid
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 3"
          />

          <XAxis
            dataKey="date"
            tickFormatter={(value) => value.slice(5)}
            stroke="#94a3b8"
            tick={{ fontSize: 11 }}
          />

          <YAxis
            stroke="#94a3b8"
            tick={{ fontSize: 11 }}
            label={{
              value: "Discharge (m³/s)",
              angle: -90,
              position: "insideLeft",
              fill: "#94a3b8",
            }}
          />

          <Tooltip content={<ChartTooltip />} />

          {WARNING_THRESHOLDS.map((threshold) => (
            <ReferenceLine
              key={threshold.label}
              y={threshold.value}
              stroke={threshold.color}
              strokeDasharray="5 5"
              label={{
                value: `${threshold.label}: ${formatNumber(threshold.value, 2)}`,
                fill: threshold.color,
                fontSize: 10,
              }}
            />
          ))}

          <Line
            type="monotone"
            dataKey="value"
            name="Observed discharge"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function PredictionComparisonChart({ data }) {
  if (!data.length) {
    return (
      <div className="flex min-h-64 items-center justify-center text-sm text-slate-400">
        No LOFO prediction records are available for this event and horizon.
      </div>
    );
  }

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{
            top: 10,
            right: 20,
            left: 10,
            bottom: 10,
          }}
        >
          <CartesianGrid
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 3"
          />

          <XAxis
            dataKey="target_date"
            tickFormatter={(value) => value.slice(5)}
            stroke="#94a3b8"
            tick={{ fontSize: 11 }}
          />

          <YAxis
            stroke="#94a3b8"
            tick={{ fontSize: 11 }}
            label={{
              value: "Discharge (m³/s)",
              angle: -90,
              position: "insideLeft",
              fill: "#94a3b8",
            }}
          />

          <Tooltip content={<ChartTooltip />} />
          <Legend />

          <Line
            type="monotone"
            dataKey="actual_future_discharge"
            name="Actual discharge"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
          />

          <Line
            type="monotone"
            dataKey="predicted_discharge"
            name="LOFO prediction"
            stroke="#f59e0b"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function FeatureImportanceChart({ data }) {
  if (!data.length) {
    return (
      <div className="flex min-h-56 items-center justify-center text-sm text-slate-400">
        No event-level feature-importance records are available.
      </div>
    );
  }

  const chartData = [...data]
    .sort((a, b) => Math.abs(b.importance ?? 0) - Math.abs(a.importance ?? 0))
    .slice(0, 15);

  return (
    <div className="h-[480px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{
            top: 15,
            right: 25,
            left: 45,
            bottom: 30,
          }}
        >
          <CartesianGrid
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="3 3"
          />

          <XAxis
            type="number"
            stroke="#94a3b8"
            tick={{ fontSize: 10 }}
            label={{
              value: "Permutation Importance (unitless)",
              position: "insideBottom",
              offset: -5,
              fill: "#cbd5e1",
              fontSize: 12,
            }}
          />

          <YAxis
            type="category"
            dataKey="feature"
            width={125}
            stroke="#94a3b8"
            tick={{ fontSize: 10 }}
            label={{
              value: "Input Feature",
              angle: -90,
              position: "insideLeft",
              fill: "#cbd5e1",
              fontSize: 12,
            }}
          />

          <Tooltip content={<ImportanceTooltip />} />
          <ReferenceLine x={0} stroke="#94a3b8" />

          <Bar
            dataKey="importance"
            name="Permutation importance"
            fill="#22d3ee"
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function CharacteristicsGrid({ characteristics }) {
  if (!characteristics) {
    return (
      <p className="text-sm text-slate-400">
        Event characteristics are not available.
      </p>
    );
  }

  const items = [
    ["Rise rate", characteristics.rise_rate_m3s_per_day, "m³/s per day"],
    [
      "Maximum event rainfall",
      characteristics.max_rainfall_event,
      "Dataset units",
    ],
    [
      "Soil moisture at onset",
      characteristics.soil_moisture_onset,
      "Dataset units",
    ],
    [
      "Reservoir storage at onset",
      characteristics.reservoir_storage_onset,
      "Dataset units",
    ],
    ["Antecedent discharge", characteristics.antecedent_discharge, "m³/s"],
    [
      "3-day antecedent rainfall",
      characteristics.rainfall_cum_3d,
      "Dataset units",
    ],
    [
      "7-day antecedent rainfall",
      characteristics.rainfall_cum_7d,
      "Dataset units",
    ],
    [
      "14-day antecedent rainfall",
      characteristics.rainfall_cum_14d,
      "Dataset units",
    ],
    [
      "30-day antecedent rainfall",
      characteristics.rainfall_cum_30d,
      "Dataset units",
    ],
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value, unit]) => (
        <div
          key={label}
          className="rounded-lg border border-white/10 bg-white/[0.04] p-3"
        >
          <p className="text-xs text-slate-400">{label}</p>
          <p className="mt-1 font-semibold text-white">
            {formatNumber(value, 3)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{unit}</p>
        </div>
      ))}
    </div>
  );
}

function PeakComparison({ data }) {
  if (!data.length) {
    return (
      <p className="text-sm text-slate-400">
        Peak comparison is unavailable because no LOFO predictions exist for
        this horizon.
      </p>
    );
  }

  const actualValues = data
    .map((item) => Number(item.actual_future_discharge))
    .filter(Number.isFinite);

  const predictedValues = data
    .map((item) => Number(item.predicted_discharge))
    .filter(Number.isFinite);

  if (!actualValues.length || !predictedValues.length) {
    return (
      <p className="text-sm text-slate-400">
        Peak comparison values are unavailable.
      </p>
    );
  }

  const actualPeak = Math.max(...actualValues);
  const predictedPeak = Math.max(...predictedValues);
  const absoluteError = Math.abs(actualPeak - predictedPeak);

  let interpretation = "The predicted and observed maxima match.";

  if (predictedPeak < actualPeak) {
    interpretation =
      "The model underestimated the maximum discharge in the LOFO target series.";
  } else if (predictedPeak > actualPeak) {
    interpretation =
      "The model overestimated the maximum discharge in the LOFO target series.";
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
        <p className="text-xs text-slate-400">Maximum actual discharge</p>
        <p className="mt-2 text-lg font-semibold text-white">
          {formatNumber(actualPeak)} m³/s
        </p>
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
        <p className="text-xs text-slate-400">Maximum predicted discharge</p>
        <p className="mt-2 text-lg font-semibold text-white">
          {formatNumber(predictedPeak)} m³/s
        </p>
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
        <p className="text-xs text-slate-400">Absolute peak difference</p>
        <p className="mt-2 text-lg font-semibold text-white">
          {formatNumber(absoluteError)} m³/s
        </p>
      </div>

      <div className="sm:col-span-3">
        <p className="text-sm text-slate-300">{interpretation}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------

function FloodEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedEvent, setSelectedEvent] = useState(null);

  const [analysis, setAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState("");

  const [hydrograph, setHydrograph] = useState([]);
  const [hydrographLoading, setHydrographLoading] = useState(false);
  const [hydrographError, setHydrographError] = useState("");

  const [selectedHorizon, setSelectedHorizon] = useState(1);

  useEffect(() => {
    let cancelled = false;

    async function loadEvents() {
      setLoading(true);
      setError("");

      try {
        const response = await getFloodEvents();

        if (!Array.isArray(response)) {
          throw new Error("Invalid flood event response from the server.");
        }

        if (cancelled) return;

        setEvents(response);

        if (response.length > 0) {
          setSelectedEvent(response[0]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Flood events request failed:", err);
          setEvents([]);
          setError(err.message || "Unable to load flood events.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadEvents();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedEvent) {
      setAnalysis(null);
      setHydrograph([]);
      return undefined;
    }

    let cancelled = false;

    async function loadSelectedEvent() {
      setAnalysis(null);
      setHydrograph([]);
      setAnalysisError("");
      setHydrographError("");

      setAnalysisLoading(true);
      setHydrographLoading(true);

      const episodeId = selectedEvent.episode_id;
      const startDate = selectedEvent.start_date;
      const endDate = selectedEvent.end_date;

      try {
        const result = await getFloodEventAnalysis(episodeId);

        if (!cancelled) {
          setAnalysis(result);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Event analysis request failed:", err);
          setAnalysisError(err.message || "Unable to load event analysis.");
        }
      } finally {
        if (!cancelled) {
          setAnalysisLoading(false);
        }
      }

      try {
        if (!startDate || !endDate) {
          throw new Error("The selected event does not have valid dates.");
        }

        const extendedEnd = new Date(`${endDate}T00:00:00`);
        extendedEnd.setDate(extendedEnd.getDate() + 5);

        const endWithHorizon = [
          extendedEnd.getFullYear(),
          String(extendedEnd.getMonth() + 1).padStart(2, "0"),
          String(extendedEnd.getDate()).padStart(2, "0"),
        ].join("-");

        const result = await getHistoricalData({
          startDate,
          endDate: endWithHorizon,
          variable: "discharge_grdc",
          limit: 500,
        });

        if (!Array.isArray(result?.data)) {
          throw new Error("Invalid historical discharge response.");
        }

        if (!cancelled) {
          const observedByDate = new Map(
            result.data.map((item) => [
              String(item.date).slice(0, 10),
              item.value == null ? null : Number(item.value),
            ]),
          );

          const calendar = [];
          const cursor = new Date(`${startDate}T00:00:00Z`);
          const finalDate = new Date(`${endWithHorizon}T00:00:00Z`);

          while (cursor <= finalDate) {
            const date = cursor.toISOString().slice(0, 10);
            const rawValue = observedByDate.get(date);

            calendar.push({
              date,
              value:
                rawValue == null || !Number.isFinite(rawValue)
                  ? null
                  : rawValue,
            });

            cursor.setUTCDate(cursor.getUTCDate() + 1);
          }

          setHydrograph(result.data.length > 0 ? calendar : []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Hydrograph request failed:", err);
          setHydrographError(
            err.message || "Unable to load observed discharge.",
          );
        }
      } finally {
        if (!cancelled) {
          setHydrographLoading(false);
        }
      }
    }

    loadSelectedEvent();

    return () => {
      cancelled = true;
    };
  }, [selectedEvent]);

  const selectedMetric = useMemo(() => {
    if (!Array.isArray(analysis?.metrics)) {
      return null;
    }

    return (
      analysis.metrics.find(
        (item) => Number(item.horizon_days) === Number(selectedHorizon),
      ) || null
    );
  }, [analysis, selectedHorizon]);

  const selectedV4Classification = useMemo(() => {
    const rows = analysis?.v4_difficulty?.event_classification;

    if (!Array.isArray(rows)) return null;

    return (
      rows.find(
        (item) => Number(item.horizon_days) === Number(selectedHorizon),
      ) || null
    );
  }, [analysis, selectedHorizon]);

  const selectedV4Summary = useMemo(() => {
    const rows = analysis?.v4_difficulty?.classifier_summary;

    if (!Array.isArray(rows)) return null;

    return (
      rows.find(
        (item) => Number(item.horizon_days) === Number(selectedHorizon),
      ) || null
    );
  }, [analysis, selectedHorizon]);

  const selectedV4Correlations = useMemo(() => {
    const rows = analysis?.v4_difficulty?.correlations;

    if (!Array.isArray(rows)) return [];

    return rows
      .filter((item) => Number(item.horizon_days) === Number(selectedHorizon))
      .slice()
      .sort(
        (a, b) => Math.abs(b.spearman_rho ?? 0) - Math.abs(a.spearman_rho ?? 0),
      )
      .slice(0, 5);
  }, [analysis, selectedHorizon]);

  const selectedPredictions = useMemo(() => {
    if (!Array.isArray(analysis?.predictions)) {
      return [];
    }

    return analysis.predictions
      .filter((item) => Number(item.horizon_days) === Number(selectedHorizon))
      .sort((a, b) =>
        String(a.target_date).localeCompare(String(b.target_date)),
      );
  }, [analysis, selectedHorizon]);

  const selectedImportance = useMemo(() => {
    if (!Array.isArray(analysis?.feature_importance)) {
      return [];
    }

    return analysis.feature_importance.filter(
      (item) => Number(item.horizon_days) === Number(selectedHorizon),
    );
  }, [analysis, selectedHorizon]);

  const difficultyByHorizon = useMemo(() => {
    const result = {};

    for (const horizon of HORIZONS) {
      const metric = analysis?.metrics?.find(
        (item) => Number(item.horizon_days) === horizon,
      );

      result[horizon] = metric?.difficulty || null;
    }

    return result;
  }, [analysis]);

  const totalHistoricalEvents = events.length;

  return (
    <main className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
            RESEARCH EXPERIMENT 02
          </p>

          <h1 className="mt-2 text-3xl font-bold text-white">
            Leave-One-Flood-Event-Out Evaluation
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Evaluate how well the Random Forest forecasting model generalizes to
            flood events excluded from model training.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Historical research analysis only. This page does not display live
            flood alerts.
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Warning thresholds</p>

          <div className="mt-1 flex flex-wrap gap-3 text-sm font-semibold">
            {WARNING_THRESHOLDS.map((threshold) => (
              <span key={threshold.label} style={{ color: threshold.color }}>
                {threshold.label}: {formatNumber(threshold.value)} m³/s
              </span>
            ))}
          </div>
        </div>
      </header>

      <section className={glassCard}>
        <SectionTitle
          eyebrow="EXPERIMENT METHODOLOGY"
          title="How LOFO Evaluation Works"
          description="Testing model generalization across individual flood events."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-semibold text-cyan-300">STEP 01</p>
            <h3 className="mt-2 font-semibold text-white">
              Hold out one event
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              A complete flood event is excluded from the training data.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-semibold text-cyan-300">STEP 02</p>
            <h3 className="mt-2 font-semibold text-white">
              Generate forecasts
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              The trained model generates calendar-correct 1-day, 3-day and
              5-day predictions for the held-out event.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-semibold text-cyan-300">STEP 03</p>
            <h3 className="mt-2 font-semibold text-white">
              Evaluate generalization
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Predictions are compared with observed discharge to examine errors
              on an unseen event.
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          LOFO evaluates event-level generalization. It is distinct from a
          random row-level train/test split.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Historical Flood Events"
          value={loading ? "..." : error ? "—" : totalHistoricalEvents}
          description="Records in the historical event database; not the LOFO or V4 sample size"
        />

        <MetricCard
          label="Event Detection Threshold"
          value="1,114.16 m³/s"
          description="Configured discharge threshold"
        />

        <MetricCard
          label="Observed Discharge Period"
          value="1987–2007"
          description="Available historical observations"
        />
      </section>

      <section className={glassCard}>
        <SectionTitle
          eyebrow="HISTORICAL RECORDS"
          title="Historical Flood Events"
          description="Select an event to inspect its hydrograph, LOFO predictions, difficulty, and feature importance."
        />

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-white/10">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.05] text-slate-300">
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Start</th>
                  <th className="px-4 py-3">End</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Peak Discharge</th>
                  <th className="px-4 py-3">Peak Date</th>
                </tr>
              </thead>

              <tbody>
                {events.map((event, index) => {
                  const isSelected =
                    Number(selectedEvent?.episode_id) ===
                    Number(event.episode_id);

                  return (
                    <tr
                      key={event.episode_id ?? index}
                      className={`border-b border-white/[0.06] transition ${
                        isSelected ? "bg-cyan-400/10" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEvent(event);
                            setSelectedHorizon(1);
                          }}
                          aria-pressed={isSelected}
                          className="font-semibold text-cyan-300 hover:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                        >
                          Event {event.episode_id ?? index + 1}
                        </button>
                      </td>

                      <td className="px-4 py-3 text-slate-300">
                        {event.start_date ?? "—"}
                      </td>

                      <td className="px-4 py-3 text-slate-300">
                        {event.end_date ?? "—"}
                      </td>

                      <td className="px-4 py-3 text-slate-300">
                        {event.duration_days != null
                          ? `${event.duration_days} days`
                          : "—"}
                      </td>

                      <td className="px-4 py-3 text-slate-300">
                        {formatNumber(event.peak_discharge)} m³/s
                      </td>

                      <td className="px-4 py-3 text-slate-300">
                        {event.peak_date ?? "—"}
                      </td>
                    </tr>
                  );
                })}

                {loading && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-slate-400"
                    >
                      Loading historical flood events...
                    </td>
                  </tr>
                )}

                {!loading && !error && events.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-slate-400"
                    >
                      No historical flood events found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Event boundaries are retrieved from the historical flood-event
          database. LOFO evaluation is available only for events included in the
          research folds.
        </p>
      </section>

      {selectedEvent && (
        <>
          <section className={glassCard}>
            <SectionTitle
              eyebrow="SELECTED EVENT"
              title={`Historical Flood Event ${selectedEvent.episode_id}`}
              description="Observed event information and research evaluation results."
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Start date", formatDate(selectedEvent.start_date)],
                ["End date", formatDate(selectedEvent.end_date)],
                [
                  "Duration",
                  selectedEvent.duration_days != null
                    ? `${selectedEvent.duration_days} days`
                    : "—",
                ],
                [
                  "Peak discharge",
                  `${formatNumber(selectedEvent.peak_discharge)} m³/s`,
                ],
                ["Peak date", formatDate(selectedEvent.peak_date)],
                ["Event ID", selectedEvent.episode_id],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-3"
                >
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className="mt-1 font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>

            {analysisLoading && (
              <p className="mt-4 text-sm text-slate-400">
                Loading event-level research results...
              </p>
            )}

            {analysisError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300"
              >
                {analysisError}
              </div>
            )}

            {analysis &&
              !analysis.metrics?.some(
                (metric) =>
                  metric.difficulty && metric.difficulty !== "UNAVAILABLE",
              ) && (
                <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.07] p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/20 bg-amber-400/10">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-5 w-5 text-amber-300"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                        <path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                      </svg>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-amber-200">
                          LOFO evaluation unavailable
                        </h3>

                        <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          Not evaluated
                        </span>
                      </div>

                      <p className="mt-2 text-sm leading-relaxed text-slate-300">
                        This flood event does not have an eligible
                        Leave-One-Flood-Event-Out (LOFO) evaluation in the
                        available research results.
                      </p>

                      <div className="mt-3 flex items-start gap-2 border-t border-amber-400/10 pt-3">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 3v18h18" />
                          <path d="m7 14 4-4 4 4 6-7" />
                        </svg>

                        <p className="text-xs leading-relaxed text-slate-400">
                          You can still explore this event's observed historical
                          discharge and hydrological characteristics below.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="OBSERVED DISCHARGE"
              title="Historical Event Hydrograph"
              description="Daily observed discharge during the selected event and the following five days."
            />

            {hydrographLoading && (
              <p className="text-sm text-slate-400">
                Loading observed discharge...
              </p>
            )}

            {hydrographError && (
              <p className="text-sm text-red-300">{hydrographError}</p>
            )}

            {!hydrographLoading && !hydrographError && (
              <ObservedHydrograph data={hydrograph} />
            )}

            <p className="mt-3 text-xs text-slate-500">
              Dashed reference lines show the configured Yellow, Orange, and Red
              warning thresholds. Missing observations remain visible as gaps.
              The chart shows observed discharge, not model predictions.
            </p>
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="HYDROLOGICAL CONDITIONS"
              title="Event Characteristics"
              description="Hydrological and antecedent conditions recorded for this event."
            />

            {analysisLoading ? (
              <p className="text-sm text-slate-400">
                Loading event characteristics...
              </p>
            ) : (
              <CharacteristicsGrid
                characteristics={analysis?.characteristics}
              />
            )}
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="EVENT-LEVEL GENERALIZATION"
              title="Held-Out Flood Event Results"
              description="Inspect the predictions and errors produced when the selected flood event was excluded from model training."
            />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label
                  htmlFor="event-horizon"
                  className="mb-2 block text-xs text-slate-400"
                >
                  Forecast horizon
                </label>

                <select
                  id="event-horizon"
                  className={inputClass}
                  value={selectedHorizon}
                  onChange={(event) =>
                    setSelectedHorizon(Number(event.target.value))
                  }
                >
                  <option value={1}>1-day forecast</option>
                  <option value={3}>3-day forecast</option>
                  <option value={5}>5-day forecast</option>
                </select>
              </div>

              {selectedMetric && (
                <div>
                  <p className="mb-2 text-xs text-slate-400">
                    Event difficulty
                  </p>
                  <DifficultyBadge level={selectedMetric.difficulty} />
                </div>
              )}
            </div>

            {selectedMetric && selectedMetric.difficulty !== "UNAVAILABLE" ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <MetricCard
                    label="Event MAE"
                    value={`${formatNumber(selectedMetric.mae)} m³/s`}
                    description="Mean absolute error"
                  />

                  <MetricCard
                    label="Event RMSE"
                    value={`${formatNumber(selectedMetric.rmse)} m³/s`}
                    description="Root mean squared error"
                  />

                  <MetricCard
                    label="R²"
                    value={formatNumber(selectedMetric.r2, 3)}
                    description="Coefficient of determination"
                  />

                  <MetricCard
                    label="Warning accuracy"
                    value={
                      selectedMetric.warning_accuracy == null
                        ? "—"
                        : `${formatNumber(
                            selectedMetric.warning_accuracy * 100,
                            1,
                          )}%`
                    }
                    description="Warning-category agreement"
                  />
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Test observations: {selectedMetric.n_test}. Difficulty is
                  classified retrospectively using this horizon's LOFO event-MAE
                  median and the existing 75%/125% thresholds.
                </p>
              </>
            ) : (
              <div className="rounded-lg border border-yellow-400/20 bg-yellow-400/10 p-4 text-sm text-yellow-200">
                No LOFO fold result is available for this event at the selected
                horizon. No event difficulty is assigned.
              </div>
            )}

            <div className="mt-8">
              <h3 className="mb-2 text-base font-semibold text-white">
                Observed vs Predicted Discharge
              </h3>

              <p className="mb-4 text-xs text-slate-400">
                Actual future discharge and the corresponding LOFO prediction
                are aligned to their calendar target dates.
              </p>

              <PredictionComparisonChart data={selectedPredictions} />
            </div>

            <div className="mt-8">
              <h3 className="mb-3 text-base font-semibold text-white">
                Peak Discharge Comparison
              </h3>

              <p className="mb-4 text-xs text-slate-400">
                Comparison of the maximum actual and predicted values in the
                selected horizon's LOFO target series.
              </p>

              <PeakComparison data={selectedPredictions} />
            </div>

            <div className="mt-8">
              <h3 className="mb-3 text-base font-semibold text-white">
                LOFO Prediction Records
              </h3>

              <div className="max-h-[420px] overflow-auto rounded-lg border border-white/10">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="sticky top-0 bg-[#172b3d] text-slate-300">
                    <tr>
                      <th className="px-3 py-3">Origin date</th>
                      <th className="px-3 py-3">Target date</th>
                      <th className="px-3 py-3">Actual</th>
                      <th className="px-3 py-3">Predicted</th>
                      <th className="px-3 py-3">Absolute error</th>
                      <th className="px-3 py-3">Actual warning</th>
                      <th className="px-3 py-3">Predicted warning</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedPredictions.map((item, index) => (
                      <tr
                        key={`${item.date ?? item.origin_date ?? "unknown"}-${index}`}
                        className="border-t border-white/[0.06] text-slate-300"
                      >
                        <td className="px-3 py-2">
                          {item.date ?? item.origin_date ?? "—"}
                        </td>

                        <td className="px-3 py-2">{item.target_date}</td>

                        <td className="px-3 py-2">
                          {formatNumber(item.actual_future_discharge)}
                        </td>

                        <td className="px-3 py-2">
                          {formatNumber(item.predicted_discharge)}
                        </td>

                        <td className="px-3 py-2">
                          {formatNumber(item.absolute_error)}
                        </td>

                        <td className="px-3 py-2">
                          {item.actual_warning ?? "—"}
                        </td>

                        <td className="px-3 py-2">
                          {item.predicted_warning ?? "—"}
                        </td>
                      </tr>
                    ))}

                    {selectedPredictions.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-slate-400"
                        >
                          No prediction records are available for this event and
                          horizon.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="SEPARATE RESEARCH EXPERIMENT"
              title="V4 Event-Difficulty Classification"
              description="A separate classifier experiment. These outputs are not the same as retrospective LOFO MAE-based difficulty labels."
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(analysis?.v4_difficulty?.classifier_summary || []).map(
                (item) => (
                  <div
                    key={item.horizon_days}
                    className="rounded-lg border border-white/10 bg-white/[0.04] p-4"
                  >
                    <p className="text-sm text-slate-400">
                      {item.horizon_days}-day classifier
                    </p>

                    <p className="mt-2 text-xl font-semibold text-white">
                      {formatNumber(item.balanced_accuracy * 100, 1)}%
                    </p>

                    <p className="text-xs text-slate-500">Balanced accuracy</p>

                    <div className="mt-3 flex justify-between gap-3 text-xs text-slate-400">
                      <span>MCC: {formatNumber(item.mcc, 3)}</span>
                      <span>Events: {item.events}</span>
                    </div>
                  </div>
                ),
              )}
            </div>

            <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-white">
                  Event {selectedEvent.episode_id} · {selectedHorizon}-day
                  classification
                </h3>

                {selectedV4Classification ? (
                  <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                    Classified
                  </span>
                ) : (
                  <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
                    Not Available
                  </span>
                )}
              </div>

              {selectedV4Classification ? (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <MetricCard
                    label="Actual class"
                    value={
                      selectedV4Classification.actual_high_difficulty === 1
                        ? "High difficulty"
                        : "Not high"
                    }
                    description="V4 reference label"
                  />

                  <MetricCard
                    label="Predicted class"
                    value={
                      selectedV4Classification.predicted_high_difficulty === 1
                        ? "High difficulty"
                        : "Not high"
                    }
                    description="V4 classifier output"
                  />

                  <MetricCard
                    label="Probability of high difficulty"
                    value={
                      selectedV4Classification.probability_high_difficulty ==
                      null
                        ? "—"
                        : `${formatNumber(
                            selectedV4Classification.probability_high_difficulty *
                              100,
                            1,
                          )}%`
                    }
                    description="Model-estimated probability"
                  />
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  No V4 classification record exists for this event and horizon.
                  The absence of a record is shown as Not Available, not as a
                  low-difficulty prediction.
                </p>
              )}

              {selectedV4Summary && (
                <p className="mt-3 text-xs text-slate-500">
                  Horizon-level validation: balanced accuracy{" "}
                  {formatNumber(selectedV4Summary.balanced_accuracy, 3)}, MCC{" "}
                  {formatNumber(selectedV4Summary.mcc, 3)}, across{" "}
                  {selectedV4Summary.events} events.
                </p>
              )}
            </div>

            <div className="mt-5">
              <h3 className="font-semibold text-white">
                Strongest event-difficulty associations
              </h3>

              <p className="mt-1 text-xs leading-5 text-slate-500">
                Top five absolute Spearman correlations for this horizon.
                Associations are descriptive and do not establish causality.
              </p>

              <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="bg-white/[0.04] text-slate-300">
                    <tr>
                      <th className="px-3 py-2">Feature</th>
                      <th className="px-3 py-2">Spearman ρ</th>
                      <th className="px-3 py-2">p-value</th>
                      <th className="px-3 py-2">Events</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedV4Correlations.map((item) => (
                      <tr
                        key={item.feature}
                        className="border-t border-white/[0.06] text-slate-300"
                      >
                        <td className="px-3 py-2">{item.feature}</td>
                        <td className="px-3 py-2">
                          {formatNumber(item.spearman_rho, 3)}
                        </td>
                        <td className="px-3 py-2">
                          {formatNumber(item.p_value, 4)}
                        </td>
                        <td className="px-3 py-2">{item.n_events ?? "—"}</td>
                      </tr>
                    ))}

                    {selectedV4Correlations.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-5 text-center text-slate-400"
                        >
                          No V4 correlation records are available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="EVENT DIFFICULTY"
              title="Difficulty Across Forecast Horizons"
              description="Retrospective classification based on each event's LOFO MAE relative to the median event MAE for that horizon."
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {HORIZONS.map((horizon) => {
                const metric = analysis?.metrics?.find(
                  (item) => Number(item.horizon_days) === horizon,
                );

                return (
                  <div
                    key={horizon}
                    className="rounded-lg border border-white/10 bg-white/[0.04] p-4"
                  >
                    <p className="text-sm text-slate-400">
                      {horizon}-day horizon
                    </p>

                    <div className="mt-3">
                      <DifficultyBadge level={difficultyByHorizon[horizon]} />
                    </div>

                    <p className="mt-3 text-sm text-white">
                      MAE: {formatNumber(metric?.mae)} m³/s
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Median reference: {formatNumber(metric?.median_mae)} m³/s
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <DifficultyBadge level="LOW" />
                <p className="mt-2 text-xs text-slate-400">
                  MAE ≤ 75% of median MAE
                </p>
              </div>

              <div>
                <DifficultyBadge level="MEDIUM" />
                <p className="mt-2 text-xs text-slate-400">
                  MAE between 75% and 125% of median MAE
                </p>
              </div>

              <div>
                <DifficultyBadge level="HIGH" />
                <p className="mt-2 text-xs text-slate-400">
                  MAE greater than 125% of median MAE
                </p>
              </div>
            </div>
          </section>

          <section className={glassCard}>
            <SectionTitle
              eyebrow="EXPLAINABILITY"
              title="Event-Level Feature Importance"
              description={`Permutation importance for event ${selectedEvent.episode_id} at the selected forecast horizon.`}
            />

            <div className="mb-4">
              <p className="text-sm text-slate-300">
                Horizon: {selectedHorizon}-day
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Values are event-level permutation importance, not percentages.
                Negative values are retained as reported in the research file.
              </p>
            </div>

            <FeatureImportanceChart data={selectedImportance} />

            {selectedImportance.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead className="bg-white/[0.04] text-slate-300">
                    <tr>
                      <th className="px-3 py-3">Feature</th>
                      <th className="px-3 py-3">Importance</th>
                      <th className="px-3 py-3">Standard deviation</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedImportance
                      .slice()
                      .sort(
                        (a, b) =>
                          Math.abs(b.importance ?? 0) -
                          Math.abs(a.importance ?? 0),
                      )
                      .map((item) => (
                        <tr
                          key={item.feature}
                          className="border-t border-white/[0.06] text-slate-300"
                        >
                          <td className="px-3 py-2">{item.feature}</td>

                          <td className="px-3 py-2">
                            {formatNumber(item.importance, 4)}
                          </td>

                          <td className="px-3 py-2">
                            {formatNumber(item.importance_std, 4)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="RESEARCH METHODOLOGY"
          title="How to interpret this page"
        />

        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-400">
          <li>
            Flood-event records are retrieved from the existing historical event
            database.
          </li>

          <li>
            Observed hydrographs use daily historical discharge observations.
          </li>

          <li>
            Prediction comparisons use the uploaded calendar-correct
            Leave-One-Flood-Event-Out (LOFO) results.
          </li>

          <li>
            The target date is the forecast-origin date plus the selected
            calendar horizon.
          </li>

          <li>
            Event difficulty is a retrospective description of observed LOFO
            error. It is not a prediction of future event difficulty.
          </li>

          <li>
            Feature importance is descriptive and does not establish causality.
          </li>

          <li>
            Events without an eligible LOFO fold are not assigned fabricated
            prediction errors or difficulty categories.
          </li>
        </ul>
      </section>
    </main>
  );
}

export default FloodEvents;
