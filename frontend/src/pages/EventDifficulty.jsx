import { useEffect, useMemo, useState } from "react";
import {
  getDifficulty,
  getDifficultyEventDetails,
  getDifficultyCorrelations,
  getDifficultyClassifier,
} from "../services/api";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  Cell,
  ReferenceDot,
} from "recharts";

const HORIZONS = [1, 3, 5];

const CARD = "rounded-xl border border-white/10 bg-[#102235]/90 p-5 shadow-lg";

const COLORS = {
  LOW: "#34d399",
  MEDIUM: "#fbbf24",
  HIGH: "#fb7185",
};

const number = (v, d = 2) =>
  v === null || v === undefined || v === "" || !Number.isFinite(Number(v))
    ? "—"
    : Number(v).toLocaleString(undefined, {
        maximumFractionDigits: d,
        minimumFractionDigits: d,
      });

function Badge({ value }) {
  const level = String(value || "").toUpperCase();

  return (
    <span
      className="rounded-full border px-2.5 py-1 text-xs font-semibold"
      style={{
        color: COLORS[level] || "#94a3b8",
        borderColor: `${COLORS[level] || "#64748b"}55`,
        background: `${COLORS[level] || "#64748b"}15`,
      }}
    >
      {level || "Not evaluated"}
    </span>
  );
}

function Heading({ eyebrow, title, description }) {
  return (
    <div className="mb-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
        {eyebrow}
      </p>

      <h2 className="mt-1 text-xl font-semibold text-white">{title}</h2>

      {description && (
        <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
      )}
    </div>
  );
}

function Tip({ active, payload, label, unit = "" }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-white/10 bg-[#071522] p-3 text-xs shadow-xl">
      <p className="mb-2 font-semibold text-white">{label}</p>

      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color || "#e2e8f0" }}>
          {p.name}: {number(p.value, 3)}
          {unit ? ` ${unit}` : ""}
        </p>
      ))}
    </div>
  );
}

function downloadCsv(filename, rows) {
  if (!rows?.length) return;

  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];

  const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

  const csv = [
    headers.map(quote).join(","),
    ...rows.map((row) => headers.map((h) => quote(row[h])).join(",")),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

const CHARACTERISTIC_FIELDS = [
  ["peak_discharge", "Peak discharge", "m³/s"],
  ["duration_days", "Duration", "days"],
  ["rise_rate_m3s_per_day", "Rise rate", "m³/s/day"],
  ["max_rainfall_event", "Maximum event rainfall", "source units"],
  ["soil_moisture_onset", "Soil moisture at onset", "source units"],
  ["reservoir_storage_onset", "Reservoir storage at onset", "source units"],
  ["antecedent_discharge", "Antecedent discharge", "m³/s"],
  ["rainfall_cum_3d", "Rainfall, 3-day cumulative", "source units"],
  ["rainfall_cum_7d", "Rainfall, 7-day cumulative", "source units"],
  ["rainfall_cum_14d", "Rainfall, 14-day cumulative", "source units"],
  ["rainfall_cum_30d", "Rainfall, 30-day cumulative", "source units"],
];

export default function EventDifficulty() {
  const [horizon, setHorizon] = useState(3);

  const [data, setData] = useState({
    1: [],
    3: [],
    5: [],
  });

  const [correlations, setCorrelations] = useState([]);

  const [classifier, setClassifier] = useState({
    summary: [],
    predictions: [],
  });

  const [compareIds, setCompareIds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("mae");

  const [metric, setMetric] = useState("mae");

  const [selectedId, setSelectedId] = useState(null);

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Load all horizons and research data.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [one, three, five, corr, classifierData] = await Promise.all([
          getDifficulty(1),
          getDifficulty(3),
          getDifficulty(5),
          getDifficultyCorrelations(),
          getDifficultyClassifier(),
        ]);

        if (!cancelled) {
          setData({
            1: one,
            3: three,
            5: five,
          });

          setCorrelations(corr);

          setClassifier(
            classifierData || {
              summary: [],
              predictions: [],
            },
          );
        }
      } catch (e) {
        if (!cancelled) {
          setError(e.message || "Unable to load event difficulty data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const current = data[horizon] || [];

  // Search, filtering and sorting.
  const filtered = useMemo(() => {
    return current
      .filter(
        (e) => difficultyFilter === "ALL" || e.difficulty === difficultyFilter,
      )
      .filter((e) => String(e.episode_id).includes(search.trim()))
      .sort(
        (a, b) =>
          Number(b[sortBy] ?? -Infinity) - Number(a[sortBy] ?? -Infinity),
      );
  }, [current, difficultyFilter, search, sortBy]);

  // Difficulty counts.
  const counts = useMemo(() => {
    return current.reduce(
      (acc, e) => {
        acc[e.difficulty] = (acc[e.difficulty] || 0) + 1;

        return acc;
      },
      {
        LOW: 0,
        MEDIUM: 0,
        HIGH: 0,
      },
    );
  }, [current]);

  // Event × horizon comparison.
  const horizonRows = useMemo(() => {
    const ids = [
      ...new Set(
        HORIZONS.flatMap((h) =>
          (data[h] || []).map((e) => String(e.episode_id)),
        ),
      ),
    ];

    return ids
      .map((id) => {
        const row = {
          episode_id: id,
        };

        HORIZONS.forEach((h) => {
          const found = (data[h] || []).find(
            (e) => String(e.episode_id) === id,
          );

          row[`h${h}`] = found?.[metric] ?? null;
        });

        return row;
      })
      .sort((a, b) => {
        const valueA = Math.max(
          0,
          ...HORIZONS.map((h) => Number(a[`h${h}`] ?? 0)),
        );

        const valueB = Math.max(
          0,
          ...HORIZONS.map((h) => Number(b[`h${h}`] ?? 0)),
        );

        return valueB - valueA;
      });
  }, [data, metric]);

  const selected = current.find(
    (e) => String(e.episode_id) === String(selectedId),
  );

  const selectedCorrelations = correlations.filter(
    (c) => Number(c.horizon_days) === horizon,
  );

  const selectedClassifier = classifier.summary.find(
    (c) => Number(c.horizon_days) === horizon,
  );

  const compareEvents = current.filter((e) =>
    compareIds.includes(String(e.episode_id)),
  );

  const highestMae = [...current].sort(
    (a, b) => Number(b.mae) - Number(a.mae),
  )[0];

  const lowestMae = [...current].sort(
    (a, b) => Number(a.mae) - Number(b.mae),
  )[0];

  const highestRmse = [...current].sort(
    (a, b) => Number(b.rmse) - Number(a.rmse),
  )[0];

  const horizonTrend = HORIZONS.map((h) => ({
    horizon: `${h}-day`,

    meanMae: (data[h] || []).length
      ? data[h].reduce((sum, e) => sum + Number(e.mae || 0), 0) / data[h].length
      : null,

    meanRmse: (data[h] || []).length
      ? data[h].reduce((sum, e) => sum + Number(e.rmse || 0), 0) /
        data[h].length
      : null,
  }));

  const observedPeakPoint = detail?.predictions?.length
    ? detail.predictions.reduce((best, row) =>
        Number(row.actual) > Number(best.actual) ? row : best,
      )
    : null;

  const predictedPeakPoint = detail?.predictions?.length
    ? detail.predictions.reduce((best, row) =>
        Number(row.predicted) > Number(best.predicted) ? row : best,
      )
    : null;

  // Load selected event details.
  useEffect(() => {
    let cancelled = false;

    if (selectedId === null) {
      setDetail(null);
      return;
    }

    setDetailLoading(true);
    setDetailError("");

    getDifficultyEventDetails(horizon, selectedId)
      .then((result) => {
        if (!cancelled) {
          setDetail(result);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(e.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [horizon, selectedId]);

  const distribution = ["LOW", "MEDIUM", "HIGH"].map((level) => ({
    level,
    count: counts[level] || 0,
    percentage: current.length
      ? ((counts[level] || 0) / current.length) * 100
      : 0,
  }));

  return (
    <main className="space-y-7 text-slate-200">
      {/* PAGE HEADER */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            RESEARCH EXPERIMENT 03
          </p>

          <h1 className="mt-1 text-3xl font-bold text-white">
            Event Difficulty Analysis
          </h1>

          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Event-level forecast errors and hydrological characteristics from
            calendar-correct Leave-One-Flood-Event-Out evaluation.
          </p>
        </div>

        <label className="text-xs text-slate-400">
          Forecast horizon
          <select
            value={horizon}
            onChange={(e) => {
              setHorizon(Number(e.target.value));
              setSelectedId(null);
            }}
            className="mt-1 block rounded-lg border border-white/10 bg-[#14283a] px-4 py-2 text-sm text-white"
          >
            {HORIZONS.map((h) => (
              <option key={h} value={h}>
                {h}-Day Forecast
              </option>
            ))}
          </select>
        </label>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200"
        >
          {error}
        </div>
      )}

      {/* A. DIFFICULTY SUMMARY */}
      <section>
        <Heading
          eyebrow="A · Difficulty distribution"
          title={`${horizon}-Day Event Difficulty Summary`}
          description="Counts and percentages are recalculated from the LOFO event records for the selected horizon."
        />

        <div className="grid gap-3 sm:grid-cols-3">
          {["LOW", "MEDIUM", "HIGH"].map((level) => (
            <div key={level} className={CARD}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{level} difficulty</p>

                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    background: COLORS[level],
                  }}
                />
              </div>

              <p className="mt-3 text-3xl font-bold text-white">
                {loading ? "…" : counts[level] || 0}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {current.length
                  ? number(((counts[level] || 0) / current.length) * 100, 1)
                  : "0.0"}
                % of evaluated events
              </p>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Evaluated: {loading ? "…" : current.length} events. Events without a
          LOFO result are excluded.
        </p>

        <div className={`${CARD} mt-4 h-100`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" />

              <XAxis
                dataKey="level"
                stroke="#94a3b8"
                tick={{ fontSize: 12 }}
                label={{
                  value: "Event difficulty category",
                  position: "insideBottom",
                  offset: -2,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <YAxis
                stroke="#94a3b8"
                allowDecimals={false}
                label={{
                  value: "Number of events",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <Tooltip content={<Tip unit="events" />} />

              <Bar dataKey="count" name="Events" radius={[5, 5, 0, 0]}>
                {distribution.map((d) => (
                  <Cell key={d.level} fill={COLORS[d.level]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* B. EVENT RANKING */}
      <section className={CARD}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Heading
              eyebrow="B · Event ranking"
              title="LOFO Event Performance"
              description="Select a row to inspect its event characteristics and actual-versus-predicted discharge series."
            />
          </div>

          <button
            onClick={() =>
              downloadCsv(`event_difficulty_${horizon}day.csv`, filtered)
            }
            className="rounded-lg border border-cyan-400/30 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10"
          >
            Export filtered CSV
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event ID…"
            className="rounded-lg border border-white/10 bg-[#0b1b2a] px-3 py-2 text-sm text-white"
          />

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0b1b2a] px-3 py-2 text-sm text-white"
          >
            <option value="ALL">All difficulty levels</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0b1b2a] px-3 py-2 text-sm text-white"
          >
            <option value="mae">Sort: MAE</option>
            <option value="rmse">Sort: RMSE</option>
          </select>

          <span className="self-center text-xs text-slate-500">
            Select up to 4 events to compare below.
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-white/[0.04] text-xs uppercase text-slate-400">
              <tr>
                {[
                  "Compare",
                  "Rank",
                  "Event",
                  "Start",
                  "End",
                  "Duration",
                  "MAE (m³/s)",
                  "RMSE (m³/s)",
                  "Difficulty",
                ].map((h) => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-slate-400">
                    Loading results…
                  </td>
                </tr>
              ) : (
                filtered.map((e, i) => (
                  <tr
                    key={e.episode_id}
                    onClick={() => setSelectedId(e.episode_id)}
                    className={`cursor-pointer border-t border-white/[0.06] hover:bg-cyan-400/[0.07] ${
                      String(selectedId) === String(e.episode_id)
                        ? "bg-cyan-400/[0.10]"
                        : ""
                    }`}
                  >
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(String(e.episode_id))}
                        disabled={
                          !compareIds.includes(String(e.episode_id)) &&
                          compareIds.length >= 4
                        }
                        onClick={(event) => event.stopPropagation()}
                        onChange={(event) =>
                          setCompareIds((old) =>
                            event.target.checked
                              ? [...old, String(e.episode_id)]
                              : old.filter((id) => id !== String(e.episode_id)),
                          )
                        }
                      />
                    </td>

                    <td className="px-3 py-3 text-slate-500">{i + 1}</td>

                    <td className="px-3 py-3 font-semibold text-white">
                      Event {e.episode_id}
                    </td>

                    <td className="px-3 py-3">
                      {e.start || e.test_start || "—"}
                    </td>

                    <td className="px-3 py-3">{e.end || e.test_end || "—"}</td>

                    <td className="px-3 py-3">
                      {e.duration_days == null
                        ? "—"
                        : `${number(e.duration_days, 0)} d`}
                    </td>

                    <td className="px-3 py-3 font-medium">
                      {number(e.mae, 3)}
                    </td>

                    <td className="px-3 py-3">{number(e.rmse, 3)}</td>

                    <td className="px-3 py-3">
                      <Badge value={e.difficulty} />
                    </td>
                  </tr>
                ))
              )}

              {!loading && !filtered.length && (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-slate-400">
                    No events match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* C. SELECTED EVENT DETAILS */}
      {selected && (
        <section className={CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Heading
                eyebrow="C · Selected event"
                title={`Event ${selected.episode_id} · ${horizon}-Day Detail`}
                description="Event characteristics and LOFO prediction series."
              />
            </div>

            <button
              onClick={() => setSelectedId(null)}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
            >
              Close detail
            </button>
          </div>

          <div className="mb-4 flex flex-wrap gap-3 text-sm">
            <Badge value={selected.difficulty} />

            <span className="text-slate-400">
              MAE <b className="text-white">{number(selected.mae, 3)}</b>
            </span>

            <span className="text-slate-400">
              RMSE <b className="text-white">{number(selected.rmse, 3)}</b>
            </span>

            <span className="text-slate-400">
              R² <b className="text-white">{number(selected.r2, 3)}</b>
            </span>

            <span className="text-slate-400">
              Test observations{" "}
              <b className="text-white">{selected.n_test ?? "—"}</b>
            </span>
          </div>

          {/* PEAK METRICS */}
          <h3 className="mb-3 text-sm font-semibold text-white">
            Peak-specific performance
          </h3>

          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Observed peak", selected.observed_peak_discharge, "m³/s"],
              ["Predicted peak", selected.predicted_peak_discharge, "m³/s"],
              [
                "Peak magnitude error",
                selected.peak_magnitude_absolute_error,
                "m³/s",
              ],
              [
                "Peak magnitude error %",
                selected.peak_magnitude_percentage_error,
                "%",
              ],
              ["Peak timing error", selected.peak_timing_error_days, "days"],
              ["Peak direction", selected.peak_prediction_direction, ""],
              ["Peak timing", selected.peak_timing_interpretation, ""],
              ["Peak evaluation points", selected.peak_evaluation_points, ""],
            ].map(([label, value, unit]) => (
              <div
                key={label}
                className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
              >
                <p className="text-xs text-slate-500">{label}</p>

                <p className="mt-1 font-semibold text-white">
                  {typeof value === "string" &&
                  [
                    "OVERPREDICTION",
                    "UNDERPREDICTION",
                    "MATCH",
                    "EARLY",
                    "LATE",
                    "ON TIME",
                  ].includes(value)
                    ? value
                    : number(value, 2)}

                  {value == null ? "" : ` ${unit}`}
                </p>
              </div>
            ))}
          </div>

          {!selected.peak_metrics_available && (
            <p className="mb-4 text-xs text-amber-300">
              {selected.peak_metrics_reason ||
                "Peak metrics unavailable for this event."}
            </p>
          )}

          {/* EVENT CHARACTERISTICS */}
          <h3 className="mb-3 text-sm font-semibold text-white">
            Event characteristics
          </h3>

          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CHARACTERISTIC_FIELDS.map(([key, label, unit]) => (
              <div
                key={key}
                className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
              >
                <p className="text-xs text-slate-500">{label}</p>

                <p className="mt-1 font-semibold text-white">
                  {number(selected[key], 3)}

                  <span className="text-xs font-normal text-slate-500">
                    {selected[key] == null ? "" : ` ${unit}`}
                  </span>
                </p>
              </div>
            ))}
          </div>

          {/* HYDROGRAPH */}
          <h3 className="mb-2 text-sm font-semibold text-white">
            Observed vs. Predicted Discharge Hydrograph
            <span className="ml-2 text-xs font-normal text-slate-400">
              (m³/s)
            </span>
          </h3>

          {detailLoading ? (
            <p className="p-8 text-center text-slate-400">
              Loading prediction series…
            </p>
          ) : detailError ? (
            <p className="rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">
              {detailError}
            </p>
          ) : detail?.predictions?.length ? (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={detail.predictions}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" />

                  <XAxis
                    dataKey="target_date"
                    tick={{ fontSize: 10, fill: "#94a3b8" }}
                    stroke="#94a3b8"
                    label={{
                      value: "Target date",
                      position: "insideBottom",
                      offset: -5,
                      fill: "#cbd5e1",
                      fontSize: 12,
                    }}
                  />

                  <YAxis
                    stroke="#94a3b8"
                    label={{
                      value: "Discharge (m³/s)",
                      angle: -90,
                      position: "insideLeft",
                      fill: "#cbd5e1",
                      fontSize: 12,
                    }}
                  />

                  <Tooltip content={<Tip unit="m³/s" />} />

                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="Observed discharge"
                    stroke="#22d3ee"
                    dot={false}
                    strokeWidth={2}
                  />

                  <Line
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted discharge"
                    stroke="#fbbf24"
                    dot={false}
                    strokeWidth={2}
                  />

                  {observedPeakPoint && (
                    <ReferenceDot
                      x={observedPeakPoint.target_date}
                      y={observedPeakPoint.actual}
                      r={6}
                      fill="#22d3ee"
                      stroke="#ffffff"
                      label="Observed peak"
                    />
                  )}

                  {predictedPeakPoint && (
                    <ReferenceDot
                      x={predictedPeakPoint.target_date}
                      y={predictedPeakPoint.predicted}
                      r={6}
                      fill="#fbbf24"
                      stroke="#ffffff"
                      label="Predicted peak"
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="p-6 text-sm text-slate-500">
              No prediction rows are available for this event and horizon.
            </p>
          )}

          <p className="mt-2 text-xs text-slate-500">
            Peak values are calculated from matched forecast target dates within
            the event start and end dates. They should be interpreted as peak
            estimates from the available LOFO prediction series.
          </p>
        </section>
      )}

      {/* D. EVENT × HORIZON HEATMAP */}
      <section className={CARD}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Heading
            eyebrow="D · Cross-horizon comparison"
            title="Event × Horizon Error Heatmap"
            description={`Each cell shows ${metric.toUpperCase()} in m³/s for an event and forecast horizon. Darker cells indicate larger errors. Blank cells indicate events without LOFO evaluation.`}
          />

          <div className="flex gap-2">
            <button
              onClick={() => setMetric("mae")}
              className={`rounded-lg px-3 py-2 text-xs ${
                metric === "mae"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "bg-white/5 text-slate-400"
              }`}
            >
              MAE
            </button>

            <button
              onClick={() => setMetric("rmse")}
              className={`rounded-lg px-3 py-2 text-xs ${
                metric === "rmse"
                  ? "bg-cyan-400/20 text-cyan-200"
                  : "bg-white/5 text-slate-400"
              }`}
            >
              RMSE
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-slate-400">
                <th className="p-3 text-left">Flood event</th>

                {HORIZONS.map((h) => (
                  <th key={h} className="p-3">
                    {h}-day forecast
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {horizonRows.map((row) => (
                <tr
                  key={row.episode_id}
                  className="border-t border-white/[0.06]"
                >
                  <td className="p-3 font-medium text-white">
                    Event {row.episode_id}
                  </td>

                  {HORIZONS.map((h) => {
                    const value = row[`h${h}`];

                    const all = horizonRows.flatMap((r) =>
                      HORIZONS.map((x) => Number(r[`h${x}`])).filter(
                        Number.isFinite,
                      ),
                    );

                    const max = Math.max(1, ...all);

                    const alpha =
                      value == null ? 0 : 0.12 + 0.65 * (Number(value) / max);

                    return (
                      <td key={h} className="p-2 text-center">
                        <button
                          disabled={value == null}
                          onClick={() => {
                            setHorizon(h);
                            setSelectedId(row.episode_id);
                          }}
                          title={
                            value == null
                              ? "Not evaluated"
                              : `Open Event ${row.episode_id}, ${h}-day detail`
                          }
                          className="w-full rounded-md px-2 py-3 text-xs font-semibold disabled:cursor-not-allowed disabled:text-slate-700"
                          style={{
                            background:
                              value == null
                                ? "rgba(255,255,255,.025)"
                                : `rgba(34,211,238,${alpha})`,
                            color: value == null ? "#475569" : "#f8fafc",
                          }}
                        >
                          {value == null ? "—" : number(value, 1)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-slate-400">
            Rows: Flood events | Columns: Forecast horizons (days) | Cell
            values: {metric.toUpperCase()} (m³/s). Darker shading represents
            larger forecast errors.
          </p>
        </div>

        <button
          onClick={() =>
            downloadCsv(`event_horizon_${metric}.csv`, horizonRows)
          }
          className="mt-3 rounded-lg border border-cyan-400/30 px-3 py-2 text-xs text-cyan-200"
        >
          Export horizon comparison
        </button>
      </section>

      {/* E. CORRELATIONS */}
      <section className={CARD}>
        <Heading
          eyebrow="E · Hydrological associations"
          title="Event Characteristics and Forecast Difficulty"
          description={`Spearman rank associations reported in the V4 analysis for the ${horizon}-day horizon. These are associations, not evidence of causation.`}
        />

        {selectedCorrelations.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="p-3">Feature</th>
                  <th className="p-3">Spearman ρ</th>
                  <th className="p-3">p-value</th>
                  <th className="p-3">Events</th>
                  <th className="p-3">Interpretation</th>
                </tr>
              </thead>

              <tbody>
                {selectedCorrelations.map((c) => (
                  <tr key={c.feature} className="border-t border-white/[0.06]">
                    <td className="p-3 text-white">{c.feature}</td>

                    <td className="p-3">{number(c.spearman_rho, 3)}</td>

                    <td className="p-3">{number(c.p_value, 4)}</td>

                    <td className="p-3">{c.n_events}</td>

                    <td className="p-3 text-xs">
                      {Number(c.p_value) < 0.05 ? (
                        <span className="text-emerald-300">p &lt; 0.05</span>
                      ) : (
                        <span className="text-slate-400">
                          Not significant at 0.05
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No correlation records are available for this horizon.
          </p>
        )}

        <p className="mt-3 text-xs leading-5 text-slate-500">
          Correlation results are based on the event counts reported in the V4
          CSV. Statistical significance does not establish causality, and the
          small event sample should be considered when interpreting effect
          strength.
        </p>

        <button
          onClick={() =>
            downloadCsv(
              `difficulty_correlations_${horizon}day.csv`,
              selectedCorrelations,
            )
          }
          className="mt-3 rounded-lg border border-cyan-400/30 px-3 py-2 text-xs text-cyan-200"
        >
          Export correlations
        </button>
      </section>

      {/* F. MULTI-EVENT COMPARISON */}
      {compareEvents.length > 0 && (
        <section className={CARD}>
          <div className="flex items-center justify-between gap-3">
            <Heading
              eyebrow="F · Selected-event comparison"
              title="Compare Events"
              description="Compare up to four selected events using the same horizon-specific LOFO metrics and event characteristics."
            />

            <button
              onClick={() => setCompareIds([])}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300"
            >
              Clear
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  {[
                    "Event",
                    "Difficulty",
                    "MAE",
                    "RMSE",
                    "Peak discharge",
                    "Duration",
                    "Rise rate",
                    "Rainfall 14d",
                    "Soil moisture",
                  ].map((label) => (
                    <th key={label} className="p-2">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {compareEvents.map((e) => (
                  <tr
                    key={e.episode_id}
                    className="border-t border-white/[0.06]"
                  >
                    <td className="p-2 text-white">Event {e.episode_id}</td>

                    <td className="p-2">
                      <Badge value={e.difficulty} />
                    </td>

                    <td className="p-2">{number(e.mae, 2)}</td>

                    <td className="p-2">{number(e.rmse, 2)}</td>

                    <td className="p-2">{number(e.peak_discharge, 1)}</td>

                    <td className="p-2">{number(e.duration_days, 0)}</td>

                    <td className="p-2">
                      {number(e.rise_rate_m3s_per_day, 1)}
                    </td>

                    <td className="p-2">{number(e.rainfall_cum_14d, 2)}</td>

                    <td className="p-2">{number(e.soil_moisture_onset, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={() =>
              downloadCsv(`event_comparison_${horizon}day.csv`, compareEvents)
            }
            className="mt-3 rounded-lg border border-cyan-400/30 px-3 py-2 text-xs text-cyan-200"
          >
            Export comparison
          </button>
        </section>
      )}

      {/* G. AUTOMATIC RESEARCH SUMMARY */}
      <section className={CARD}>
        <Heading
          eyebrow="G · Automatic research summary"
          title={`${horizon}-Day Research Findings`}
          description="Descriptive findings calculated from the current horizon's event-level LOFO results."
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg bg-white/[0.03] p-3">
            <p className="text-xs text-slate-500">Highest MAE</p>

            <p className="mt-1 font-semibold text-white">
              {highestMae ? `Event ${highestMae.episode_id}` : "—"}
            </p>

            <p className="text-xs text-slate-400">
              {number(highestMae?.mae, 2)} m³/s
            </p>
          </div>

          <div className="rounded-lg bg-white/[0.03] p-3">
            <p className="text-xs text-slate-500">Lowest MAE</p>

            <p className="mt-1 font-semibold text-white">
              {lowestMae ? `Event ${lowestMae.episode_id}` : "—"}
            </p>

            <p className="text-xs text-slate-400">
              {number(lowestMae?.mae, 2)} m³/s
            </p>
          </div>

          <div className="rounded-lg bg-white/[0.03] p-3">
            <p className="text-xs text-slate-500">Highest RMSE</p>

            <p className="mt-1 font-semibold text-white">
              {highestRmse ? `Event ${highestRmse.episode_id}` : "—"}
            </p>

            <p className="text-xs text-slate-400">
              {number(highestRmse?.rmse, 2)} m³/s
            </p>
          </div>

          <div className="rounded-lg bg-white/[0.03] p-3">
            <p className="text-xs text-slate-500">Events evaluated</p>

            <p className="mt-1 font-semibold text-white">{current.length}</p>

            <p className="text-xs text-slate-400">of 13 characterized events</p>
          </div>
        </div>

        <div className="mt-4 h-100">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={horizonTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff14" />

              <XAxis
                dataKey="horizon"
                stroke="#94a3b8"
                label={{
                  value: "Forecast horizon",
                  position: "insideBottom",
                  offset: -5,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <YAxis
                stroke="#94a3b8"
                label={{
                  value: "Mean forecast error (m³/s)",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <Tooltip content={<Tip unit="m³/s" />} />

              <Legend />

              <Bar dataKey="meanMae" name="Mean MAE" fill="#22d3ee" />

              <Bar dataKey="meanRmse" name="Mean RMSE" fill="#fbbf24" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          These are descriptive summaries of event-level scores. Differences
          across horizons do not by themselves establish a statistically
          significant change in model performance.
        </p>
      </section>

      {/* H. V4 CLASSIFIER */}
      <section className={CARD}>
        <Heading
          eyebrow="H · V4 classifier validation"
          title="High-Difficulty Classification Performance"
          description="Separate V4 classification experiment; these metrics are not the LOFO regression difficulty scores."
        />

        {selectedClassifier ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [
                "Balanced accuracy",
                number(Number(selectedClassifier.balanced_accuracy) * 100, 1) +
                  "%",
              ],
              [
                "Matthews correlation coefficient",
                number(selectedClassifier.mcc, 3),
              ],
              ["Events", selectedClassifier.events],
              [
                "Confusion matrix",
                "TN " +
                  selectedClassifier.tn +
                  " · FP " +
                  selectedClassifier.fp +
                  " · FN " +
                  selectedClassifier.fn +
                  " · TP " +
                  selectedClassifier.tp,
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-white/[0.03] p-3">
                <p className="text-xs text-slate-500">{label}</p>

                <p className="mt-1 font-semibold text-white">{value}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Classifier summary unavailable.
          </p>
        )}

        <p className="mt-3 text-xs text-slate-500">
          V4 classifier performance is reported separately from regression-based
          LOW/MEDIUM/HIGH event ranking.
        </p>
      </section>

      {/* I. METHODOLOGY */}
      <section className={CARD}>
        <Heading
          eyebrow="I · Methodology and data coverage"
          title="How Event Difficulty Is Assigned"
        />

        <div className="space-y-3 text-sm leading-6 text-slate-400">
          <p>
            Evaluation uses calendar-correct Leave-One-Flood-Event-Out (LOFO)
            results. The target date is matched to the forecast origin plus the
            selected horizon; event-level records are not generated by shifting
            rows.
          </p>

          <p>
            MAE is the mean absolute discharge error. RMSE gives greater weight
            to large errors. Both are reported in the discharge units used by
            the source dataset (m³/s).
          </p>

          <p>
            The existing classification is preserved: LOW when MAE ≤ 0.75 × the
            horizon-specific median; MEDIUM when MAE is above that threshold and
            ≤ 1.25 × the median; HIGH when MAE &gt; 1.25 × the median.
          </p>

          <p>
            Only events with valid LOFO evaluation records are classified. Event
            1 appears in the characteristics dataset but has no LOFO evaluation
            record, so it is not assigned a difficulty class.
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {HORIZONS.map((h) => (
            <div
              key={h}
              className="rounded-lg border border-white/10 bg-white/[0.03] p-3"
            >
              <p className="text-xs text-slate-500">{h}-day evaluated events</p>

              <p className="mt-1 text-xl font-semibold text-white">
                {data[h]?.length ?? 0} / 13
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
