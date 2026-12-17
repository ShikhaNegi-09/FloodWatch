
import { useEffect, useState } from "react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { getHistoricalData } from "../services/api"

function DischargeChart() {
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
          variable: "discharge_grdc",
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
            discharge: Number(row.value),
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
        console.error("Discharge chart loading error:", err)

        if (!cancelled) {
          setError(
            err.message || "Unable to load historical discharge data."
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

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-400">
        Loading historical discharge data...
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-80 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm font-semibold text-rose-300">
          Unable to load discharge data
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
        No observed discharge data available for this period.
      </div>
    )
  }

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

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-400">
          Observed discharge · Nawuni gauge
        </p>

        <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
          Historical data
        </span>
      </div>

      <div style={{ width: "100%", height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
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
                value: "Discharge (m³/s)",
                angle: -90,
                position: "insideLeft",
                fill: "#94a3b8",
                fontSize: 11,
              }}
            />

            <Tooltip
              labelFormatter={(label) => `Date: ${label}`}
              formatter={(value) => [
                `${Number(value).toFixed(2)} m³/s`,
                "Discharge",
              ]}
              contentStyle={{
                background: "rgba(15, 23, 42, 0.95)",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: 10,
                color: "#fff",
              }}
            />

            <Line
              type="monotone"
              dataKey="discharge"
              name="Discharge"
              stroke="#38bdf8"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-2 text-center text-xs text-slate-500">
        Observation period: 1 January 2007 – 28 February 2007
      </p>
    </div>
  )
}

export default DischargeChart
