
import { useEffect, useState } from "react";
import { getModelPerformance } from "../services/api";

const DEFAULT_START_DATE = "2006-01-01";
const DEFAULT_END_DATE = "2007-02-28";

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const n = Number(value);

  return Number.isFinite(n)
    ? n.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "—";
};

const formatInteger = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString() : "—";
};

function getMetricValue(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0
    ? number
    : null;
}

function getImprovement(model, baseline) {
  const m = getMetricValue(model);
  const b = getMetricValue(baseline);

  if (m === null || b === null || b === 0) {
    return null;
  }

  return ((b - m) / b) * 100;
}

function getWinner(item) {
  const mae = getImprovement(item.model_mae, item.baseline_mae);
  const rmse = getImprovement(item.model_rmse, item.baseline_rmse);

  if (mae === null || rmse === null) {
    return {
      label: "Insufficient metrics",
      className: "winner-neutral",
    };
  }

  if (mae > 0 && rmse > 0) {
    return {
      label: "Random Forest performs better",
      className: "winner-rf",
    };
  }

  if (mae < 0 && rmse < 0) {
    return {
      label: "Baseline performs better",
      className: "winner-baseline",
    };
  }

  if (mae === 0 && rmse === 0) {
    return {
      label: "Equal performance",
      className: "winner-neutral",
    };
  }

  return {
    label: "Mixed performance",
    className: "winner-mixed",
  };
}

/*
  Calculates a comparative score for each horizon.

  The score is the average of the percentage improvements
  in MAE and RMSE relative to the persistence baseline.

  Positive score: Random Forest has lower average error.
  Negative score: Baseline has lower average error.

  This is a summary measure only. MAE and RMSE remain
  the primary evaluation metrics.
*/
function getHorizonScore(item) {
  const mae = getImprovement(item.model_mae, item.baseline_mae);
  const rmse = getImprovement(item.model_rmse, item.baseline_rmse);

  if (mae === null || rmse === null) {
    return null;
  }

  return (mae + rmse) / 2;
}

function getEvaluationInsights(results) {
  const scoredResults = results
    .map((item) => ({
      ...item,
      score: getHorizonScore(item),
    }))
    .filter((item) => item.score !== null);

  const bestHorizon = scoredResults.length
    ? scoredResults.reduce((best, item) =>
        item.score > best.score ? item : best
      )
    : null;

  const rfWins = results.filter(
    (item) => getWinner(item).className === "winner-rf"
  ).length;

  const baselineWins = results.filter(
    (item) => getWinner(item).className === "winner-baseline"
  ).length;

  const mixedResults = results.filter(
    (item) =>
      getWinner(item).className === "winner-mixed" ||
      getWinner(item).className === "winner-neutral"
  ).length;

  const insufficientResults = results.length - scoredResults.length;

  let interpretation;

  if (scoredResults.length === 0) {
    interpretation =
      "There are not enough valid MAE and RMSE values to generate an overall comparison. Review the detailed results and select a period with usable observations.";
  } else if (rfWins > baselineWins) {
    interpretation =
      "Random Forest performs better across more forecast horizons when both MAE and RMSE are considered together. However, performance should still be assessed separately at each horizon.";
  } else if (baselineWins > rfWins) {
    interpretation =
      "The persistence baseline performs better across more forecast horizons when both MAE and RMSE are considered together. This indicates that the Random Forest model does not consistently outperform the simpler reference method.";
  } else {
    interpretation =
      "The comparison is mixed or balanced across forecast horizons. Neither method consistently dominates, so MAE and RMSE should be examined separately for each horizon.";
  }

  return {
    bestHorizon,
    rfWins,
    baselineWins,
    mixedResults,
    insufficientResults,
    interpretation,
  };
}

function SummaryCard({ label, value, detail }) {
  return (
    <article className="summary-card">
      <span className="summary-label">{label}</span>
      <strong>{value}</strong>
      <span className="summary-detail">{detail}</span>
    </article>
  );
}

/* =========================================
   Absolute error comparison charts
========================================= */

function MetricChart({ title, metric, results }) {
  const modelKey = metric === "rmse" ? "model_rmse" : "model_mae";
  const baselineKey =
    metric === "rmse" ? "baseline_rmse" : "baseline_mae";

  const values = results
    .flatMap((item) => [
      getMetricValue(item[modelKey]),
      getMetricValue(item[baselineKey]),
    ])
    .filter((value) => value !== null);

  const maxValue = Math.max(1, ...values);

  return (
    <section className="performance-panel">
      <div className="metric-panel-heading">
        <div>
          <h2>{title}</h2>
          <p className="performance-muted">
            Lower values indicate smaller prediction errors.
          </p>
        </div>

        <span className="metric-unit">Discharge units</span>
      </div>

      <div className="performance-legend">
        <span>
          <span className="legend-dot rf-dot" />
          Random Forest
        </span>

        <span>
          <span className="legend-dot baseline-dot" />
          Baseline
        </span>
      </div>

      <div className="chart-rows">
        {results.map((item) => {
          const model = getMetricValue(item[modelKey]);
          const baseline = getMetricValue(item[baselineKey]);

          return (
            <div className="chart-group" key={item.horizon_days}>
              <h3>{item.horizon_days}-day forecast</h3>

              {[
                {
                  label: "Random Forest",
                  value: model,
                  className: "rf-bar",
                },
                {
                  label: "Baseline",
                  value: baseline,
                  className: "baseline-bar",
                },
              ].map((bar) => {
                const valid = bar.value !== null;

                return (
                  <div className="bar-row" key={bar.label}>
                    <span className="bar-label">{bar.label}</span>

                    <div className="bar-track">
                      {valid && (
                        <div
                          className={`bar-fill ${bar.className}`}
                          style={{
                            width: `${(bar.value / maxValue) * 100}%`,
                          }}
                        />
                      )}
                    </div>

                    <span className="bar-value">
                      {valid ? formatNumber(bar.value) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      <p className="performance-muted chart-footnote">
        Values are reported in the dataset's discharge units.
      </p>
    </section>
  );
}

/* =========================================
   Horizon-wise findings
========================================= */

function MetricFinding({ item }) {
  const winner = getWinner(item);

  return (
    <article className="finding-card">
      <span className="finding-horizon">
        {item.horizon_days}-DAY FORECAST
      </span>

      <h3>Performance comparison</h3>

      <div className="winner-indicator">
        <span className={`winner-badge ${winner.className}`}>
          {winner.label}
        </span>
      </div>

      <div className="finding-metric">
        <strong>MAE</strong>

        <div className="finding-values">
          <span>
            Random Forest: {formatNumber(item.model_mae)}
          </span>

          <span>
            Baseline: {formatNumber(item.baseline_mae)}
          </span>
        </div>
      </div>

      <div className="finding-metric">
        <strong>RMSE</strong>

        <div className="finding-values">
          <span>
            Random Forest: {formatNumber(item.model_rmse)}
          </span>

          <span>
            Baseline: {formatNumber(item.baseline_rmse)}
          </span>
        </div>
      </div>

      <div className="finding-observations">
        <span>
          Training:{" "}
          <strong>{formatInteger(item.training_rows)}</strong>
        </span>

        <span>
          Testing:{" "}
          <strong>{formatInteger(item.test_rows)}</strong>
        </span>
      </div>
    </article>
  );
}

/* =========================================
   Automatic evaluation interpretation
========================================= */

function EvaluationInterpretation({ results }) {
  const insights = getEvaluationInsights(results);

  const bestHorizon = insights.bestHorizon;
  const bestScore = bestHorizon?.score;

  return (
    <section className="performance-section">
      <div className="section-heading">
        <span className="performance-eyebrow">
          AUTOMATIC ANALYSIS
        </span>

        <h2>Evaluation interpretation</h2>

        <p>
          Automatically generated observations based on the selected
          evaluation period and available model metrics.
        </p>
      </div>

      <div className="performance-summary">
        <SummaryCard
          label="Best comparative horizon"
          value={
            bestHorizon
              ? `${bestHorizon.horizon_days}-day`
              : "Unavailable"
          }
          detail={
            bestHorizon
              ? `Average relative improvement: ${formatNumber(bestScore)}%`
              : "Insufficient valid metrics"
          }
        />

        <SummaryCard
          label="Random Forest wins"
          value={insights.rfWins}
          detail="Both MAE and RMSE are lower"
        />

        <SummaryCard
          label="Baseline wins"
          value={insights.baselineWins}
          detail="Both MAE and RMSE are lower"
        />
      </div>

      <div className="finding-card">
        <h3>Overall interpretation</h3>

        <p>{insights.interpretation}</p>

        {bestHorizon && (
          <p>
            The {bestHorizon.horizon_days}-day horizon has the highest
            average relative improvement score among the horizons with
            valid MAE and RMSE comparisons. Its score is{" "}
            {formatNumber(bestScore)}%.
            {bestScore > 0
              ? " This favours Random Forest at that horizon."
              : bestScore < 0
                ? " This favours the persistence baseline at that horizon."
                : " Both methods have equal average relative error at that horizon."}
          </p>
        )}

        {insights.insufficientResults > 0 && (
          <p>
            {insights.insufficientResults} horizon(s) were excluded from
            the comparative score because one or more required metrics
            were unavailable or could not be compared.
          </p>
        )}

        <p className="performance-muted">
          The comparative score is a descriptive summary, not a separate
          model evaluation metric. Refer to the MAE and RMSE values for
          the actual error measurements.
        </p>
      </div>
    </section>
  );
}

/* =========================================
   Main page
========================================= */

export default function Performance() {
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState("");

  const [startDate, setStartDate] = useState(DEFAULT_START_DATE);
  const [endDate, setEndDate] = useState(DEFAULT_END_DATE);

  useEffect(() => {
    let cancelled = false;

    async function loadPerformance() {
      try {
        const data = await getModelPerformance(
          DEFAULT_START_DATE,
          DEFAULT_END_DATE
        );

        if (!data || !Array.isArray(data.results)) {
          throw new Error(
            "Invalid evaluation response from the backend."
          );
        }

        if (!cancelled) {
          setPerformance(data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Unable to load model performance."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPerformance();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleEvaluate() {
    if (!startDate || !endDate) {
      setError("Please select both evaluation dates.");
      return;
    }

    if (startDate < "2006-01-01") {
      setError("Start date must be on or after 2006-01-01.");
      return;
    }

    if (endDate > "2007-02-28") {
      setError(
        "End date cannot exceed the observed discharge period."
      );
      return;
    }

    if (startDate > endDate) {
      setError("Start date must be before or equal to end date.");
      return;
    }

    setEvaluating(true);
    setError("");

    try {
      const data = await getModelPerformance(startDate, endDate);

      if (!data || !Array.isArray(data.results)) {
        throw new Error(
          "Invalid evaluation response from the backend."
        );
      }

      setPerformance(data);
    } catch (err) {
      setError(
        err.message || "Unable to evaluate model performance."
      );
    } finally {
      setEvaluating(false);
    }
  }

  if (loading) {
    return (
      <main className="page-container performance-page">
        <div className="performance-message" role="status">
          <h2>Loading model evaluation</h2>
          <p>Loading historical forecasting results...</p>
        </div>
      </main>
    );
  }

  const results = Array.isArray(performance?.results)
    ? performance.results
    : [];

  const horizons = results.map((item) => item.horizon_days);

  const maxTrainingRows = results.length
    ? Math.max(
        ...results.map(
          (item) => Number(item.training_rows) || 0
        )
      )
    : 0;

  const maxTestRows = results.length
    ? Math.max(
        ...results.map(
          (item) => Number(item.test_rows) || 0
        )
      )
    : 0;

  const insights = getEvaluationInsights(results);

  return (
    <main className="page-container performance-page">
      <header className="performance-header">
        <div className="performance-title-group">
          <span className="performance-eyebrow">
            FLOODWATCH / MODEL EVALUATION
          </span>

          <h1>Model Performance</h1>

          <p>
            Evaluate historical Random Forest discharge forecasts
            against a persistence baseline at multiple forecast horizons.
          </p>
        </div>

        <div className="performance-header-meta">
          <span className="header-status-dot" />
          Historical evaluation
        </div>
      </header>

      {/* Evaluation settings */}

      <section className="evaluation-period">
        <div className="evaluation-panel-heading">
          <div>
            <span className="performance-eyebrow">
              EVALUATION SETTINGS
            </span>

            <h2>Configure evaluation period</h2>

            <p className="performance-muted">
              Select the historical period used to evaluate the models.
            </p>
          </div>

          <span className="evaluation-badge">
            Training cutoff:{" "}
            {performance?.training_cutoff || "2005-12-31"}
          </span>
        </div>

        <div className="date-filter-controls">
          <label>
            <span>Start date</span>

            <input
              type="date"
              value={startDate}
              min="2006-01-01"
              max={endDate}
              onChange={(event) =>
                setStartDate(event.target.value)
              }
            />
          </label>

          <label>
            <span>End date</span>

            <input
              type="date"
              value={endDate}
              min={startDate || "2006-01-01"}
              max="2007-02-28"
              onChange={(event) =>
                setEndDate(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            className="evaluate-button"
            onClick={handleEvaluate}
            disabled={
              evaluating || !startDate || !endDate
            }
          >
            {evaluating ? "Evaluating..." : "Evaluate Models"}
          </button>
        </div>

        <div className="evaluation-panel-footer">
          <span>
            <strong>Selected period:</strong>{" "}
            {startDate} to {endDate}
          </span>

          <span>
            Observed discharge available through 28 February 2007.
          </span>
        </div>

        {error && (
          <div className="performance-error" role="alert">
            {error}
          </div>
        )}
      </section>

      {evaluating && (
        <div className="evaluation-progress" role="status">
          <span className="evaluation-spinner" />
          Recalculating metrics for the selected evaluation period...
        </div>
      )}

      {!evaluating && results.length === 0 && (
        <div className="performance-message" role="status">
          <h2>No evaluation results available</h2>

          <p>
            No usable observations were found for this period.
            Try selecting a different historical date range.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <>
          {/* Evaluation overview */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                AT A GLANCE
              </span>

              <h2>Evaluation overview</h2>

              <p>
                Summary of observations and model comparisons.
              </p>
            </div>

            <div className="performance-summary">
              <SummaryCard
                label="Forecast horizons"
                value={horizons.length}
                detail={`${horizons.join(", ")} day predictions`}
              />

              <SummaryCard
                label="Training observations"
                value={formatInteger(maxTrainingRows)}
                detail="Largest horizon-specific training set"
              />

              <SummaryCard
                label="Test observations"
                value={formatInteger(maxTestRows)}
                detail="Largest horizon-specific test set"
              />
            </div>
          </section>

          {/* Model comparison summary */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                OVERALL COMPARISON
              </span>

              <h2>Model comparison summary</h2>

              <p>
                Counts horizons where one method performs better
                on both MAE and RMSE.
              </p>
            </div>

            <div className="performance-summary">
              <SummaryCard
                label="Random Forest wins"
                value={insights.rfWins}
                detail="Both metrics improve"
              />

              <SummaryCard
                label="Baseline wins"
                value={insights.baselineWins}
                detail="Both metrics favour baseline"
              />

              <SummaryCard
                label="Mixed or tied results"
                value={insights.mixedResults}
                detail="Different or equal metric outcomes"
              />
            </div>
          </section>

          {/* Automatic evaluation interpretation */}

          <EvaluationInterpretation results={results} />

          {/* Absolute accuracy charts */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                MODEL COMPARISON
              </span>

              <h2>Forecast accuracy</h2>

              <p>
                Compare absolute Random Forest and baseline prediction errors.
              </p>
            </div>

            <div className="performance-chart-grid">
              <MetricChart
                title="Mean Absolute Error (MAE)"
                metric="mae"
                results={results}
              />

              <MetricChart
                title="Root Mean Squared Error (RMSE)"
                metric="rmse"
                results={results}
              />
            </div>
          </section>

          {/* Key findings */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                KEY FINDINGS
              </span>

              <h2>Horizon-wise interpretation</h2>

              <p>
                Comparison of Random Forest and baseline performance
                at each forecast horizon.
              </p>
            </div>

            <div className="finding-grid">
              {results.map((item) => (
                <MetricFinding
                  key={item.horizon_days}
                  item={item}
                />
              ))}
            </div>
          </section>

          {/* Detailed results */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                NUMERICAL RESULTS
              </span>

              <h2>Detailed evaluation results</h2>

              <p>
                Exact observation counts and model error values.
              </p>
            </div>

            <div className="performance-table-wrap">
              <table className="performance-table">
                <thead>
                  <tr>
                    <th>Horizon</th>
                    <th>Training rows</th>
                    <th>Test rows</th>
                    <th>RF MAE</th>
                    <th>Baseline MAE</th>
                    <th>RF RMSE</th>
                    <th>Baseline RMSE</th>
                  </tr>
                </thead>

                <tbody>
                  {results.map((item) => (
                    <tr key={item.horizon_days}>
                      <td>{item.horizon_days}-day</td>

                      <td>
                        {formatInteger(item.training_rows)}
                      </td>

                      <td>
                        {formatInteger(item.test_rows)}
                      </td>

                      <td>{formatNumber(item.model_mae)}</td>

                      <td>{formatNumber(item.baseline_mae)}</td>

                      <td>{formatNumber(item.model_rmse)}</td>

                      <td>{formatNumber(item.baseline_rmse)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="performance-muted">
              Lower MAE and RMSE values indicate smaller prediction errors.
            </p>
          </section>

          {/* Metric guide */}

          <section className="performance-section">
            <div className="section-heading">
              <span className="performance-eyebrow">
                METRIC GUIDE
              </span>

              <h2>Understanding the metrics</h2>
            </div>

            <div className="definition-grid">
              <article className="definition-card">
                <h3>MAE</h3>

                <p>
                  Mean Absolute Error measures the average absolute
                  difference between predicted and observed discharge.
                  It describes the typical magnitude of prediction errors.
                </p>

                <span className="metric-direction">
                  Lower MAE indicates better accuracy.
                </span>
              </article>

              <article className="definition-card">
                <h3>RMSE</h3>

                <p>
                  Root Mean Squared Error gives larger prediction errors
                  more weight and is particularly sensitive to large
                  prediction misses.
                </p>

                <span className="metric-direction">
                  Lower RMSE indicates better accuracy.
                </span>
              </article>
            </div>
          </section>

          {/* Research context */}

          <section className="performance-section research-notes">
            <div className="section-heading">
              <span className="performance-eyebrow">
                RESEARCH CONTEXT
              </span>

              <h2>Evaluation methodology and limitations</h2>
            </div>

            <ul>
              <li>
                Historical test period: {performance.start_date} through{" "}
                {performance.end_date}.
              </li>

              <li>
                Training cutoff: {performance.training_cutoff}.
                Changing evaluation dates does not change the cutoff.
              </li>

              <li>
                Training and test observation counts differ by horizon
                because each horizon requires exact calendar target alignment.
              </li>

              <li>
                The baseline predicts discharge at the forecast origin.
              </li>

              <li>
                This chronological historical evaluation is distinct from
                the Leave-One-Flood-Event-Out (LOFO) experiment.
              </li>

              <li>
                Historical results do not establish real-time flood
                forecasting capability or guarantee future accuracy.
              </li>
            </ul>
          </section>
        </>
      )}
    </main>
  );
}