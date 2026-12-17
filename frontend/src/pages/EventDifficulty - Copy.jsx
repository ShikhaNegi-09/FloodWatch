import { useEffect, useMemo, useState } from "react";
import { getDifficulty } from "../services/api";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl";

const HORIZONS = ["1", "3", "5"];

const COLORS = {
  LOW: "#34d399",
  MEDIUM: "#facc15",
  HIGH: "#f87171",
};

function formatNumber(value, digits = 2) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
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

function SummaryCard({ title, value, description, color }) {
  return (
    <div className={glassCard}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{title}</p>
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>

      <p className="mt-3 text-3xl font-bold text-white">{value}</p>

      <p className="mt-1 text-xs text-slate-500">{description}</p>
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
            {formatNumber(item.value, 3)}
          </span>
        </p>
      ))}
    </div>
  );
}

function EventDifficulty() {
  const [difficultyData, setDifficultyData] = useState({
    1: [],
    3: [],
    5: [],
  });

  const [horizon, setHorizon] = useState("3");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAllHorizons() {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.all(
          HORIZONS.map((value) => getDifficulty(value)),
        );

        const nextData = {
          1: results[0],
          3: results[1],
          5: results[2],
        };

        for (const value of HORIZONS) {
          if (!Array.isArray(nextData[value])) {
            throw new Error(
              `Invalid difficulty data for the ${value}-day horizon.`,
            );
          }
        }

        if (!cancelled) {
          setDifficultyData(nextData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load event difficulty data.");
          setDifficultyData({
            1: [],
            3: [],
            5: [],
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadAllHorizons();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const currentData = difficultyData[horizon] || [];

  const rankedEvents = useMemo(() => {
    return [...currentData].sort((a, b) => Number(b.mae) - Number(a.mae));
  }, [currentData]);

  const difficultyCounts = useMemo(() => {
    return currentData.reduce(
      (counts, event) => {
        const level = String(event.difficulty || "").toUpperCase();

        if (Object.prototype.hasOwnProperty.call(counts, level)) {
          counts[level] += 1;
        }

        return counts;
      },
      { LOW: 0, MEDIUM: 0, HIGH: 0 },
    );
  }, [currentData]);

  const maeChartData = useMemo(() => {
    return rankedEvents
      .filter((event) => Number.isFinite(Number(event.mae)))
      .map((event) => ({
        event: `Event ${event.episode_id}`,
        mae: Number(event.mae),
      }));
  }, [rankedEvents]);

  const rmseChartData = useMemo(() => {
    return rankedEvents
      .filter((event) => Number.isFinite(Number(event.rmse)))
      .map((event) => ({
        event: `Event ${event.episode_id}`,
        rmse: Number(event.rmse),
      }));
  }, [rankedEvents]);

  const horizonComparison = useMemo(() => {
    const eventIds = new Set();

    for (const value of HORIZONS) {
      for (const event of difficultyData[value] || []) {
        if (event.episode_id !== null && event.episode_id !== undefined) {
          eventIds.add(String(event.episode_id));
        }
      }
    }

    return Array.from(eventIds)
      .map((id) => {
        const result = {
          event: `Event ${id}`,
          episode_id: id,
        };

        for (const value of HORIZONS) {
          const event = (difficultyData[value] || []).find(
            (item) => String(item.episode_id) === id,
          );

          result[`h${value}`] =
            event && Number.isFinite(Number(event.mae))
              ? Number(event.mae)
              : null;
        }

        return result;
      })
      .sort((a, b) => {
        const aValue = Math.max(
          0,
          ...[a.h1, a.h3, a.h5].filter(Number.isFinite),
        );

        const bValue = Math.max(
          0,
          ...[b.h1, b.h3, b.h5].filter(Number.isFinite),
        );

        return bValue - aValue;
      });
  }, [difficultyData]);

  const totalEvaluated = currentData.length;

  const factors = [
    {
      title: "Peak discharge",
      description: "The maximum observed discharge during the flood event.",
    },
    {
      title: "Discharge variability",
      description: "Changes and fluctuations in discharge during the event.",
    },
    {
      title: "Rapid discharge increases",
      description: "How quickly discharge rises during the event.",
    },
    {
      title: "Rainfall patterns",
      description:
        "Antecedent rainfall and rainfall accumulated over different periods.",
    },
    {
      title: "Soil moisture",
      description: "Soil moisture conditions around the event onset.",
    },
    {
      title: "Event duration",
      description: "The length of the identified flood event.",
    },
  ];

  return (
    <main className="space-y-8">
      {/* PAGE HEADER */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            RESEARCH EXPERIMENT 03
          </p>

          <h1 className="mt-1 text-3xl font-bold text-white">
            Event Difficulty Analysis
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Investigating how hydrological event characteristics are associated
            with differences in flood forecasting error.
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Based on event-level Leave-One-Flood-Event-Out evaluation results.
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Difficulty measurement</p>
          <p className="text-sm font-semibold text-white">Event-level MAE</p>
        </div>
      </header>

      {/* ERROR AND RETRY */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/20 bg-red-400/10 p-4"
        >
          <p className="font-semibold text-red-300">
            Unable to load difficulty analysis
          </p>

          <p className="mt-1 text-sm text-slate-400">{error}</p>

          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="mt-3 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-300 hover:bg-cyan-400/20"
          >
            Try Again
          </button>
        </div>
      )}

      {/* HORIZON SELECTOR */}

      <section className={glassCard}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <SectionTitle
              eyebrow="FORECAST SETTINGS"
              title="Select Forecast Horizon"
              description="Choose a horizon to inspect its event-level performance and difficulty categories."
            />
          </div>

          <select
            value={horizon}
            onChange={(event) => setHorizon(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#14283a] px-4 py-2.5 text-sm text-white outline-none focus:border-cyan-400/50 sm:w-48"
          >
            <option value="1">1-Day Forecast</option>
            <option value="3">3-Day Forecast</option>
            <option value="5">5-Day Forecast</option>
          </select>
        </div>
      </section>

      {/* DIFFICULTY SUMMARY */}

      <section>
        <SectionTitle
          eyebrow="A. DIFFICULTY DISTRIBUTION"
          title={`${horizon}-Day Event Difficulty Summary`}
          description="Number of evaluated events in each difficulty category for the selected horizon."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="LOW Difficulty"
            value={loading ? "..." : difficultyCounts.LOW}
            description="Events with comparatively lower MAE"
            color={COLORS.LOW}
          />

          <SummaryCard
            title="MEDIUM Difficulty"
            value={loading ? "..." : difficultyCounts.MEDIUM}
            description="Events with intermediate MAE"
            color={COLORS.MEDIUM}
          />

          <SummaryCard
            title="HIGH Difficulty"
            value={loading ? "..." : difficultyCounts.HIGH}
            description="Events with comparatively higher MAE"
            color={COLORS.HIGH}
          />
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Total evaluated events: {loading ? "..." : totalEvaluated}. Events
          without an eligible LOFO result are not included.
        </p>
      </section>

      {/* EVENT RANKING */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="B. EVENT RANKING"
          title="Events Ranked by Prediction Error"
          description="Events are ordered from highest to lowest MAE. A higher MAE indicates a larger average absolute prediction error."
        />

        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-white/[0.04] text-slate-300">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">MAE</th>
                <th className="px-4 py-3">RMSE</th>
                <th className="px-4 py-3">Difficulty</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    Loading event rankings...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    Ranking data could not be loaded.
                  </td>
                </tr>
              ) : rankedEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    No event evaluation records are available.
                  </td>
                </tr>
              ) : (
                rankedEvents.map((event, index) => (
                  <tr
                    key={event.episode_id ?? index}
                    className="border-t border-white/[0.06] transition hover:bg-white/[0.04]"
                  >
                    <td className="px-4 py-3 text-slate-400">{index + 1}</td>

                    <td className="px-4 py-3 font-medium text-white">
                      Event {event.episode_id}
                    </td>

                    <td className="px-4 py-3 text-slate-300">
                      {formatNumber(event.mae, 3)}
                    </td>

                    <td className="px-4 py-3 text-slate-300">
                      {formatNumber(event.rmse, 3)}
                    </td>

                    <td className="px-4 py-3">
                      <DifficultyBadge level={event.difficulty} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ERROR COMPARISON CHARTS */}

      <section>
        <SectionTitle
          eyebrow="C. ERROR COMPARISON"
          title="Event-Level Prediction Errors"
          description={`Comparison of event-level errors for the ${horizon}-day forecast horizon.`}
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {/* MAE */}

          <div className={glassCard}>
            <h3 className="text-lg font-semibold text-white">MAE Comparison</h3>

            <p className="mt-1 text-xs text-slate-400">
              Mean Absolute Error by flood event.
            </p>

            {loading ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                Loading chart...
              </div>
            ) : maeChartData.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                No MAE chart data available.
              </div>
            ) : (
              <div className="mt-5 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={maeChartData}
                    margin={{
                      top: 10,
                      right: 15,
                      left: 5,
                      bottom: 35,
                    }}
                  >
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="event"
                      stroke="#94a3b8"
                      tick={{ fontSize: 10 }}
                      angle={-35}
                      textAnchor="end"
                      interval={0}
                    />

                    <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />

                    <Tooltip content={<ChartTooltip />} />

                    <Bar
                      dataKey="mae"
                      name="MAE"
                      fill="#22d3ee"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* RMSE */}

          <div className={glassCard}>
            <h3 className="text-lg font-semibold text-white">
              RMSE Comparison
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Root Mean Squared Error by flood event.
            </p>

            {loading ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                Loading chart...
              </div>
            ) : rmseChartData.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                No RMSE chart data available.
              </div>
            ) : (
              <div className="mt-5 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rmseChartData}
                    margin={{
                      top: 10,
                      right: 15,
                      left: 5,
                      bottom: 35,
                    }}
                  >
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="event"
                      stroke="#94a3b8"
                      tick={{ fontSize: 10 }}
                      angle={-35}
                      textAnchor="end"
                      interval={0}
                    />

                    <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />

                    <Tooltip content={<ChartTooltip />} />

                    <Bar
                      dataKey="rmse"
                      name="RMSE"
                      fill="#a78bfa"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* HORIZON COMPARISON */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="D. HORIZON COMPARISON"
          title="Event Difficulty Across Forecast Horizons"
          description="Compare the same event's MAE across the 1-day, 3-day and 5-day forecasts. Missing values indicate that an event has no available result for that horizon."
        />

        {loading ? (
          <div className="flex h-72 items-center justify-center text-sm text-slate-400">
            Loading horizon comparison...
          </div>
        ) : horizonComparison.length === 0 ? (
          <div className="flex h-72 items-center justify-center text-sm text-slate-400">
            No cross-horizon comparison data available.
          </div>
        ) : (
          <div className="h-[420px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={horizonComparison}
                margin={{
                  top: 10,
                  right: 15,
                  left: 5,
                  bottom: 35,
                }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="3 3"
                />

                <XAxis
                  dataKey="event"
                  stroke="#94a3b8"
                  tick={{ fontSize: 10 }}
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                />

                <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} />

                <Tooltip content={<ChartTooltip />} />
                <Legend />

                <Bar dataKey="h1" name="1-day MAE" fill="#22d3ee" />

                <Bar dataKey="h3" name="3-day MAE" fill="#a78bfa" />

                <Bar dataKey="h5" name="5-day MAE" fill="#f59e0b" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Only events with available evaluation results are represented. The
          comparison does not assume that every event has results at every
          horizon.
        </p>
      </section>

      {/* ANTECEDENT RAINFALL FINDINGS */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="RESEARCH FINDINGS"
          title="Antecedent Rainfall and Prediction Error"
          description="Spearman rank correlations between 14-day antecedent rainfall and event-level MAE across forecast horizons."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { horizon: "1-Day", value: 0.58 },
            { horizon: "3-Day", value: 0.636 },
            { horizon: "5-Day", value: 0.608 },
          ].map((item) => (
            <div
              key={item.horizon}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-5"
            >
              <p className="text-sm text-slate-400">{item.horizon} Forecast</p>

              <p className="mt-3 text-3xl font-bold text-cyan-300">
                {item.value.toFixed(3)}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Spearman correlation (ρ)
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-lg border border-cyan-400/15 bg-cyan-400/[0.05] p-4">
          <p className="text-sm font-semibold text-cyan-200">
            Research interpretation
          </p>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Positive correlations were observed across all three forecast
            horizons. Within the analysed flood events, higher 14-day antecedent
            rainfall was associated with higher event-level prediction error.
            The strongest reported association was observed for the 3-day
            forecast horizon (ρ = 0.636).
          </p>
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          These results describe associations in a relatively small set of flood
          events. They do not establish a causal relationship between antecedent
          rainfall and forecasting error.
        </p>
      </section>

      {/* EVENT CHARACTERISTICS */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="E. HYDROLOGICAL CHARACTERISTICS"
          title="Hydrological Characteristics Investigated"
          description="These are characteristics investigated in the broader research analysis as possible associations with forecast difficulty."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {factors.map((factor) => (
            <div
              key={factor.title}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
            >
              <h3 className="font-semibold text-white">{factor.title}</h3>

              <p className="mt-2 text-xs leading-5 text-slate-400">
                {factor.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-lg border border-cyan-400/15 bg-cyan-400/[0.05] p-4">
          <p className="text-sm font-semibold text-cyan-200">
            Research interpretation
          </p>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            These characteristics are investigated to understand whether they
            are associated with differences in event-level prediction error. An
            observed association does not establish that a hydrological
            characteristic caused a particular forecasting difficulty.
          </p>
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          Note: The current difficulty API supplies event-level MAE, RMSE and
          difficulty categories. It does not supply numerical characteristic
          values to this page. Therefore, the characteristics above are
          presented as investigated factors, not as measured event-by-event
          comparisons.
        </p>
      </section>

      {/* METHODOLOGY */}

      <section className={glassCard}>
        <SectionTitle
          eyebrow="RESEARCH METHODOLOGY"
          title="How to Interpret Event Difficulty"
        />

        <div className="space-y-3 text-sm leading-6 text-slate-400">
          <p>
            Event difficulty is evaluated using event-level forecasting errors
            from Leave-One-Flood-Event-Out (LOFO) evaluation.
          </p>

          <p>
            MAE represents the average absolute difference between observed and
            predicted discharge. RMSE gives greater weight to larger errors.
          </p>

          <p>
            Difficulty categories are assigned using the existing research
            classification. The page displays the categories returned by the
            backend rather than recalculating or changing them.
          </p>

          <p>
            Events without an eligible LOFO evaluation are excluded from the
            corresponding results. They are not assigned fabricated errors or
            difficulty categories.
          </p>
        </div>
      </section>
    </main>
  );
}

export default EventDifficulty;
