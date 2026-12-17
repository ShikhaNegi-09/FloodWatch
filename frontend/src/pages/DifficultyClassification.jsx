import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";

const results = [
  {
    horizon: "1-day",
    accuracy: 0.417,
    mcc: -0.169,
    interpretation: "Weak",
    color: "#f87171",
  },
  {
    horizon: "3-day",
    accuracy: 0.833,
    mcc: 0.667,
    interpretation: "Promising",
    color: "#34d399",
  },
  {
    horizon: "5-day",
    accuracy: 0.25,
    mcc: -0.507,
    interpretation: "Weak",
    color: "#f87171",
  },
];

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.20)] backdrop-blur-2xl";

function MetricCard({ horizon, accuracy, mcc, interpretation }) {
  const isPromising = interpretation === "Promising";

  return (
    <div className={glassCard}>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{horizon} Forecast</p>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            isPromising
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
              : "border-red-400/20 bg-red-400/10 text-red-300"
          }`}
        >
          {interpretation}
        </span>
      </div>

      <p className="mt-4 text-xs text-slate-500">Balanced Accuracy</p>
      <p className="mt-1 text-3xl font-bold text-white">
        {accuracy.toFixed(3)}
      </p>

      <div className="mt-4 border-t border-white/10 pt-3">
        <p className="text-xs text-slate-500">
          Matthews Correlation Coefficient
        </p>
        <p
          className={`mt-1 text-xl font-semibold ${
            mcc >= 0 ? "text-emerald-300" : "text-red-300"
          }`}
        >
          {mcc.toFixed(3)}
        </p>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-white/10 bg-[#101e2d] p-3 shadow-xl">
      <p className="mb-2 text-sm font-semibold text-white">{label}</p>
      {payload.map((item) => (
        <p key={item.dataKey} className="text-xs text-slate-300">
          {item.name}:{" "}
          <span className="font-semibold text-white">
            {Number(item.value).toFixed(3)}
          </span>
        </p>
      ))}
    </div>
  );
}

function DifficultyClassification() {
  return (
    <main className="space-y-8">
      {/* PAGE HEADER */}

      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          RESEARCH EXPERIMENT 04
        </p>

        <h1 className="mt-2 text-3xl font-bold text-white">
          Difficulty Classification
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
          Investigating whether flood-event difficulty can be classified using
          event characteristics across different forecasting horizons.
        </p>

        <p className="mt-2 text-xs text-slate-500">
          Recorded V4 classification evaluation · 12 events per horizon
        </p>
      </header>

      {/* METHODOLOGY OVERVIEW */}

      <section className={glassCard}>
        <h2 className="text-lg font-semibold text-white">
          Experiment Overview
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          This experiment evaluates the classification of flood-event difficulty
          for 1-day, 3-day and 5-day forecasting horizons. Balanced accuracy and
          Matthews Correlation Coefficient (MCC) are used to assess
          classification performance.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              title: "Input",
              description: "Flood-event characteristics",
            },
            {
              title: "Task",
              description: "Event difficulty classification",
            },
            {
              title: "Evaluation",
              description: "Balanced accuracy and MCC",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-white/10 bg-white/[0.04] p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                {item.title}
              </p>
              <p className="mt-2 text-sm text-white">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* METRIC CARDS */}

      <section>
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            A. CLASSIFICATION RESULTS
          </p>
          <h2 className="mt-1 text-xl font-semibold text-white">
            Performance by Forecast Horizon
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Recorded V4 evaluation metrics. Each horizon contains 12 evaluated
            events.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {results.map((result) => (
            <MetricCard key={result.horizon} {...result} />
          ))}
        </div>
      </section>

      {/* BALANCED ACCURACY CHART */}

      <section className={glassCard}>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          B. BALANCED ACCURACY
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">
          Classification Accuracy Comparison
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Comparison of balanced accuracy across the three forecast horizons.
        </p>

        <div className="mt-5 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={results}
              margin={{ top: 15, right: 20, left: 20, bottom: 25 }}
            >
              <CartesianGrid
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="horizon"
                stroke="#94a3b8"
                tick={{ fontSize: 12 }}
                label={{
                  value: "Forecast Horizon",
                  position: "insideBottom",
                  offset: -8,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <YAxis
                domain={[0, 1]}
                stroke="#94a3b8"
                tick={{ fontSize: 11 }}
                label={{
                  value: "Balanced Accuracy (0–1)",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine
                y={0.5}
                stroke="#94a3b8"
                strokeDasharray="4 4"
                label={{
                  value: "0.5 Reference",
                  position: "insideTopRight",
                  fill: "#94a3b8",
                  fontSize: 10,
                }}
              />
              <Bar
                dataKey="accuracy"
                name="Balanced Accuracy"
                fill="#22d3ee"
                radius={[5, 5, 0, 0]}
                maxBarSize={75}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          The dashed line marks 0.5 as a visual reference, not a reported
          experimental decision threshold.
        </p>
      </section>

      {/* MCC CHART */}

      <section className={glassCard}>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          C. MATTHEWS CORRELATION COEFFICIENT
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">
          MCC Comparison Across Horizons
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          MCC provides an additional measure of classification quality,
          including the balance between classification outcomes.
        </p>

        <div className="mt-5 h-100 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={results}
              margin={{ top: 15, right: 20, left: 20, bottom: 25 }}
            >
              <CartesianGrid
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="horizon"
                stroke="#94a3b8"
                tick={{ fontSize: 12 }}
                label={{
                  value: "Forecast Horizon",
                  position: "insideBottom",
                  offset: -8,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />

              <YAxis
                domain={[-1, 1]}
                stroke="#94a3b8"
                tick={{ fontSize: 11 }}
                label={{
                  value: "Matthews Correlation Coefficient (MCC)",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 11,
                }}
              />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1.5} />
              <Bar
                dataKey="mcc"
                name="MCC"
                fill="#a78bfa"
                radius={[5, 5, 0, 0]}
                maxBarSize={75}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          MCC ranges from -1 to +1. Values closer to +1 indicate stronger
          classification agreement; values below zero indicate performance in
          the negative range.
        </p>
      </section>

      {/* RESEARCH INTERPRETATION */}

      <section className={glassCard}>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          D. RESEARCH INTERPRETATION
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">
          What Do the Results Indicate?
        </h2>

        <div className="mt-5 space-y-4">
          <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.05] p-4">
            <h3 className="font-semibold text-emerald-300">
              3-day horizon — strongest result
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              The 3-day forecast achieved a balanced accuracy of 0.833 and an
              MCC of 0.667. This was the strongest classification result among
              the three horizons.
            </p>
          </div>

          <div className="rounded-lg border border-red-400/20 bg-red-400/[0.05] p-4">
            <h3 className="font-semibold text-red-300">
              1-day and 5-day horizons — weak results
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              The 1-day horizon achieved 0.417 balanced accuracy and -0.169 MCC.
              The 5-day horizon achieved 0.250 balanced accuracy and -0.507 MCC.
              These results indicate weak classification performance.
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-white/10 pt-5">
          <h3 className="font-semibold text-white">Overall finding</h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            The experiment shows that classification performance differed
            substantially across forecasting horizons. Although the 3-day result
            is promising, the weak 1-day and 5-day results mean that consistent
            event difficulty classification has not been demonstrated.
          </p>
        </div>
      </section>

      {/* LIMITATIONS */}

      <section className={glassCard}>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          E. LIMITATIONS AND METHODOLOGY
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">
          Important Research Considerations
        </h2>

        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-6 text-slate-400">
          <li>
            Each forecast horizon was evaluated using a sample of 12 flood
            events.
          </li>
          <li>
            The results are exploratory and should be interpreted cautiously
            because of the limited event sample.
          </li>
          <li>
            Balanced accuracy and MCC provide complementary measures of
            classification performance.
          </li>
          <li>
            Strong performance at one horizon does not establish reliable
            classification at other horizons.
          </li>
          <li>
            These V4 classification results are separate from the 13-event LOFO
            evaluation and the LOW, MEDIUM and HIGH groupings used in other
            experiments.
          </li>
        </ul>
      </section>
    </main>
  );
}

export default DifficultyClassification;
