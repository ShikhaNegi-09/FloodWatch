
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom"

import MainLayout from "./layouts/MainLayout"

import Dashboard from "./pages/Dashboard"
import HistoricalData from "./pages/HistoricalData"
import Forecast from "./pages/Forecast"
import FloodEvents from "./pages/FloodEvents"
import EventDifficulty from "./pages/EventDifficulty"
import Explainability from "./pages/Explainability"
import Performance from "./pages/Performance"
import DifficultyClassification from "./pages/DifficultyClassification"

function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-4xl font-bold text-white">404</h1>

      <h2 className="mt-2 text-xl font-semibold text-slate-200">
        Page Not Found
      </h2>

      <p className="mt-3 text-sm text-slate-400">
        The page you are looking for does not exist.
      </p>

      <Link
        to="/"
        className="mt-6 rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-cyan-600"
      >
        Return to Dashboard
      </Link>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />

          {/* Five research experiments */}
          <Route
            path="/experiments/forecasting"
            element={<Forecast />}
          />
          <Route
            path="/experiments/lofo"
            element={<FloodEvents />}
          />
          <Route
            path="/experiments/event-difficulty"
            element={<EventDifficulty />}
          />
          <Route
            path="/experiments/difficulty-classification"
            element={<DifficultyClassification />}
          />
          <Route
            path="/experiments/explainability"
            element={<Explainability />}
          />

          {/* Supporting project and data pages */}
          <Route path="/historical-data" element={<HistoricalData />} />
          <Route path="/flood-events" element={<FloodEvents />} />
          <Route path="/performance" element={<Performance />} />

          {/* Keep existing URLs working */}
          <Route path="/forecast" element={<Navigate to="/experiments/forecasting" replace />} />
          <Route path="/event-difficulty" element={<Navigate to="/experiments/event-difficulty" replace />} />
          <Route path="/explainability" element={<Navigate to="/experiments/explainability" replace />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
