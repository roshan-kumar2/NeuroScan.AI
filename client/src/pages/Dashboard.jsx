import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import "../styles/Dashboard.css";
import { API_URL } from "../config/api";

function Dashboard() {
  const navigate = useNavigate();

  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* =========================================================
     FETCH DASHBOARD DATA
     ========================================================= */

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await axios.get(
        `${API_URL}/history`
      );

      if (response.data?.success) {
        setScans(response.data.scans || []);
      } else {
        setError("Unable to load scan history.");
      }
    } catch (err) {
      console.error("Dashboard error:", err);

      setError(
        "Unable to connect to the NeuroScan.AI backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  /* =========================================================
     STATISTICS
     ========================================================= */

  const totalScans = scans.length;

  const tumorScans = scans.filter((scan) =>
    ["glioma", "meningioma", "pituitary"].includes(
      scan.prediction?.toLowerCase()
    )
  ).length;

  const noTumorScans = scans.filter(
    (scan) =>
      scan.prediction?.toLowerCase() === "notumor"
  ).length;

  const averageConfidence =
    totalScans > 0
      ? scans.reduce(
          (sum, scan) =>
            sum + Number(scan.confidence || 0),
          0
        ) / totalScans
      : 0;

  /* =========================================================
     CLASSIFICATION DISTRIBUTION
     ========================================================= */

  const classificationData = [
    {
      name: "Glioma",
      key: "glioma",
      color: "#087cff",
    },
    {
      name: "Meningioma",
      key: "meningioma",
      color: "#7657d9",
    },
    {
      name: "Pituitary",
      key: "pituitary",
      color: "#ed8b1c",
    },
    {
      name: "No Tumor",
      key: "notumor",
      color: "#25a267",
    },
  ].map((item) => ({
    ...item,
    value: scans.filter(
      (scan) =>
        scan.prediction?.toLowerCase() === item.key
    ).length,
  }));

  const classifiedTotal = classificationData.reduce(
    (sum, item) => sum + item.value,
    0
  );

  /* =========================================================
     DATE HELPERS
     ========================================================= */

  const parseScanDate = (dateValue) => {
    if (!dateValue) return null;

    const timestamp = dateValue.replace(" ", "T");

    const date = new Date(
      /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp)
        ? timestamp
        : `${timestamp}Z`
    );

    return Number.isNaN(date.getTime())
      ? null
      : date;
  };

  const getDateKey = (date) =>
    `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

  const formatDate = (dateValue) => {
    const date = parseScanDate(dateValue);

    if (!date) {
      return dateValue || "—";
    }

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  /* =========================================================
     LAST 7 DAYS SCAN ACTIVITY
     ========================================================= */

  const scanActivity = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date();

      date.setDate(
        date.getDate() - (6 - index)
      );

      const dateKey = getDateKey(date);

      const count = scans.filter((scan) => {
        const scanDate = parseScanDate(
          scan.created_at
        );

        if (!scanDate) return false;

        return getDateKey(scanDate) === dateKey;
      }).length;

      return {
        date: date.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        }),
        scans: count,
      };
    }
  );

  const weeklyScans = scanActivity.reduce(
    (sum, day) => sum + day.scans,
    0
  );

  /* =========================================================
     PREDICTION LABEL
     ========================================================= */

  const formatPrediction = (prediction) => {
    if (!prediction) return "Unknown";

    const names = {
      glioma: "Glioma",
      meningioma: "Meningioma",
      pituitary: "Pituitary Tumor",
      notumor: "No Tumor",
    };

    return (
      names[prediction.toLowerCase()] ||
      prediction
    );
  };

  /* =========================================================
     PREDICTION CLASS
     ========================================================= */

  const getPredictionClass = (prediction) => {
    const value = prediction?.toLowerCase();

    if (value === "notumor") {
      return "prediction-normal";
    }

    if (
      ["glioma", "meningioma", "pituitary"].includes(value)
    ) {
      return "prediction-tumor";
    }

    return "";
  };

  /* =========================================================
     DASHBOARD UI
     ========================================================= */

  return (
    <div className="dashboard-page">

      {/* =====================================================
          HEADER
          ===================================================== */}

      <div className="dashboard-header">

        <div>
          <div className="dashboard-eyebrow">
            NEUROSCAN.AI
          </div>

          <h1>Dashboard</h1>

          <p>
            Overview of your brain MRI analysis activity.
          </p>
        </div>

        <button
          className="dashboard-new-scan"
          onClick={() => navigate("/upload")}
        >
          + New Scan
        </button>

      </div>

      {/* =====================================================
          STAT CARDS
          ===================================================== */}

      <div className="dashboard-stats">

        {/* TOTAL SCANS */}

        <div className="dashboard-stat-card">

          <div className="stat-icon blue">
            🧠
          </div>

          <div>
            <span>Total Scans</span>

            <strong>
              {loading || error ? "—" : totalScans}
            </strong>

            <small>
              MRI analyses performed
            </small>
          </div>

        </div>

        {/* TUMOR PREDICTIONS */}

        <div className="dashboard-stat-card">

          <div className="stat-icon orange">
            ⚠
          </div>

          <div>
            <span>Tumor Predictions</span>

            <strong>
              {loading || error ? "—" : tumorScans}
            </strong>

            <small>
              Classified as tumor
            </small>
          </div>

        </div>

        {/* NO TUMOR */}

        <div className="dashboard-stat-card">

          <div className="stat-icon green">
            ✓
          </div>

          <div>
            <span>No Tumor Predictions</span>

            <strong>
              {loading || error ? "—" : noTumorScans}
            </strong>

            <small>
              Classified as no tumor
            </small>
          </div>

        </div>

        {/* AVERAGE CONFIDENCE */}

        <div className="dashboard-stat-card">

          <div className="stat-icon purple">
            %
          </div>

          <div>
            <span>Avg. Confidence</span>

            <strong>
              {loading || error || totalScans === 0
                ? "—"
                : `${averageConfidence.toFixed(2)}%`}
            </strong>

            <small>
              Across all analyses
            </small>
          </div>

        </div>

      </div>

      {/* =====================================================
          DASHBOARD ANALYTICS
          ===================================================== */}

      {!loading && !error && (

        <div className="dashboard-analytics">

          {/* CLASSIFICATION DISTRIBUTION */}

          <div className="analytics-card">

            <div className="analytics-header">

              <h2>
                Classification Distribution
              </h2>

              <p>
                Breakdown of AI model predictions
              </p>

            </div>

            {classifiedTotal > 0 ? (

              <>

                <div className="donut-chart">

                  <ResponsiveContainer
                    width="100%"
                    height={240}
                  >

                    <PieChart>

                      <Pie
                        data={classificationData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="55%"
                        outerRadius="80%"
                        paddingAngle={2}
                        stroke="none"
                      >

                        {classificationData.map(
                          (item) => (
                            <Cell
                              key={item.key}
                              fill={item.color}
                            />
                          )
                        )}

                      </Pie>

                      <Tooltip />

                    </PieChart>

                  </ResponsiveContainer>

                  <div className="donut-center">

                    <strong>
                      {classifiedTotal}
                    </strong>

                    <span>
                      Classified Scans
                    </span>

                  </div>

                </div>

                {/* CHART LEGEND */}

                <div className="classification-legend">

                  {classificationData.map((item) => (

                    <div
                      className="classification-item"
                      key={item.key}
                    >

                      <span
                        className="classification-dot"
                        style={{
                          background: item.color,
                        }}
                      />

                      <span>
                        {item.name}
                      </span>

                      <strong>
                        {item.value}
                      </strong>

                    </div>

                  ))}

                </div>

              </>

            ) : (

              <div className="analytics-empty">
                No classification data available.
              </div>

            )}

          </div>

          {/* =================================================
              SCAN ACTIVITY CHART
              ================================================= */}

          <div className="analytics-card">

            <div className="analytics-header">

              <h2>
                Scan Activity
              </h2>

              <p>
                MRI analyses performed in the last 7 days
              </p>

            </div>

            <div className="activity-chart">

              <ResponsiveContainer
                width="100%"
                height={290}
              >

                <AreaChart
                  data={scanActivity}
                  margin={{
                    top: 15,
                    right: 15,
                    left: -20,
                    bottom: 5,
                  }}
                >

                  <defs>

                    <linearGradient
                      id="scanGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >

                      <stop
                        offset="5%"
                        stopColor="#087cff"
                        stopOpacity={0.3}
                      />

                      <stop
                        offset="95%"
                        stopColor="#087cff"
                        stopOpacity={0.02}
                      />

                    </linearGradient>

                  </defs>

                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={false}
                    stroke="#e2e8f0"
                  />

                  <XAxis
                    dataKey="date"
                    tick={{
                      fontSize: 11,
                      fill: "#607994",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    domain={[0, "auto"]}
                    tick={{
                      fontSize: 11,
                      fill: "#607994",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip />

                  <Area
                    type="monotone"
                    dataKey="scans"
                    name="MRI Scans"
                    stroke="#087cff"
                    strokeWidth={3}
                    fill="url(#scanGradient)"
                    dot={{
                      r: 4,
                      fill: "#087cff",
                    }}
                    activeDot={{
                      r: 6,
                    }}
                  />

                </AreaChart>

              </ResponsiveContainer>

            </div>

            <div className="activity-summary">

              <span>
                Scans in the last 7 days
              </span>

              <strong>
                {weeklyScans}
              </strong>

            </div>

          </div>

        </div>

      )}

      {/* =====================================================
          RECENT SCANS
          ===================================================== */}

      <div className="dashboard-content">

        <div className="dashboard-table-card">

          <div className="table-header">

            <div>

              <h2>
                Recent Scans
              </h2>

              <p>
                Latest MRI classification results
              </p>

            </div>

            <button
              className="view-history-btn"
              onClick={() => navigate("/history")}
            >
              View Full History →
            </button>

          </div>

          {/* LOADING */}

          {loading && (

            <div className="dashboard-message">

              <div className="loading-spinner" />

              <p>
                Loading scan history...
              </p>

            </div>

          )}

          {/* ERROR */}

          {!loading && error && (

            <div className="dashboard-message error-message">

              <div className="message-icon">
                !
              </div>

              <p>
                {error}
              </p>

              <button
                onClick={fetchDashboardData}
              >
                Try Again
              </button>

            </div>

          )}

          {/* EMPTY STATE */}

          {!loading &&
            !error &&
            scans.length === 0 && (

              <div className="dashboard-message">

                <div className="empty-icon">
                  🧠
                </div>

                <h3>
                  No scans yet
                </h3>

                <p>
                  Upload your first MRI scan to see
                  analysis results here.
                </p>

                <button
                  onClick={() => navigate("/upload")}
                >
                  Start New Scan
                </button>

              </div>

            )}

          {/* RECENT SCANS TABLE */}

          {!loading &&
            !error &&
            scans.length > 0 && (

              <div className="dashboard-table-wrapper">

                <table className="dashboard-table">

                  <thead>

                    <tr>

                      <th>ID</th>

                      <th>MRI Image</th>

                      <th>Prediction</th>

                      <th>Confidence</th>

                      <th>Date & Time</th>

                    </tr>

                  </thead>

                  <tbody>

                    {scans
                      .slice(0, 6)
                      .map((scan) => (

                        <tr key={scan.id}>

                          <td>
                            #{scan.id}
                          </td>

                          <td>

                            <span
                              className="image-name"
                              title={scan.image_name}
                            >
                              {scan.image_name}
                            </span>

                          </td>

                          <td>

                            <span
                              className={`prediction-badge ${getPredictionClass(
                                scan.prediction
                              )}`}
                            >

                              {formatPrediction(
                                scan.prediction
                              )}

                            </span>

                          </td>

                          <td>

                            <strong className="confidence-value">

                              {Number(
                                scan.confidence || 0
                              ).toFixed(2)}
                              %

                            </strong>

                          </td>

                          <td className="date-value">

                            {formatDate(
                              scan.created_at
                            )}

                          </td>

                        </tr>

                      ))}

                  </tbody>

                </table>

              </div>

            )}

        </div>

        {/* ===================================================
            QUICK ACTIONS
            =================================================== */}

        <div className="quick-actions-card">

          <h2>
            Quick Actions
          </h2>

          <p>
            Access common NeuroScan.AI functions.
          </p>

          {/* ANALYZE MRI */}

          <button
            onClick={() => navigate("/upload")}
            className="quick-action primary-action"
          >

            <span className="quick-icon">
              ↑
            </span>

            <span>

              <strong>
                Analyze MRI
              </strong>

              <small>
                Upload a new brain MRI scan
              </small>

            </span>

            <b>→</b>

          </button>

          {/* SCAN HISTORY */}

          <button
            onClick={() => navigate("/history")}
            className="quick-action"
          >

            <span className="quick-icon">
              ◷
            </span>

            <span>

              <strong>
                Scan History
              </strong>

              <small>
                View all previous analyses
              </small>

            </span>

            <b>→</b>

          </button>

          {/* HOME */}

          <button
            onClick={() => navigate("/")}
            className="quick-action"
          >

            <span className="quick-icon">
              ⌂
            </span>

            <span>

              <strong>
                Home
              </strong>

              <small>
                Return to NeuroScan.AI home
              </small>

            </span>

            <b>→</b>

          </button>

        </div>

      </div>

      {/* =====================================================
          MEDICAL NOTICE
          ===================================================== */}

      <div className="dashboard-notice">

        <strong>
          Medical Notice:
        </strong>

        NeuroScan.AI provides AI-assisted image
        classification for research and educational
        purposes. Model confidence does not represent
        clinical certainty. Results should not be
        considered a medical diagnosis.

      </div>

    </div>
  );
}

export default Dashboard;