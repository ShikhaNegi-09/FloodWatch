import { useEffect, useMemo, useState } from "react";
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
  ReferenceLine,
} from "recharts";
import { getHistoricalData } from "../services/api";

const glassCard =
  "rounded-xl border border-white/10 bg-white/[0.07] p-5 shadow-[0_8px_32px_rgba(0,0,0,0.25)] backdrop-blur-2xl";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400/50";

const VARIABLE_GROUPS = [
  {
    label: "Hydrological Variables",
    variables: [
      {
        label: "Discharge",
        key: "discharge_grdc",
        unit: "m³/s",
        description: "Observed river discharge",
      },
    ],
  },
  {
    label: "Meteorological Variables",
    variables: [
      {
        label: "Rainfall",
        key: "rainfall_mm",
        unit: "mm/day",
        description: "Daily rainfall",
      },
      {
        label: "Temperature",
        key: "temperature_c",
        unit: "°C",
        description: "Air temperature",
      },
      {
        label: "Evapotranspiration",
        key: "et_mm",
        unit: "mm/day",
        description: "Daily evapotranspiration",
      },
    ],
  },
  {
    label: "Soil Variables",
    variables: [
      {
        label: "Soil Moisture",
        key: "soil_moisture",
        unit: "m³/m³",
        description: "Volumetric soil water content",
      },
    ],
  },
  {
    label: "Reservoir Variables",
    variables: [
      {
        label: "Bagre Storage",
        key: "bagre_storage",
        unit: "10⁶ m³",
        description: "Bagré reservoir water storage",
      },
      {
        label: "30-Day Bagre Storage",
        key: "bagre_storage_30d",
        unit: "10⁶ m³",
        description: "Thirty-day Bagré reservoir storage feature",
      },
    ],
  },
  {
    label: "Derived Variables",
    variables: [
      {
        label: "Discharge Proxy",
        key: "discharge_proxy",
        unit: "m³/s",
        description: "Derived discharge proxy",
      },
      {
        label: "Bias-Corrected Discharge Proxy",
        key: "discharge_proxy_bc",
        unit: "m³/s",
        description: "Bias-corrected discharge proxy",
      },
    ],
  },
];

const ALL_VARIABLES = VARIABLE_GROUPS.flatMap((group) => group.variables);

const DEFAULT_VARIABLE = "discharge_grdc";

const WARNING_LEVELS = ["All levels", "Normal", "Yellow", "Orange", "Red"];

const WARNING_THRESHOLDS = {
  yellow: 1114.16,
  orange: 1362.21,
  red: 1898.58,
};

const PAGE_SIZE_OPTIONS = [10, 25, 50];

const getNumericValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const formatValue = (value) => {
  const number = getNumericValue(value);

  if (number === null) return "—";

  return number.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const formatInteger = (value) => {
  const number = getNumericValue(value);

  return number === null ? "—" : Math.round(number).toLocaleString();
};

const formatDate = (date) => {
  if (!date) return "—";

  const parsed = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// ---------------------------------------------------------
// WARNING LEVEL GUIDE
// ---------------------------------------------------------

function WarningLevelGuide() {
  return (
    <div className="mt-5 rounded-lg border border-white/10 bg-white/[0.035] p-4">
      <h3 className="text-sm font-semibold text-white">
        Understanding discharge warning levels
      </h3>

      <p className="mt-1 text-xs leading-5 text-slate-400">
        Warning categories are calculated from observed discharge. They are not
        live flood alerts. When another variable is selected, the warning filter
        still uses observed discharge for the same date.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3">
          <span className="text-xs font-semibold text-emerald-300">NORMAL</span>
          <p className="mt-1 text-sm text-white">
            Below {formatValue(WARNING_THRESHOLDS.yellow)} m³/s
          </p>
        </div>

        <div className="rounded-lg border border-yellow-400/20 bg-yellow-400/5 p-3">
          <span className="text-xs font-semibold text-yellow-300">YELLOW</span>
          <p className="mt-1 text-sm text-white">
            {formatValue(WARNING_THRESHOLDS.yellow)} to below{" "}
            {formatValue(WARNING_THRESHOLDS.orange)} m³/s
          </p>
        </div>

        <div className="rounded-lg border border-orange-400/20 bg-orange-400/5 p-3">
          <span className="text-xs font-semibold text-orange-300">ORANGE</span>
          <p className="mt-1 text-sm text-white">
            {formatValue(WARNING_THRESHOLDS.orange)} to below{" "}
            {formatValue(WARNING_THRESHOLDS.red)} m³/s
          </p>
        </div>

        <div className="rounded-lg border border-red-400/20 bg-red-400/5 p-3">
          <span className="text-xs font-semibold text-red-300">RED</span>
          <p className="mt-1 text-sm text-white">
            {formatValue(WARNING_THRESHOLDS.red)} m³/s and above
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// STATISTICS CARD
// ---------------------------------------------------------

function StatisticCard({ label, value, description }) {
  return (
    <article className={glassCard}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 break-words text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </article>
  );
}

// ---------------------------------------------------------
// CHART TOOLTIP
// ---------------------------------------------------------

function HistoricalChartTooltip({ active, payload, label, unit }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-white/10 bg-slate-950 p-3 shadow-xl">
      <p className="mb-2 text-xs text-slate-400">{formatDate(label)}</p>

      {payload.map((item) => (
        <p key={item.dataKey} className="text-sm font-semibold text-cyan-300">
          {formatValue(item.value)} {unit}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------
// HISTORICAL CHART
// ---------------------------------------------------------

function HistoricalChart({ data, variable }) {
  const chartData = useMemo(() => {
    return data
      .map((row) => ({
        date: row.date,
        value: getNumericValue(row.value),
      }))
      .filter((row) => row.date && row.value !== null)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const isRainfall = variable.key === "rainfall_mm";
  const isDischarge = variable.key === "discharge_grdc";

  if (chartData.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center text-sm text-slate-400">
        No chart data is available for this selection.
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-semibold text-white">
            {variable.label} over time
          </h3>
          <p className="text-xs text-slate-400">
            Historical observations for the selected date range.
          </p>
        </div>

        <span className="text-xs text-slate-400">
          {chartData.length} plotted observations
        </span>
      </div>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {isRainfall ? (
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 20, left: 25, bottom: 35 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.08)"
              />
              <XAxis
                dataKey="date"
                stroke="#94a3b8"
                tick={{ fontSize: 10 }}
                minTickGap={25}
                tickFormatter={(value) => value.slice(5)}
                label={{
                  value: "Date (MM-DD)",
                  position: "insideBottom",
                  offset: -20,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />
              <YAxis
                stroke="#94a3b8"
                tick={{ fontSize: 10 }}
                width={75}
                label={{
                  value: `${variable.label} (${variable.unit})`,
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 12,
                  style: { textAnchor: "middle" },
                }}
              />
              <Tooltip
                content={<HistoricalChartTooltip unit={variable.unit} />}
              />
              <Bar
                dataKey="value"
                name={variable.label}
                fill="#38bdf8"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          ) : (
            <LineChart
              data={chartData}
              margin={{ top: 20, right: 20, left: 25, bottom: 35 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.08)"
              />
              <XAxis
                dataKey="date"
                stroke="#94a3b8"
                tick={{ fontSize: 10 }}
                minTickGap={25}
                tickFormatter={(value) => value.slice(5)}
                label={{
                  value: "Date (MM-DD)",
                  position: "insideBottom",
                  offset: -20,
                  fill: "#cbd5e1",
                  fontSize: 12,
                }}
              />
              <YAxis
                stroke="#94a3b8"
                tick={{ fontSize: 10 }}
                width={75}
                label={{
                  value: `${variable.label} (${variable.unit})`,
                  angle: -90,
                  position: "insideLeft",
                  fill: "#cbd5e1",
                  fontSize: 12,
                  style: { textAnchor: "middle" },
                }}
              />
              <Tooltip
                content={<HistoricalChartTooltip unit={variable.unit} />}
              />

              {isDischarge && (
                <>
                  <ReferenceLine
                    y={WARNING_THRESHOLDS.yellow}
                    stroke="#facc15"
                    strokeDasharray="5 4"
                    label={{
                      value: "Yellow",
                      fill: "#facc15",
                      fontSize: 10,
                    }}
                  />
                  <ReferenceLine
                    y={WARNING_THRESHOLDS.orange}
                    stroke="#fb923c"
                    strokeDasharray="5 4"
                    label={{
                      value: "Orange",
                      fill: "#fb923c",
                      fontSize: 10,
                    }}
                  />
                  <ReferenceLine
                    y={WARNING_THRESHOLDS.red}
                    stroke="#f87171"
                    strokeDasharray="5 4"
                    label={{
                      value: "Red",
                      fill: "#f87171",
                      fontSize: 10,
                    }}
                  />
                </>
              )}

              <Line
                type="monotone"
                dataKey="value"
                name={variable.label}
                stroke="#22d3ee"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Measurement unit: {variable.unit}.
        {isDischarge
          ? " Horizontal reference lines indicate the configured discharge thresholds."
          : ""}
      </p>
    </div>
  );
}

// ---------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------

function HistoricalData() {
  const [historicalData, setHistoricalData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [startDate, setStartDate] = useState("2007-01-01");
  const [endDate, setEndDate] = useState("2007-02-28");

  const [variable, setVariable] = useState(DEFAULT_VARIABLE);
  const [warningLevel, setWarningLevel] = useState("All levels");

  const [loadedVariable, setLoadedVariable] = useState(DEFAULT_VARIABLE);
  const [loadedStartDate, setLoadedStartDate] = useState("");
  const [loadedEndDate, setLoadedEndDate] = useState("");
  const [loadedWarningLevel, setLoadedWarningLevel] = useState("All levels");

  // Table controls
  const [sortBy, setSortBy] = useState("date");
  const [sortDirection, setSortDirection] = useState("desc");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const selectedVariable = ALL_VARIABLES.find((item) => item.key === variable);

  // -------------------------------------------------------
  // LOAD HISTORICAL DATA
  // -------------------------------------------------------

  async function loadHistoricalData(filters = {}) {
    const request = {
      startDate: filters.startDate ?? startDate,
      endDate: filters.endDate ?? endDate,
      variable: filters.variable ?? variable,
      warningLevel: filters.warningLevel ?? warningLevel,
    };

    setLoading(true);
    setError("");

    try {
      const response = await getHistoricalData({
        ...request,
        limit: 500,
      });

      if (!response || !Array.isArray(response.data)) {
        throw new Error(
          "Unexpected historical data response from the backend.",
        );
      }

      if (response.variable && response.variable !== request.variable) {
        throw new Error(
          "The backend returned a different variable than requested.",
        );
      }

      setHistoricalData(response.data);
      setCurrentPage(1);

      setLoadedVariable(request.variable);
      setLoadedStartDate(request.startDate);
      setLoadedEndDate(request.endDate);
      setLoadedWarningLevel(request.warningLevel);
    } catch (err) {
      console.error("Historical data request failed:", err);
      setHistoricalData([]);
      setCurrentPage(1);

      setError(
        err instanceof Error ? err.message : "Unable to load historical data.",
      );
    } finally {
      setLoading(false);
    }
  }

  // -------------------------------------------------------
  // INITIAL DATA LOADING
  // -------------------------------------------------------

  useEffect(() => {
    loadHistoricalData({
      startDate: "2007-01-01",
      endDate: "2007-02-28",
      variable: DEFAULT_VARIABLE,
      warningLevel: "All levels",
    });

    // Initial request only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------------------------------------------------------
  // APPLY FILTERS
  // -------------------------------------------------------

  const handleApplyFilters = async (event) => {
    event.preventDefault();

    if (!startDate || !endDate) {
      setError("Please select both a start date and an end date.");
      return;
    }

    if (startDate > endDate) {
      setError("Start date cannot be later than end date.");
      return;
    }

    await loadHistoricalData({
      startDate,
      endDate,
      variable,
      warningLevel,
    });
  };

  // -------------------------------------------------------
  // DYNAMIC STATISTICS
  // -------------------------------------------------------

  const statistics = useMemo(() => {
    const values = historicalData
      .map((row) => getNumericValue(row.value))
      .filter((value) => value !== null);

    if (values.length === 0) {
      return {
        average: null,
        minimum: null,
        maximum: null,
        count: 0,
      };
    }

    const total = values.reduce((sum, value) => sum + value, 0);

    return {
      average: total / values.length,
      minimum: Math.min(...values),
      maximum: Math.max(...values),
      count: values.length,
    };
  }, [historicalData]);

  const resultsMatchCurrentSelection =
    loadedVariable === variable &&
    loadedStartDate === startDate &&
    loadedEndDate === endDate &&
    loadedWarningLevel === warningLevel;

  // -------------------------------------------------------
  // SORTING
  // -------------------------------------------------------

  const sortedData = useMemo(() => {
    const data = [...historicalData];

    data.sort((a, b) => {
      let comparison = 0;

      if (sortBy === "date") {
        comparison = String(a.date || "").localeCompare(String(b.date || ""));
      } else {
        const valueA = getNumericValue(a.value);
        const valueB = getNumericValue(b.value);

        if (valueA === null && valueB === null) comparison = 0;
        else if (valueA === null) comparison = 1;
        else if (valueB === null) comparison = -1;
        else comparison = valueA - valueB;
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return data;
  }, [historicalData, sortBy, sortDirection]);

  // -------------------------------------------------------
  // PAGINATION
  // -------------------------------------------------------

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;

    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, safeCurrentPage, pageSize]);

  const firstRecord =
    sortedData.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;

  const lastRecord = Math.min(safeCurrentPage * pageSize, sortedData.length);

  const handleSortChange = (event) => {
    setSortBy(event.target.value);
    setCurrentPage(1);
  };

  const handleDirectionChange = (event) => {
    setSortDirection(event.target.value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (event) => {
    setPageSize(Number(event.target.value));
    setCurrentPage(1);
  };

  // -------------------------------------------------------
  // CSV EXPORT
  // -------------------------------------------------------

  const handleExportCSV = () => {
    if (historicalData.length === 0) return;

    const escapeCSV = (value) => {
      const text = String(value ?? "");
      return `"${text.replace(/"/g, '""')}"`;
    };

    const headers = ["Date", variable, "Unit"];

    const rows = sortedData.map((row) => [
      row.date || "",
      row.value ?? "",
      selectedVariable?.unit || "Dataset units",
    ]);

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    const fileName = `floodwatch_${variable}_${loadedStartDate}_to_${loadedEndDate}.csv`;

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  // -------------------------------------------------------
  // RENDER
  // -------------------------------------------------------

  return (
    <div className="space-y-8">
      {/* PAGE HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold text-white">Historical Data</h1>

          <p className="mt-2 text-sm text-slate-400">
            Explore historical hydrological and environmental observations.
          </p>

          <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3">
            <p className="text-sm font-semibold text-amber-200">
              Historical observations only
            </p>

            <p className="mt-1 text-xs leading-5 text-amber-100/80">
              Observed discharge data is available through 28 February 2007.
              Other feature-matrix variables may cover a longer period. These
              records are historical and are not live measurements.
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-slate-500">Dataset</p>
          <p className="text-sm font-semibold text-white">White Volta Basin</p>
        </div>
      </div>

      {/* DATASET INFORMATION */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          ["Feature Matrix Period", "1987–2023", "Prepared dataset coverage"],
          ["Feature Records", "13,514", "Daily feature-matrix records"],
          ["Observed Discharge", "1987–2007", "Through 28 February 2007"],
        ].map(([label, value, description]) => (
          <div key={label} className={glassCard}>
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-3 text-2xl font-bold text-white">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
        ))}
      </div>

      {/* WARNING GUIDE */}

      <WarningLevelGuide />

      {/* HISTORICAL OBSERVATIONS */}

      <section className={glassCard}>
        <h2 className="text-xl font-semibold text-white">
          Historical Observations
        </h2>

        <p className="mt-1 text-sm text-slate-400">
          Select a date range, dataset variable and discharge warning category
          to explore historical observations.
        </p>

        {/* FILTER FORM */}

        <form
          onSubmit={handleApplyFilters}
          className="mt-6 grid grid-cols-1 items-end gap-4 md:grid-cols-2 xl:grid-cols-5"
        >
          <label className="block">
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Start Date
            </span>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              className={inputClass}
              required
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-medium text-slate-300">
              End Date
            </span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              className={inputClass}
              required
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Variable
            </span>
            <select
              value={variable}
              onChange={(event) => setVariable(event.target.value)}
              className={inputClass}
            >
              {VARIABLE_GROUPS.map((group) => (
                <optgroup
                  key={group.label}
                  label={group.label}
                  className="bg-slate-900"
                >
                  {group.variables.map((item) => (
                    <option
                      key={item.key}
                      value={item.key}
                      className="bg-slate-900"
                    >
                      {item.label}&nbsp;({item.unit})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-medium text-slate-300">
              Discharge Warning Level
            </span>
            <select
              value={warningLevel}
              onChange={(event) => setWarningLevel(event.target.value)}
              className={inputClass}
            >
              {WARNING_LEVELS.map((level) => (
                <option key={level} value={level} className="bg-slate-900">
                  {level}
                </option>
              ))}
            </select>

            {/* <span className="mt-1 block text-xs text-slate-500">
              Always calculated from observed discharge.
            </span> */}
          </label>

          <button
            type="submit"
            disabled={loading}
            className="h-[46px] w-full rounded-lg bg-cyan-400/15 px-4 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Loading..." : "Apply Filters"}
          </button>
        </form>

        {/* CURRENT SELECTION */}

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Selected variable:</span>
          <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 font-medium text-cyan-300">
            {selectedVariable?.label || variable}
          </span>
          <span>Dataset column:</span>
          <code className="rounded bg-white/5 px-2 py-1 text-slate-300">
            {variable}
          </code>
        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {/* STATISTICS */}

        <div className="mt-7">
          <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-white">
                Selected Variable Statistics
              </h3>
              <p className="text-xs text-slate-500">
                Calculated from the returned observations for the applied
                filters.
              </p>
            </div>

            <span className="text-xs text-slate-400">
              Unit: {selectedVariable?.unit}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatisticCard
              label="Average"
              value={loading ? "Loading..." : formatValue(statistics.average)}
              description="Mean of returned observations"
            />

            <StatisticCard
              label="Maximum"
              value={loading ? "Loading..." : formatValue(statistics.maximum)}
              description="Highest returned value"
            />

            <StatisticCard
              label="Minimum"
              value={loading ? "Loading..." : formatValue(statistics.minimum)}
              description="Lowest returned value"
            />

            <StatisticCard
              label="Valid Observations"
              value={loading ? "Loading..." : formatInteger(statistics.count)}
              description="Returned non-missing values"
            />
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Statistics are calculated from the records returned by the API,
            which is currently limited to 500 observations per request.
          </p>
        </div>

        {/* HISTORICAL CHART */}

        <div className="mt-7 rounded-lg border border-white/10 bg-white/[0.025] p-4 sm:p-5">
          <div className="mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              DATA VISUALIZATION
            </span>
            <h3 className="mt-1 text-lg font-semibold text-white">
              Historical Trend Analysis
            </h3>
          </div>

          {loading ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              Loading chart data...
            </div>
          ) : !resultsMatchCurrentSelection ? (
            <div className="flex h-72 items-center justify-center text-center text-sm text-slate-400">
              Apply your selected filters to update the chart.
            </div>
          ) : (
            <HistoricalChart
              data={historicalData}
              variable={selectedVariable || ALL_VARIABLES[0]}
            />
          )}
        </div>

        {/* DATA TABLE */}

        <div className="mt-7">
          <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h3 className="text-base font-semibold text-white">
                Historical Observation Records
              </h3>
              <p className="text-xs text-slate-500">
                {selectedVariable?.description}
              </p>
            </div>

            <span className="text-xs text-slate-400">
              {loadedStartDate && loadedEndDate
                ? `${formatDate(loadedStartDate)} – ${formatDate(loadedEndDate)}`
                : "No period loaded"}
            </span>
          </div>

          {!resultsMatchCurrentSelection && !loading && (
            <p className="mb-3 rounded-lg border border-amber-400/20 bg-amber-400/10 p-3 text-xs text-amber-200">
              Your filters have changed. Select Apply Filters to load
              observations for the new selection.
            </p>
          )}

          {/* TABLE TOOLBAR */}

          <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-white/10 bg-white/[0.035] p-4 sm:grid-cols-2 xl:grid-cols-4">
            <label>
              <span className="mb-2 block text-xs font-medium text-slate-300">
                Sort records by
              </span>
              <select
                value={sortBy}
                onChange={handleSortChange}
                className={inputClass}
                disabled={loading || historicalData.length === 0}
              >
                <option value="date" className="bg-slate-900">
                  Date
                </option>
                <option value="value" className="bg-slate-900">
                  Value
                </option>
              </select>
            </label>

            <label>
              <span className="mb-2 block text-xs font-medium text-slate-300">
                Sort direction
              </span>
              <select
                value={sortDirection}
                onChange={handleDirectionChange}
                className={inputClass}
                disabled={loading || historicalData.length === 0}
              >
                <option value="asc" className="bg-slate-900">
                  {sortBy === "date" ? "Oldest first" : "Lowest first"}
                </option>
                <option value="desc" className="bg-slate-900">
                  {sortBy === "date" ? "Newest first" : "Highest first"}
                </option>
              </select>
            </label>

            <label>
              <span className="mb-2 block text-xs font-medium text-slate-300">
                Records per page
              </span>
              <select
                value={pageSize}
                onChange={handlePageSizeChange}
                className={inputClass}
                disabled={loading || historicalData.length === 0}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size} className="bg-slate-900">
                    {size} records
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={
                  loading ||
                  !resultsMatchCurrentSelection ||
                  historicalData.length === 0
                }
                className="w-full rounded-lg border border-cyan-400/25 bg-cyan-400/10 px-4 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Export CSV
              </button>
            </div>
          </div>

          {/* TABLE */}

          <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[550px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.025]">
                    <th className="px-4 py-3 text-left text-slate-400">Date</th>
                    <th className="px-4 py-3 text-left text-slate-400">
                      {selectedVariable?.label || "Selected Variable"}
                      {variable === "discharge_grdc"
                        ? " (m³/s)"
                        : ` (${selectedVariable?.unit || "Dataset units"})`}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading && (
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-12 text-center text-slate-400"
                      >
                        Loading historical observations...
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    resultsMatchCurrentSelection &&
                    paginatedData.map((row, index) => (
                      <tr
                        key={`${row.date || "row"}-${index}`}
                        className="border-b border-white/[0.06] transition hover:bg-white/[0.04]"
                      >
                        <td className="px-4 py-3 text-slate-300">
                          {formatDate(row.date)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-200">
                          {formatValue(row.value)}
                        </td>
                      </tr>
                    ))}

                  {!loading &&
                    resultsMatchCurrentSelection &&
                    historicalData.length === 0 &&
                    !error && (
                      <tr>
                        <td
                          colSpan={2}
                          className="px-4 py-12 text-center text-slate-400"
                        >
                          No historical observations match the selected filters.
                        </td>
                      </tr>
                    )}

                  {!loading && historicalData.length === 0 && error && (
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-12 text-center text-red-300"
                      >
                        Historical observations could not be loaded.
                      </td>
                    </tr>
                  )}

                  {!loading && !resultsMatchCurrentSelection && (
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-12 text-center text-slate-400"
                      >
                        Apply your selected filters to display records.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* PAGINATION */}

          <div className="mt-4 flex flex-col justify-between gap-4 rounded-lg border border-white/10 bg-white/[0.045] px-4 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-slate-300">
                Showing{" "}
                <strong className="text-white">
                  {loading || !resultsMatchCurrentSelection
                    ? "—"
                    : `${firstRecord}–${lastRecord}`}
                </strong>{" "}
                of{" "}
                <strong className="text-white">
                  {loading || !resultsMatchCurrentSelection
                    ? "—"
                    : sortedData.length}
                </strong>{" "}
                returned records
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Maximum 500 records are retrieved per request.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={
                  loading ||
                  !resultsMatchCurrentSelection ||
                  safeCurrentPage <= 1
                }
                className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="min-w-[90px] text-center text-sm text-slate-300">
                Page {safeCurrentPage} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((page) => Math.min(totalPages, page + 1))
                }
                disabled={
                  loading ||
                  !resultsMatchCurrentSelection ||
                  safeCurrentPage >= totalPages
                }
                className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            CSV export includes all records returned for the applied filters, in
            the selected sorting order.
          </p>
        </div>
      </section>
    </div>
  );
}

export default HistoricalData;
