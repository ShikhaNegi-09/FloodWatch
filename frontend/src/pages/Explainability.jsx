import { useEffect, useMemo, useState } from "react";
import { getExplainability } from "../services/api";

import {
  ResponsiveContainer,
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

const HORIZONS = ["1", "3", "5"];

const GROUPS = ["low", "medium", "high"];

function formatNumber(value, digits = 4) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return Number(value).toFixed(digits);
}

function getFeatureDescription(feature) {
  const name = String(feature || "").toLowerCase();

  if (name.includes("discharge") || name.includes("flow")) {
    return "Represents recent or historical river discharge information used by the forecasting model.";
  }

  if (name.includes("rain")) {
    return "Represents rainfall information that may capture recent or antecedent precipitation conditions.";
  }

  if (name.includes("soil")) {
    return "Represents soil moisture conditions that may provide information about catchment wetness.";
  }

  if (name.includes("reservoir") || name.includes("storage")) {
    return "Represents reservoir storage information included in the model inputs.";
  }

  if (name.includes("temperature")) {
    return "Represents temperature information supplied to the forecasting model.";
  }

  if (name.includes("et") || name.includes("evapotranspiration")) {
    return "Represents evapotranspiration information included among the model inputs.";
  }

  if (name.includes("sin") || name.includes("cos") || name.includes("day")) {
    return "Represents seasonal or calendar-related information used by the model.";
  }

  return "This input variable provides information to the forecasting model. Its importance describes model reliance, not physical causation.";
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
        <p className="mt-1 text-sm leading-6 text-slate-400">{description}</p>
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
      <p className="mb-2 text-sm font-semibold text-white">{label}</p>

      {payload.map((item) => (
        <p key={item.dataKey} className="text-xs text-slate-300">
          {item.name}:{" "}
          <span className="font-semibold text-white">
            {formatNumber(item.value)}
          </span>
        </p>
      ))}
    </div>
  );
}

function GroupBadge({ group }) {
  const styles = {
    low: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
    medium: "border-yellow-400/20 bg-yellow-400/10 text-yellow-300",
    high: "border-red-400/20 bg-red-400/10 text-red-300",
  };

  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase ${
        styles[group] || "border-white/10 bg-white/5 text-slate-400"
      }`}
    >
      {group}
    </span>
  );
}

function Explainability() {
  const [horizon, setHorizon] = useState("3");

  const [groupData, setGroupData] = useState({
    low: [],
    medium: [],
    high: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadExplainability() {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.all(
          GROUPS.map((group) => getExplainability(horizon, group)),
        );

        const nextData = {
          low: results[0],
          medium: results[1],
          high: results[2],
        };

        for (const group of GROUPS) {
          if (!Array.isArray(nextData[group])) {
            throw new Error(
              `Invalid explainability response for the ${group} difficulty group.`,
            );
          }
        }

        if (!cancelled) {
          setGroupData(nextData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load explainability results.");

          setGroupData({
            low: [],
            medium: [],
            high: [],
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadExplainability();

    return () => {
      cancelled = true;
    };
  }, [horizon, reloadKey]);

  // Build a weighted overall mean from the saved group means.
  // event_count is supplied by the backend.
  const globalImportance = useMemo(() => {
    const totals = new Map();

    for (const group of GROUPS) {
      for (const item of groupData[group] || []) {
        const feature = String(item.feature || "").trim();
        const importance = Number(item.importance);
        const eventCount = Number(item.event_count);

        if (
          !feature ||
          !Number.isFinite(importance) ||
          !Number.isFinite(eventCount) ||
          eventCount <= 0
        ) {
          continue;
        }

        const existing = totals.get(feature) || {
          weightedTotal: 0,
          eventCount: 0,
        };

        existing.weightedTotal += importance * eventCount;
        existing.eventCount += eventCount;

        totals.set(feature, existing);
      }
    }

    return Array.from(totals.entries())
      .map(([feature, value]) => ({
        feature,
        importance: value.weightedTotal / value.eventCount,
        event_count: value.eventCount,
      }))
      .sort((a, b) => Math.abs(b.importance) - Math.abs(a.importance));
  }, [groupData]);

  // Match the saved LOW and HIGH results by feature name.
  const comparisonData = useMemo(() => {
    const lowMap = new Map(
      (groupData.low || []).map((item) => [String(item.feature).trim(), item]),
    );

    const highMap = new Map(
      (groupData.high || []).map((item) => [String(item.feature).trim(), item]),
    );

    const features = new Set([...lowMap.keys(), ...highMap.keys()]);

    return Array.from(features)
      .map((feature) => {
        const low = lowMap.get(feature);
        const high = highMap.get(feature);

        return {
          feature,
          lowImportance:
            low && Number.isFinite(Number(low.importance))
              ? Number(low.importance)
              : null,
          highImportance:
            high && Number.isFinite(Number(high.importance))
              ? Number(high.importance)
              : null,
          lowEvents: Number(low?.event_count) || 0,
          highEvents: Number(high?.event_count) || 0,
        };
      })
      .sort((a, b) => {
        const aValue = Math.max(
          Math.abs(a.lowImportance ?? 0),
          Math.abs(a.highImportance ?? 0),
        );

        const bValue = Math.max(
          Math.abs(b.lowImportance ?? 0),
          Math.abs(b.highImportance ?? 0),
        );

        return bValue - aValue;
      });
  }, [groupData]);

  const comparisonChartData = useMemo(() => {
    return comparisonData.map((item) => ({
      feature: item.feature,
      low: item.lowImportance,
      high: item.highImportance,
    }));
  }, [comparisonData]);

  const featureCount = globalImportance.length;

  const totalGroupEvents = useMemo(() => {
    return GROUPS.reduce((total, group) => {
      const groupCount = Math.max(
        0,
        ...(groupData[group] || []).map(
          (item) => Number(item.event_count) || 0,
        ),
      );

      return total + groupCount;
    }, 0);
  }, [groupData]);

  return (
    <main className="space-y-8">
      {/* PAGE HEADER */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-white">
            Model Explainability
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Investigate which input features the model relies on when
            forecasting historical flood events.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Event-level permutation importance from the saved research results.
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Research experiment</p>

          <p className="text-sm font-semibold text-white">
            Experiment 5 — Feature Reliance
          </p>
        </div>
      </header>

      {/* SELECTION */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="ANALYSIS SETTINGS"
          title="Forecast Horizon"
          description="Feature importance is examined separately for each forecasting horizon."
        />

        <label className="block max-w-sm">
          <span className="mb-2 block text-xs font-medium text-slate-300">
            Select forecast horizon
          </span>

          <select
            value={horizon}
            onChange={(event) => setHorizon(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#14283a] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50"
          >
            <option value="1">1-Day Forecast</option>
            <option value="3">3-Day Forecast</option>
            <option value="5">5-Day Forecast</option>
          </select>
        </label>
      </section>

      {/* ERROR */}

      {error && (
        <section
          role="alert"
          className="rounded-xl border border-red-400/20 bg-red-400/10 p-4"
        >
          <p className="font-semibold text-red-300">
            Unable to load explainability results
          </p>

          <p className="mt-1 text-sm text-slate-400">{error}</p>

          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="mt-3 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-300 hover:bg-cyan-400/20"
          >
            Try Again
          </button>
        </section>
      )}

      {/* SUMMARY */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={glassCard}>
          <p className="text-sm text-slate-400">Forecast Horizon</p>

          <p className="mt-3 text-3xl font-bold text-white">{horizon} Day</p>

          <p className="mt-1 text-xs text-slate-500">
            Selected prediction horizon
          </p>
        </div>

        <div className={glassCard}>
          <p className="text-sm text-slate-400">Features Compared</p>

          <p className="mt-3 text-3xl font-bold text-white">
            {loading ? "..." : featureCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Features with saved importance results
          </p>
        </div>

        <div className={glassCard}>
          <p className="text-sm text-slate-400">Difficulty Groups</p>

          <p className="mt-3 text-3xl font-bold text-white">3</p>

          <p className="mt-1 text-xs text-slate-500">LOW, MEDIUM and HIGH</p>
        </div>
      </section>

      {/* GLOBAL IMPORTANCE */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="A. GLOBAL FEATURE IMPORTANCE"
          title="Overall Model Feature Reliance"
          description="Weighted overall mean of the saved event-level permutation importance values across the available difficulty groups."
        />

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">
            Loading global feature importance...
          </div>
        ) : globalImportance.length === 0 ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">
            No global feature-importance records are available for this horizon.
          </div>
        ) : (
          <div className="h-[440px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={globalImportance.slice(0, 20)}
                layout="vertical"
                margin={{
                  top: 10,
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
                  width={145}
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

                <Tooltip content={<ChartTooltip />} />

                <ReferenceLine x={0} stroke="#94a3b8" />

                <Bar
                  dataKey="importance"
                  name="Mean permutation importance"
                  fill="#22d3ee"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <p className="mt-3 text-xs leading-5 text-slate-500">
          X-axis: permutation importance (unitless). Y-axis: input features.
          Overall values are calculated by weighting each difficulty-group mean
          by its reported event count. These values are not percentages or
          scores out of 100.
        </p>
      </section>

      {/* GROUP COMPARISON */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="B. DIFFICULTY GROUP COMPARISON"
          title="Does Feature Reliance Change with Event Difficulty?"
          description="Compare saved feature-importance results for LOW- and HIGH-difficulty events at the selected forecast horizon."
        />

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">
            Loading difficulty-group comparison...
          </div>
        ) : comparisonChartData.length === 0 ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">
            No lower-versus-higher difficulty comparison is available.
          </div>
        ) : (
          <div className="h-[480px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonChartData.slice(0, 20)}
                layout="vertical"
                margin={{
                  top: 10,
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
                  width={145}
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

                <Tooltip content={<ChartTooltip />} />
                <Legend />

                <ReferenceLine x={0} stroke="#94a3b8" />

                <Bar dataKey="low" name="LOW difficulty" fill="#34d399" />

                <Bar dataKey="high" name="HIGH difficulty" fill="#f87171" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <GroupBadge group="low" />
            <span className="text-xs text-slate-400">
              Lower-difficulty category
            </span>
          </div>

          <div className="flex items-center gap-2">
            <GroupBadge group="high" />
            <span className="text-xs text-slate-400">
              Higher-difficulty category
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          X-axis: permutation importance (unitless). Y-axis: input features.
          Positive and negative values are retained as reported. The two series
          compare LOW- and HIGH-difficulty event groups.
        </p>
      </section>

      {/* FEATURE COMPARISON TABLE */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="C. FEATURE COMPARISON"
          title="LOW vs HIGH Difficulty Feature Importance"
          description="Side-by-side values from the saved permutation-importance results."
        />

        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Loading feature comparison...
          </p>
        ) : comparisonData.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            No feature comparison records are available.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-white/10">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-white/[0.04] text-slate-300">
                <tr>
                  <th className="px-4 py-3">Feature</th>
                  <th className="px-4 py-3">LOW importance</th>
                  <th className="px-4 py-3">HIGH importance</th>
                  <th className="px-4 py-3">Higher value</th>
                </tr>
              </thead>

              <tbody>
                {comparisonData.map((item) => {
                  let higherValue = "Not comparable";

                  if (
                    item.lowImportance !== null &&
                    item.highImportance !== null
                  ) {
                    if (item.lowImportance > item.highImportance) {
                      higherValue = "LOW";
                    } else if (item.highImportance > item.lowImportance) {
                      higherValue = "HIGH";
                    } else {
                      higherValue = "Equal";
                    }
                  }

                  return (
                    <tr
                      key={item.feature}
                      className="border-t border-white/[0.06] text-slate-300"
                    >
                      <td className="px-4 py-3 font-medium text-white">
                        {item.feature}
                      </td>

                      <td className="px-4 py-3">
                        {formatNumber(item.lowImportance)}
                      </td>

                      <td className="px-4 py-3">
                        {formatNumber(item.highImportance)}
                      </td>

                      <td className="px-4 py-3">{higherValue}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-3 text-xs leading-5 text-slate-500">
          A missing value means the corresponding group has no saved importance
          record for that feature. Importance values are compared as reported;
          negative values are not converted into positive scores.
        </p>
      </section>

      {/* MEDIUM GROUP */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="ADDITIONAL DIFFICULTY GROUP"
          title="MEDIUM-Difficulty Events"
          description="The medium group is retained separately so its saved results are not lost in the lower-versus-higher comparison."
        />

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Loading medium-difficulty results...
          </p>
        ) : groupData.medium.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No medium-difficulty importance records are available.
          </p>
        ) : (
          <div className="space-y-3">
            {groupData.medium
              .slice()
              .sort(
                (a, b) =>
                  Math.abs(Number(b.importance)) -
                  Math.abs(Number(a.importance)),
              )
              .slice(0, 10)
              .map((item) => (
                <div
                  key={item.feature}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] p-3 sm:flex-row sm:items-center"
                >
                  <span className="text-sm text-slate-200">{item.feature}</span>

                  <span className="text-sm font-semibold text-yellow-300">
                    {formatNumber(item.importance)}
                  </span>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* FEATURE INTERPRETATION */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="D. INTERPRETATION"
          title="What Do the Input Features Represent?"
          description="Feature names are taken from the saved research results. Select the meaning of a feature based on its actual name."
        />

        {loading ? (
          <p className="text-sm text-slate-400">
            Loading feature descriptions...
          </p>
        ) : globalImportance.length === 0 ? (
          <p className="text-sm text-slate-400">
            Feature interpretations will be available when importance results
            are returned.
          </p>
        ) : (
          <div className="space-y-3">
            {globalImportance.slice(0, 15).map((item) => (
              <div
                key={item.feature}
                className="rounded-lg border border-white/10 bg-white/[0.04] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-white">{item.feature}</h3>

                  <span className="text-sm font-semibold text-cyan-300">
                    {formatNumber(item.importance)}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {getFeatureDescription(item.feature)}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  {item.event_count} event(s) represented in the saved group
                  results.
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* RESEARCH INTERPRETATION */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="RESEARCH INTERPRETATION"
          title="How to Understand Feature Importance"
        />

        <div className="space-y-3 text-sm leading-6 text-slate-400">
          <p>
            Event-level permutation importance investigates how model
            performance changes when an input feature is shuffled. A larger
            positive importance indicates greater reliance on that feature under
            the evaluation procedure.
          </p>

          <p>
            If a recent discharge lag has high importance, this suggests that
            recent river-flow information is strongly used by the model when
            producing predictions.
          </p>

          <p>
            Comparing LOW- and HIGH-difficulty groups helps investigate whether
            the model relies on different input information when forecasting
            events with different levels of prediction error.
          </p>

          <p>
            The research findings indicate that feature reliance varies with
            forecast horizon and event difficulty, with clearer differences at
            the 3-day and 5-day horizons. Differences at the 1-day horizon were
            less statistically convincing.
          </p>
        </div>

        <div className="mt-5 rounded-lg border border-cyan-400/15 bg-cyan-400/[0.05] p-4">
          <p className="text-sm font-semibold text-cyan-200">
            Important research limitation
          </p>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Feature importance describes model reliance within the evaluation
            method. It does not prove that a feature physically caused a flood
            or caused a forecasting error. Results should also be interpreted in
            light of the limited number of evaluated flood events.
          </p>
        </div>
      </section>

      {/* METHODOLOGY */}

      <section className={glassCard}>
        <SectionTitle eyebrow="METHODOLOGY" title="About These Results" />

        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-400">
          <li>
            Results are retrieved from the saved event-level feature-importance
            research file through the existing backend API.
          </li>

          <li>
            Each difficulty group is calculated using the backend's existing
            horizon-specific MAE classification.
          </li>

          <li>
            The LOW and HIGH comparison uses the returned group-level mean
            importance values.
          </li>

          <li>
            The overall importance summary is a weighted average using the event
            counts returned by the backend.
          </li>

          <li>
            No illustrative importance scores are inserted into the research
            charts.
          </li>
        </ul>
      </section>
    </main>
  );
}

export default Explainability;
