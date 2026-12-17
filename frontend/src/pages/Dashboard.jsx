
import { Link } from "react-router-dom"
import {
  CalendarDays,
  BrainCircuit,
  Waves,
  ChartNoAxesCombined,
  Database,
  CloudRain,
  Lightbulb,
  ChartColumn,
  ArrowRight,
  Activity,
  Target,
  FlaskConical,
} from "lucide-react"

import DischargeChart from "../charts/DischargeChart"
import RainfallChart from "../charts/RainfallChart"

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl"

const experiments = [
  {
    number: "01",
    title: "Multi-Horizon Forecasting",
    description:
      "Generate river-discharge predictions for 1, 3 and 5 calendar days ahead.",
    objective:
      "Investigate forecasting performance across multiple prediction horizons.",
    path: "/experiments/forecasting",
    icon: CloudRain,
  },
  {
    number: "02",
    title: "LOFO Evaluation",
    description:
      "Evaluate model generalization on flood events excluded from model training.",
    objective:
      "Assess how well the forecasting model handles unseen flood events.",
    path: "/experiments/lofo",
    icon: Target,
  },
  {
    number: "03",
    title: "Event Difficulty Analysis",
    description:
      "Investigate differences in forecasting errors across individual flood events.",
    objective:
      "Examine event characteristics associated with lower or higher forecasting errors.",
    path: "/experiments/event-difficulty",
    icon: ChartNoAxesCombined,
  },
  {
    number: "04",
    title: "Difficulty Classification",
    description:
      "Explore whether event characteristics can help classify forecasting difficulty.",
    objective:
      "Evaluate difficulty classification performance across the three forecasting horizons.",
    path: "/experiments/difficulty-classification",
    icon: FlaskConical,
  },
  {
    number: "05",
    title: "Model Explainability",
    description:
      "Compare feature importance across different event-difficulty groups.",
    objective:
      "Investigate how model feature reliance varies between lower- and higher-difficulty events.",
    path: "/experiments/explainability",
    icon: Lightbulb,
  },
]

const researchOverview = [
  {
    title: "Dataset Coverage",
    value: "1987–2023",
    description: "Overall historical feature-matrix period",
    icon: CalendarDays,
  },
  {
    title: "Forecast Horizons",
    value: "3",
    description: "1-day, 3-day and 5-day ahead",
    icon: BrainCircuit,
  },
  {
    title: "LOFO Events",
    value: "13",
    description: "Events in the referenced LOFO evaluation",
    icon: Waves,
  },
  {
    title: "V4 Classification Events",
    value: "12",
    description: "Events in the separate classification experiment",
    icon: ChartNoAxesCombined,
  },
  {
    title: "Forecasting Methods",
    value: "2",
    description: "Random Forest and persistence baseline",
    icon: ChartColumn,
  },
]

const supportingPages = [
  {
    title: "Historical Data",
    description:
      "Explore historical discharge, rainfall, temperature and other hydrological variables.",
    path: "/historical-data",
    icon: Database,
  },
  {
    title: "Flood Events",
    description:
      "Explore individual historical flood events and their characteristics.",
    path: "/flood-events",
    icon: Waves,
  },
  {
    title: "Model Performance",
    description:
      "Compare Random Forest forecasting performance with the persistence baseline.",
    path: "/performance",
    icon: ChartColumn,
  },
]

function SectionHeading({ title, description }) {
  return (
    <div className="mb-4">
      <h2 className="text-xl font-bold text-white">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      )}
    </div>
  )
}

function Dashboard() {
  return (
    <div className="space-y-8">

      {/* 1. Project introduction */}
      <section className="relative overflow-hidden rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#12334b] via-[#10283e] to-[#0b1728] p-6 shadow-xl sm:p-8">
        <div className="relative z-10 max-w-3xl">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10">
              <Waves size={27} className="text-cyan-300" />
            </div>

            <div>
              <p className="text-xl font-bold text-white">FloodWatch</p>
              <p className="text-xs text-slate-400">
                White Volta River Basin, Ghana
              </p>
            </div>
          </div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
            Flood Forecasting and Decision Support
          </p>

          <h1 className="text-3xl font-bold leading-tight text-white sm:text-4xl">
            Understanding and Forecasting Flood Events
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
            A machine-learning-based flood forecasting and decision-support
            application that predicts future river discharge and investigates
            why forecasting performance differs across historical flood events.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/experiments/forecasting"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
            >
              Explore Forecasting
              <ArrowRight size={17} />
            </Link>

            <Link
              to="/experiments/lofo"
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Explore LOFO Results
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>

        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-20 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
      </section>

      {/* 2. Historical research notice */}
      <section className="flex flex-col gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.07] p-4 sm:flex-row sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-400/10">
          <Activity size={21} className="text-amber-300" />
        </div>

        <div>
          <h2 className="text-sm font-semibold text-amber-200">
            Historical Research Application
          </h2>

          <p className="mt-1 text-xs leading-6 text-amber-100/80">
            FloodWatch uses historical hydrological data and model-generated
            forecasts. It does not currently receive live river observations
            or provide operational real-time flood warnings.
          </p>
        </div>
      </section>

      {/* 3. Research overview */}
      <section>
        <SectionHeading
          title="Research Overview"
          description="Key information about the dataset and forecasting experiments."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {researchOverview.map((item) => {
            const Icon = item.icon

            return (
              <div key={item.title} className={glassCard}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm text-slate-400">{item.title}</p>

                  <Icon
                    size={21}
                    className="shrink-0 text-cyan-300"
                    aria-hidden="true"
                  />
                </div>

                <p className="mt-4 text-3xl font-bold text-white">
                  {item.value}
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          The LOFO evaluation and V4 binary difficulty-classification
          experiment are separate analyses. Their event counts should not
          be treated as interchangeable.
        </p>
      </section>

      {/* 4. Central research question */}
      <section className={glassCard}>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
          Central Research Question
        </p>

        <h2 className="mt-3 max-w-3xl text-2xl font-bold leading-snug text-white">
          Why are some flood events easier for machine-learning models
          to predict than others?
        </h2>

        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-400">
          FloodWatch investigates differences in forecasting errors across
          individual flood events and examines whether event characteristics
          and model feature reliance are associated with these differences.
        </p>
      </section>

      {/* 5. Five research experiments */}
      <section>
        <SectionHeading
          title="The Five Research Experiments"
          description="The main research components of the FloodWatch project, presented in their research order."
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {experiments.map((experiment) => {
            const Icon = experiment.icon

            return (
              <Link
                key={experiment.number}
                to={experiment.path}
                className="group flex gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-5 transition hover:-translate-y-0.5 hover:border-cyan-300/30 hover:bg-white/[0.07]"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10">
                  <Icon
                    size={23}
                    className="text-cyan-300"
                    aria-hidden="true"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wider text-cyan-300">
                      EXPERIMENT {experiment.number}
                    </p>

                    <ArrowRight
                      size={17}
                      className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300"
                    />
                  </div>

                  <h3 className="mt-1 font-semibold text-white">
                    {experiment.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {experiment.description}
                  </p>

                  <p className="mt-3 border-t border-white/[0.06] pt-3 text-xs leading-5 text-slate-500">
                    <span className="font-medium text-slate-400">
                      Research objective:{" "}
                    </span>
                    {experiment.objective}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 6. Research workflow */}
      <section className={glassCard}>
        <SectionHeading
          title="Research Workflow"
          description="How the five experiments contribute to the overall research investigation."
        />

        <div className="space-y-3">
          {experiments.map((experiment, index) => {
            const Icon = experiment.icon

            return (
              <div key={experiment.number}>
                <Link
                  to={experiment.path}
                  className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.025] p-3 transition hover:border-cyan-300/30 hover:bg-white/[0.06]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-xs font-bold text-cyan-300">
                    {experiment.number}
                  </span>

                  <Icon
                    size={18}
                    className="shrink-0 text-slate-400"
                    aria-hidden="true"
                  />

                  <span className="min-w-0 flex-1 text-sm font-medium text-slate-200">
                    {experiment.title}
                  </span>

                  <ArrowRight
                    size={16}
                    className="shrink-0 text-slate-500"
                  />
                </Link>

                {index < experiments.length - 1 && (
                  <div className="ml-[29px] h-3 border-l border-dashed border-cyan-400/30" />
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* 7. Historical hydrological charts */}
      <section>
        <SectionHeading
          title="Historical Hydrological Data"
          description="Observed discharge and rainfall patterns represented in the historical research dataset."
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className={glassCard}>
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <Activity size={19} className="text-cyan-300" />
                <h3 className="text-lg font-semibold text-white">
                  Historical Discharge
                </h3>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Observed discharge at the Nawuni gauge.
              </p>
            </div>

            <DischargeChart />
          </div>

          <div className={glassCard}>
            <div className="mb-4">
              <div className="flex items-center gap-2">
                <CloudRain size={19} className="text-cyan-300" />
                <h3 className="text-lg font-semibold text-white">
                  Historical Rainfall
                </h3>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Rainfall values recorded in the study-area dataset.
              </p>
            </div>

            <RainfallChart />
          </div>
        </div>
      </section>

      {/* 8. Dataset coverage */}
      <section className={glassCard}>
        <SectionHeading
          title="Understanding the Dataset"
          description="Different hydrological variables have different periods of data availability."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[450px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="px-3 py-3 font-medium">Variable</th>
                <th className="px-3 py-3 font-medium">Data availability</th>
                <th className="px-3 py-3 font-medium">Description</th>
              </tr>
            </thead>

            <tbody>
              <tr className="border-b border-white/[0.06]">
                <td className="px-3 py-3 text-slate-200">
                  Observed Discharge
                </td>
                <td className="px-3 py-3 text-slate-300">
                  Through 28 February 2007
                </td>
                <td className="px-3 py-3 text-slate-400">
                  Nawuni gauge
                </td>
              </tr>

              <tr className="border-b border-white/[0.06]">
                <td className="px-3 py-3 text-slate-200">Rainfall</td>
                <td className="px-3 py-3 text-slate-300">
                  Variable-specific coverage
                </td>
                <td className="px-3 py-3 text-slate-400">
                  <Link
                    to="/historical-data"
                    className="text-cyan-300 hover:text-cyan-200"
                  >
                    Check Historical Data
                  </Link>
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 text-slate-200">Soil Moisture</td>
                <td className="px-3 py-3 text-slate-300">
                  Variable-specific coverage
                </td>
                <td className="px-3 py-3 text-slate-400">
                  <Link
                    to="/historical-data"
                    className="text-cyan-300 hover:text-cyan-200"
                  >
                    Check Historical Data
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3">
          <p className="text-xs leading-6 text-amber-100/80">
            Important: The overall feature matrix covers 1987–2023, but
            observed discharge data ends on 28 February 2007. Later rainfall
            and soil-moisture records must not be interpreted as corresponding
            observed discharge records. Forecasting and event-level evaluation
            should be understood in the context of the available observed
            discharge period.
          </p>
        </div>
      </section>

      {/* 9. Supporting project pages */}
      <section>
        <SectionHeading
          title="Project & Data Resources"
          description="Supporting pages for exploring the dataset and model evaluation."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {supportingPages.map((page) => {
            const Icon = page.icon

            return (
              <Link
                key={page.path}
                to={page.path}
                className="group rounded-xl border border-white/10 bg-white/[0.04] p-5 transition hover:-translate-y-1 hover:border-cyan-300/30 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-400/10">
                    <Icon
                      size={21}
                      className="text-cyan-300"
                      aria-hidden="true"
                    />
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300"
                  />
                </div>

                <h3 className="mt-4 font-semibold text-white">
                  {page.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {page.description}
                </p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 10. Model performance shortcut */}
      <section className="flex flex-col gap-4 rounded-xl border border-cyan-300/20 bg-cyan-400/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10">
            <ChartColumn size={22} className="text-cyan-300" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Additional Model Performance Evaluation
            </h2>

            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">
              Examine forecasting errors, RMSE and MAE, and compare Random
              Forest predictions with the persistence baseline.
            </p>
          </div>
        </div>

        <Link
          to="/performance"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-cyan-300/30 px-4 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-300/10"
        >
          View Evaluation
          <ArrowRight size={17} />
        </Link>
      </section>

    </div>
  )
}

export default Dashboard
