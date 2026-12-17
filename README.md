#  FloodWatch – Flood Forecasting & Event Difficulty Analysis

A machine learning-based flood forecasting and analysis platform designed to predict future river discharge using historical hydrological and rainfall data from the White Volta River Basin, Ghana. The system provides an interactive web dashboard to explore historical data, generate multi-horizon forecasts, analyze flood events, and understand model predictions.

##  Features

- **Multi-Horizon Forecasting:** Uses Random Forest regression models to predict river discharge for 1-day, 3-day, and 5-day horizons.
- **Historical Data Visualization:** Interactive charts to explore historical rainfall and river discharge patterns.
- **Flood Event Analysis:** Analyzes historical flood events and their hydrological characteristics.
- **Event Difficulty Classification:** Classifies flood events based on their forecasting difficulty.
- **Model Performance Evaluation:** Evaluates forecasting performance across different prediction horizons and historical events.
- **Model Explainability:** Provides feature importance insights to understand the factors influencing model predictions.
- **Interactive Dashboard:** A modern web interface built with React to visualize forecasts, historical trends, and research results.

---

##  Tech Stack

This project is built using the following technologies:

- **Python:** Core programming language for backend development and machine learning.
- **React & Vite:** For building the interactive frontend dashboard.
- **FastAPI:** For developing and serving REST APIs.
- **Pandas & NumPy:** For data processing and numerical analysis.
- **Scikit-learn:** For training and evaluating machine learning models.
- **Random Forest:** For multi-horizon river discharge forecasting.
- **SQLAlchemy & SQLite:** For database management.
- **Joblib:** For saving and loading trained machine learning models.

---

##  Getting Started

Follow these instructions to set up and run the project locally.

### Prerequisites

You need the following installed on your system:

- **Python 3.11+**
- **Node.js and npm**
- **Git**

### Installation

1. **Clone the repository:**

```bash
git clone https://github.com/ShikhaNegi-09/FloodWatch.git
cd FloodWatch
```

2. **Set up the backend virtual environment:**

```bash
cd backend
py -3.11 -m venv .venv
```

3. **Activate the virtual environment:**

For Windows:

```powershell
.venv\Scripts\Activate.ps1
```

For macOS/Linux:

```bash
source .venv/bin/activate
```

4. **Install backend dependencies:**

```bash
pip install -r requirements.txt
```

5. **Set up the frontend:**

Open a new terminal from the project root and run:

```bash
cd frontend
npm install
```

---

##  How to Run

The backend and frontend must be started separately.

**1. Start the FastAPI backend:**

From the `backend` directory, with the virtual environment activated:

```bash
uvicorn main:app --reload
```

Backend API: `http://127.0.0.1:8000`

API Documentation: `http://127.0.0.1:8000/docs`

**2. Start the React frontend:**

From the `frontend` directory:

```bash
npm run dev
```

Open your browser and visit:

`http://localhost:5173`

---

##  Project Structure

Here is an overview of the main project directories:

```text
FloodWatch/
│
├── backend/
│   ├── app/
│   │   ├── ml/                  # ML integration
│   │   ├── models/              # Database models
│   │   ├── routers/             # API endpoints
│   │   ├── schemas/             # Data schemas
│   │   └── services/            # Backend services
│   ├── data/                    # Database and data files
│   ├── scripts/                 # Evaluation scripts
│   ├── main.py                  # FastAPI application
│   └── requirements.txt         # Backend dependencies
│
├── frontend/
│   ├── public/                  # Static assets
│   ├── src/
│   │   ├── charts/              # Data visualization
│   │   ├── layouts/             # Dashboard layouts
│   │   ├── pages/               # Application pages
│   │   └── services/            # API integration
│   └── package.json             # Frontend dependencies
│
├── ml/
│   ├── data/                    # Processed datasets
│   ├── models/                  # Trained ML models
│   ├── notebooks/               # Research and experiments
│   └── src/                     # Model training scripts
│
├── check_models.py              # Model verification script
└── README.md                    # Project documentation
```

---

##  The Model

FloodWatch uses **Random Forest Regression** models to forecast future river discharge based on historical hydrological and rainfall data.

**Algorithm:** Random Forest Regressor

**Forecast Horizons:**
- 1-Day Forecast
- 3-Day Forecast
- 5-Day Forecast

**Dataset:** Historical hydrological and rainfall data from the White Volta River Basin, Ghana.

**Model Explainability:** Feature importance analysis is used to investigate the contribution of input variables to forecasting predictions.

**Event Difficulty Analysis:** Historical flood events are analyzed and classified to investigate why forecasting performance varies across different events.

---

##  Scope

FloodWatch is currently designed as a historical research and decision-support platform. It does not provide live river monitoring, real-time flood warnings, or emergency alerts.

---

##  Author

**Shikha Negi**

GitHub: [@ShikhaNegi-09](https://github.com/ShikhaNegi-09)

**Project Repository:** [FloodWatch](https://github.com/ShikhaNegi-09/FloodWatch)
