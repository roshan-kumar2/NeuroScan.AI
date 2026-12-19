import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import axios from "axios";

import "../styles/History.css";
import { API_URL } from "../config/api";
import { generateReport } from "../utils/generateReport";

const PAGE_SIZE = 10;

const CLASS_NAMES = {
  glioma: "Glioma",
  meningioma: "Meningioma",
  pituitary: "Pituitary Tumor",
  notumor: "No Tumor",
};

const parseDate = (value) => {
  if (!value) return null;

  const timestamp = value.replace(" ", "T");

  const date = new Date(
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp)
      ? timestamp
      : `${timestamp}Z`
  );

  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDateTime = (value) => {
  const date = parseDate(value);

  if (!date) return "—";

  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatPrediction = (prediction) =>
  CLASS_NAMES[prediction?.toLowerCase()] ||
  prediction ||
  "Unknown";

const getProbabilities = (scan) => ({
  glioma: Number(scan.glioma),
  meningioma: Number(scan.meningioma),
  pituitary: Number(scan.pituitary),
  notumor: Number(scan.notumor),
});

function History() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FILTER STATES
  const [search, setSearch] = useState("");
  const [classification, setClassification] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // PAGINATION
  const [currentPage, setCurrentPage] = useState(1);

  // SCAN DETAILS
  const [selectedScan, setSelectedScan] = useState(null);

  // DELETE AND DOWNLOAD
  const [deletingId, setDeletingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  /* =========================================================
     FETCH SCAN HISTORY
     ========================================================= */

  const fetchHistory = useCallback(async () => {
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
      console.error("History error:", err);
      setError("Unable to connect to the backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  /* =========================================================
     SEARCH AND FILTER
     ========================================================= */

  const filteredScans = scans
    .filter((scan) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        String(scan.id).includes(query.replace(/^#/, "")) ||
        (scan.image_name || "")
          .toLowerCase()
          .includes(query);

      const matchesClassification =
        classification === "all" ||
        scan.prediction?.toLowerCase() === classification;

      const scanDate = parseDate(scan.created_at);

      const scanDateKey = scanDate
        ? new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(scanDate)
        : "";

      const matchesDate =
        !dateFilter || scanDateKey === dateFilter;

      return (
        matchesSearch &&
        matchesClassification &&
        matchesDate
      );
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return (
            (parseDate(a.created_at)?.getTime() || 0) -
            (parseDate(b.created_at)?.getTime() || 0)
          );

        case "highest":
          return Number(b.confidence) - Number(a.confidence);

        case "lowest":
          return Number(a.confidence) - Number(b.confidence);

        case "newest":
        default:
          return (
            (parseDate(b.created_at)?.getTime() || 0) -
            (parseDate(a.created_at)?.getTime() || 0) ||
            b.id - a.id
          );
      }
    });

  /* =========================================================
     PAGINATION
     ========================================================= */

  const totalPages = Math.max(
    1,
    Math.ceil(filteredScans.length / PAGE_SIZE)
  );

  const activePage = Math.min(currentPage, totalPages);

  const startIndex = (activePage - 1) * PAGE_SIZE;

  const visibleScans = filteredScans.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  /* =========================================================
     RESET FILTERS
     ========================================================= */

  const resetFilters = () => {
    setSearch("");
    setClassification("all");
    setDateFilter("");
    setSortBy("newest");
    setCurrentPage(1);
  };

  /* =========================================================
     DOWNLOAD PDF REPORT
     ========================================================= */

  const downloadReport = async (scan) => {
    try {
      setDownloadingId(scan.id);

      const reportData = {
        scan_id: scan.id,
        prediction: scan.prediction,
        confidence: scan.confidence,
        probabilities: getProbabilities(scan),
        created_at: scan.created_at,
        image_name: scan.image_name,
      };

      await generateReport(reportData, null);
    } catch (err) {
      console.error("PDF error:", err);
      alert("Unable to download the report.");
    } finally {
      setDownloadingId(null);
    }
  };

  /* =========================================================
     DELETE SCAN
     ========================================================= */

  const handleDelete = async (scanId) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete scan #${scanId}? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(scanId);

      const response = await axios.delete(
        `${API_URL}/history/${scanId}`
      );

      if (response.data?.success) {
        setScans((previous) =>
          previous.filter((scan) => scan.id !== scanId)
        );

        setSelectedScan((previous) =>
          previous?.id === scanId ? null : previous
        );
      } else {
        alert("Unable to delete the scan.");
      }
    } catch (err) {
      console.error("Delete error:", err);

      alert(
        err.response?.data?.error ||
        "Unable to delete the scan."
      );
    } finally {
      setDeletingId(null);
    }
  };

  /* =========================================================
     HISTORY PAGE UI
     ========================================================= */

  return (
    <div className="historyPage">

      {/* HEADER */}

      <div className="historyHeader">
        <div>
          <p className="historyEyebrow">
            NEUROSCAN.AI
          </p>

          <h1>Scan History</h1>

          <p>
            View and manage your previous brain MRI analyses.
          </p>
        </div>

        <Link to="/upload" className="newScanBtn">
          + New Scan
        </Link>
      </div>

      <div className="historyCard">

        {/* SEARCH AND FILTERS */}

        {!loading && !error && scans.length > 0 && (
          <>
            <div className="historyFilters">

              <div className="historyFilterField">
                <label>Search Scans</label>

                <input
                  type="text"
                  placeholder="Image name or scan ID..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className="historyFilterField">
                <label>Classification</label>

                <select
                  value={classification}
                  onChange={(e) => {
                    setClassification(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="all">
                    All Classifications
                  </option>

                  <option value="glioma">Glioma</option>

                  <option value="meningioma">
                    Meningioma
                  </option>

                  <option value="pituitary">
                    Pituitary Tumor
                  </option>

                  <option value="notumor">
                    No Tumor
                  </option>
                </select>
              </div>

              <div className="historyFilterField">
                <label>Scan Date (IST)</label>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className="historyFilterField">
                <label>Sort By</label>

                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="newest">
                    Newest First
                  </option>

                  <option value="oldest">
                    Oldest First
                  </option>

                  <option value="highest">
                    Highest Confidence
                  </option>

                  <option value="lowest">
                    Lowest Confidence
                  </option>
                </select>
              </div>

              <button
                className="historyResetBtn"
                onClick={resetFilters}
              >
                Reset Filters
              </button>

            </div>

            <div className="historyResultsInfo">
              Showing {filteredScans.length} of {scans.length} scans
            </div>
          </>
        )}

        {/* LOADING */}

        {loading && (
          <div className="historyMessage">
            Loading scan history...
          </div>
        )}

        {/* ERROR */}

        {!loading && error && (
          <div className="historyMessage error">
            <p>{error}</p>

            <button
              className="historyResetBtn"
              onClick={fetchHistory}
            >
              Try Again
            </button>
          </div>
        )}

        {/* EMPTY HISTORY */}

        {!loading && !error && scans.length === 0 && (
          <div className="emptyHistory">
            <div className="emptyIcon">🧠</div>

            <h2>No scans yet</h2>

            <p>
              Upload an MRI scan to see your analysis history.
            </p>

            <Link to="/upload" className="newScanBtn">
              Analyze MRI
            </Link>
          </div>
        )}

        {/* NO SEARCH RESULTS */}

        {!loading &&
          !error &&
          scans.length > 0 &&
          filteredScans.length === 0 && (
            <div className="emptyHistory">

              <h2>No matching scans</h2>

              <p>
                Try changing your search or filters.
              </p>

              <button
                className="historyResetBtn"
                onClick={resetFilters}
              >
                Reset Filters
              </button>

            </div>
          )}

        {/* HISTORY TABLE */}

        {!loading &&
          !error &&
          filteredScans.length > 0 && (
            <>
              <div className="tableWrapper">

                <table className="historyTable">

                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>MRI Image</th>
                      <th>Prediction</th>
                      <th>Confidence</th>
                      <th>Date & Time</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {visibleScans.map((scan) => (
                      <tr key={scan.id}>

                        <td>#{scan.id}</td>

                        <td>
                          <span
                            className="imageName"
                            title={scan.image_name}
                          >
                            {scan.image_name}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`predictionBadge ${
                              scan.prediction?.toLowerCase() || ""
                            }`}
                          >
                            {formatPrediction(scan.prediction)}
                          </span>
                        </td>

                        <td>
                          <strong className="historyConfidence">
                            {Number(scan.confidence).toFixed(2)}%
                          </strong>
                        </td>

                        <td>
                          {formatDateTime(scan.created_at)}
                        </td>

                        <td>
                          <div className="historyActions">

                            <button
                              className="historyViewBtn"
                              onClick={() => setSelectedScan(scan)}
                            >
                              View
                            </button>

                            <button
                              className="historyDownloadBtn"
                              disabled={downloadingId !== null}
                              onClick={() => downloadReport(scan)}
                            >
                              {downloadingId === scan.id
                                ? "Wait..."
                                : "PDF"}
                            </button>

                            {import.meta.env.DEV && (
                              <button
                                className="historyDeleteBtn"
                                disabled={deletingId !== null}
                                onClick={() => handleDelete(scan.id)}
                              >
                                {deletingId === scan.id
                                  ? "Deleting..."
                                  : "Delete"}
                              </button>
                            )}

                          </div>
                        </td>

                      </tr>
                    ))}

                  </tbody>

                </table>

              </div>

              {/* PAGINATION */}

              <div className="historyPagination">

                <span>
                  Showing {startIndex + 1}–
                  {Math.min(
                    startIndex + PAGE_SIZE,
                    filteredScans.length
                  )} of {filteredScans.length}
                </span>

                <div className="paginationButtons">

                  <button
                    disabled={activePage === 1}
                    onClick={() =>
                      setCurrentPage(activePage - 1)
                    }
                  >
                    Previous
                  </button>

                  <span>
                    Page {activePage} of {totalPages}
                  </span>

                  <button
                    disabled={activePage === totalPages}
                    onClick={() =>
                      setCurrentPage(activePage + 1)
                    }
                  >
                    Next
                  </button>

                </div>

              </div>
            </>
          )}

      </div>

      {/* =====================================================
          SCAN DETAILS MODAL
          ===================================================== */}

      {selectedScan && (
        <div
          className="historyModalOverlay"
          onClick={() => setSelectedScan(null)}
        >

          <div
            className="historyModal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="scanDetailsTitle"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="historyModalHeader">

              <div>
                <p>NEUROSCAN.AI</p>

                <h2 id="scanDetailsTitle">
                  Scan Details
                </h2>
              </div>

              <button
                className="historyCloseBtn"
                aria-label="Close scan details"
                onClick={() => setSelectedScan(null)}
              >
                ×
              </button>

            </div>

            <div className="scanDetailsGrid">

              <div>
                <span>Scan ID</span>
                <strong>#{selectedScan.id}</strong>
              </div>

              <div>
                <span>MRI Filename</span>
                <strong>{selectedScan.image_name}</strong>
              </div>

              <div>
                <span>Prediction</span>
                <strong>
                  {formatPrediction(selectedScan.prediction)}
                </strong>
              </div>

              <div>
                <span>Model Confidence</span>
                <strong>
                  {Number(selectedScan.confidence).toFixed(2)}%
                </strong>
              </div>

              <div className="scanDateDetail">
                <span>Scan Date & Time</span>
                <strong>
                  {formatDateTime(selectedScan.created_at)}
                </strong>
              </div>

            </div>

            <div className="historyProbabilities">

              <h3>Class Probabilities</h3>

              {Object.entries(
                getProbabilities(selectedScan)
              ).map(([name, probability]) => (

                <div
                  className="historyProbabilityRow"
                  key={name}
                >

                  <div className="historyProbabilityLabel">
                    <span>{formatPrediction(name)}</span>

                    <strong>
                      {probability.toFixed(2)}%
                    </strong>
                  </div>

                  <div className="historyProbabilityTrack">

                    <div
                      className="historyProbabilityFill"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, probability)
                        )}%`,
                      }}
                    />

                  </div>

                </div>
              ))}

            </div>

            <div className="historyMedicalNotice">
              This AI-generated classification is intended for
              research and educational purposes. Model confidence
              is not clinical certainty. Consult a qualified
              medical professional for diagnosis.
            </div>

            <p className="historyImageNotice">
              The original MRI image is not stored in scan history.
            </p>

            <div className="historyModalActions">

              <button
                className="historyDownloadBtn"
                disabled={downloadingId !== null}
                onClick={() => downloadReport(selectedScan)}
              >
                Download PDF Report
              </button>

              <button
                className="historyResetBtn"
                onClick={() => setSelectedScan(null)}
              >
                Close
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export default History;