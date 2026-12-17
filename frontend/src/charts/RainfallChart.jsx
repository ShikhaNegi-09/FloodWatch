import { useEffect, useState } from "react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { getHistoricalData } from "../services/api"

function RainfallChart() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      setLoading(true)
      setError("")

      try {
        const response = await getHistoricalData({
          variable: "rainfall_mm",
          startDate: "2007-01-01",
          endDate: "2007-02-28",
          limit: 500,
        })

        const rows = Array.isArray(response?.data)
          ? response.data
          : []

        const chartData = rows
          .filter(
            (row) =>
              row.date &&
              row.value !== null &&
              row.value !== undefined &&
              Number.isFinite(Number(row.value))
          )
          .map((row) => ({
            date: row.date,
            rainfall: Number(row.value),
          }))
          .sort(
            (a, b) =>
              new Date(a.date).getTime() -
              new Date(b.date).getTime()
          )

        if (!cancelled) {
          setData(chartData)
        }
      } catch (err) {
        console.error("Rainfall chart loading error:", err)

        if (!cancelled) {
          setError(
            err.message || "Unable to load historical rainfall data."
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [])

  const formatDate = (date) => {
    const parsed = new Date(`${date}T00:00:00`)

    if (Number.isNaN(parsed.getTime())) {
      return date
    }

    return parsed.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
    })
  }

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-400">
        Loading historical rainfall data...
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm font-semibold text-rose-300">
          Unable to load rainfall data
        </p>

        <p className="max-w-md text-xs text-slate-500">
          {error}
        </p>
      </div>
    )
  }

  if (data.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-400">
        No historical rainfall data available for this period.
      </div>
    )
  }

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-400">
          Daily rainfall · Nawuni gauge area
        </p>

        <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
          Historical data
        </span>
      </div>

      <div style={{ width: "100%", height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{
              top: 10,
              right: 15,
              left: 10,
              bottom: 5,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148, 163, 184, 0.15)"
            />

            <XAxis
              dataKey="date"
              stroke="#94a3b8"
              tickFormatter={formatDate}
              minTickGap={25}
              tick={{ fontSize: 11 }}
            />

            <YAxis
              stroke="#94a3b8"
              tick={{ fontSize: 11 }}
              width={65}
              label={{
                value: "Rainfall value (dataset units)",
                angle: -90,
                position: "insideLeft",
                fill: "#94a3b8",
                fontSize: 11,
              }}
            />

            <Tooltip
              labelFormatter={(label) => `Date: ${label}`}
              formatter={(value) => [
                Number(value).toFixed(4),
                "Rainfall value",
              ]}
              contentStyle={{
                background: "rgba(15, 23, 42, 0.95)",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: 10,
                color: "#fff",
              }}
            />

            <Bar
              dataKey="rainfall"
              name="Rainfall"
              fill="#38bdf8"
              radius={[5, 5, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-2 text-center text-xs text-slate-500">
        Observation period: 1 January 2007 – 28 February 2007
      </p>
    </div>
  )
}

export default RainfallChart
