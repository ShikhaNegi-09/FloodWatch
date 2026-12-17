const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

// ---------------------------------------------------------
// COMMON API RESPONSE HANDLER
// ---------------------------------------------------------

async function handleResponse(response, defaultMessage) {
  if (!response.ok) {
    let message = defaultMessage;

    try {
      const data = await response.json();

      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (data.detail) {
        message = JSON.stringify(data.detail);
      }
    } catch {
      // Use the default message if the response is not JSON.
    }

    throw new Error(`${message} (HTTP ${response.status})`);
  }

  return response.json();
}

// ---------------------------------------------------------
// HISTORICAL DATA
// ---------------------------------------------------------

export async function getHistoricalData(params = {}) {
  const searchParams = new URLSearchParams();

  if (params.startDate) {
    searchParams.set("start_date", params.startDate);
  }

  if (params.endDate) {
    searchParams.set("end_date", params.endDate);
  }

  if (params.variable) {
    searchParams.set("variable", params.variable);
  }

  if (params.warningLevel && params.warningLevel !== "All levels") {
    searchParams.set("warning_level", params.warningLevel);
  }

  if (params.limit !== undefined && params.limit !== null) {
    searchParams.set("limit", String(params.limit));
  }

  const query = searchParams.toString();

  const response = await fetch(
    `${API_BASE_URL}/api/historical-data/${query ? `?${query}` : ""}`,
  );

  return handleResponse(response, "Unable to fetch historical data.");
}

// ---------------------------------------------------------
// AVAILABLE FORECAST DATES
// ---------------------------------------------------------

export async function getAvailableForecastDates() {
  const response = await fetch(`${API_BASE_URL}/api/forecast/available-dates`);

  const data = await handleResponse(
    response,
    "Unable to fetch available forecast dates.",
  );

  if (!Array.isArray(data.dates)) {
    throw new Error("Unexpected available forecast dates response.");
  }

  return data.dates;
}

// ---------------------------------------------------------
// FLOOD FORECAST
// ---------------------------------------------------------

export async function getForecast(date, horizon) {
  if (!date) {
    throw new Error("A forecast origin date is required.");
  }

  const searchParams = new URLSearchParams({
    as_of_date: date,
  });

  const response = await fetch(
    `${API_BASE_URL}/api/forecast/?${searchParams.toString()}`,
  );

  const data = await handleResponse(response, "Unable to generate forecast.");

  if (!Array.isArray(data.forecasts)) {
    throw new Error("Unexpected forecast response format.");
  }

  const validHorizons = [1, 3, 5];

  const invalidItems = data.forecasts.some(
    (item) =>
      !validHorizons.includes(Number(item.horizon_days)) ||
      !Number.isFinite(Number(item.predicted_discharge)),
  );

  if (invalidItems) {
    throw new Error("Forecast response contains invalid predictions.");
  }

  // Return only the requested horizon when specified.
  if (horizon !== undefined && horizon !== null && horizon !== "") {
    return {
      ...data,
      forecasts: data.forecasts.filter(
        (item) => Number(item.horizon_days) === Number(horizon),
      ),
    };
  }

  // Otherwise return all three forecast horizons.
  return data;
}

// ---------------------------------------------------------
// FLOOD EVENTS
// ---------------------------------------------------------

export async function getFloodEvents() {
  const response = await fetch(`${API_BASE_URL}/api/flood-events/`);

  return handleResponse(response, "Unable to fetch flood events.");
}

// ---------------------------------------------------------
// FLOOD ANALYSIS
// ---------------------------------------------------------

export async function getFloodEventAnalysis(episodeId) {
  if (
    episodeId === undefined ||
    episodeId === null ||
    !Number.isInteger(Number(episodeId))
  ) {
    throw new Error("A valid flood event ID is required.");
  }

  const response = await fetch(
    `${API_BASE_URL}/api/flood-events/${encodeURIComponent(
      episodeId,
    )}/analysis`,
  );

  const data = await handleResponse(
    response,
    "Unable to fetch flood event analysis.",
  );

  if (
    !data ||
    Number(data.episode_id) !== Number(episodeId) ||
    !Array.isArray(data.metrics) ||
    !Array.isArray(data.predictions) ||
    !Array.isArray(data.feature_importance)
  ) {
    throw new Error(
      "The server returned an invalid flood event analysis response.",
    );
  }

  return data;
}

// ---------------------------------------------------------
// EVENT DIFFICULTY
// ---------------------------------------------------------

export async function getDifficulty(horizon) {
  if (![1, 3, 5].includes(Number(horizon))) {
    throw new Error("Invalid forecast horizon. Use 1, 3, or 5 days.");
  }

  const response = await fetch(
    `${API_BASE_URL}/api/difficulty/${encodeURIComponent(horizon)}`,
  );

  return handleResponse(response, "Unable to fetch event difficulty data.");
}

// EVENT DIFFICULTY DETAIL AND RESEARCH DATA

export async function getDifficultyEventDetails(horizon, episodeId) {
  if (![1, 3, 5].includes(Number(horizon))) {
    throw new Error("Invalid forecast horizon. Use 1, 3, or 5 days.");
  }

  const response = await fetch(
    `${API_BASE_URL}/api/difficulty/${encodeURIComponent(horizon)}/events/${encodeURIComponent(episodeId)}`,
  );

  return handleResponse(response, "Unable to fetch event hydrograph data.");
}

export async function getDifficultyCorrelations() {
  const response = await fetch(
    `${API_BASE_URL}/api/difficulty/research/correlations`,
  );

  return handleResponse(response, "Unable to fetch difficulty correlations.");
}

// ---------------------------------------------------------
// EXPLAINABILITY
// ---------------------------------------------------------

export async function getExplainability(horizon, difficulty) {
  if (![1, 3, 5].includes(Number(horizon))) {
    throw new Error("Invalid forecast horizon. Use 1, 3, or 5 days.");
  }

  const searchParams = new URLSearchParams({
    difficulty: String(difficulty),
  });

  const response = await fetch(
    `${API_BASE_URL}/api/explainability/${encodeURIComponent(horizon)}?${searchParams.toString()}`,
  );

  return handleResponse(response, "Unable to fetch explainability data.");
}

// ---------------------------------------------------------
// BACKEND HEALTH CHECK
// ---------------------------------------------------------

export async function getHealth() {
  const response = await fetch(`${API_BASE_URL}/api/health`);

  return handleResponse(response, "Backend health check failed.");
}

// ---------------------------------------------------------
// MODEL PERFORMANCE
// ---------------------------------------------------------

export async function getModelPerformance(startDate, endDate) {
  if (!startDate || !endDate) {
    throw new Error("Please select both a start date and an end date.");
  }

  if (startDate > endDate) {
    throw new Error("Start date cannot be later than end date.");
  }

  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  });

  const response = await fetch(
    `${API_BASE_URL}/api/performance/?${params.toString()}`,
  );

  return handleResponse(response, "Unable to evaluate model performance.");
}



// ---------------------------------------------------------
// V4 DIFFICULTY CLASSIFIER
// ---------------------------------------------------------

export async function getDifficultyClassifier() {
  const response = await fetch(
    `${API_BASE_URL}/api/difficulty/research/classifier`,
  );

  return handleResponse(
    response,
    "Unable to fetch difficulty classifier results.",
  );
}
