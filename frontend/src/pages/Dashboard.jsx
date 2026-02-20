import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import "./Dashboard.css";

const API = "http://localhost:8000";

const MODEL_LABELS = {
    random_forest: "Random Forest",
    logistic_regression: "Logistic Regression",
    svm: "SVM",
};

function getStatusStyle(status) {
    if (status === "STABLE") return { color: "#16a34a", bg: "#dcfce7", border: "#86efac" };
    if (status === "CRITICAL") return { color: "#d97706", bg: "#fef3c7", border: "#fcd34d" };
    return { color: "#dc2626", bg: "#fee2e2", border: "#fca5a5" };
}

function authFetch(url) {
    const token = localStorage.getItem("token");
    return fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
    });
}

export default function Dashboard() {
    const navigate = useNavigate();
    const username = localStorage.getItem("username") || "";
    const [selectedModel, setSelectedModel] = useState("random_forest");
    const [stats, setStats] = useState(null);
    const [metrics, setMetrics] = useState(null);
    const [history, setHistory] = useState([]);
    const [running, setRunning] = useState(false);
    const intervalRef = useRef(null);
    const tableEndRef = useRef(null);
    const canvasRef = useRef(null);

    // Redirect if no token
    useEffect(() => {
        if (!localStorage.getItem("token")) navigate("/login");
    }, [navigate]);

    // Fetch stats
    useEffect(() => {
        authFetch(`${API}/stats`)
            .then((res) => {
                if (res.status === 401) { navigate("/login"); return null; }
                return res.json();
            })
            .then((data) => data && setStats(data))
            .catch((err) => console.error("Stats error:", err));
    }, [navigate]);

    // Auto-scroll
    useEffect(() => {
        tableEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [history]);

    // Pulse chart
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || history.length === 0) return;
        const ctx = canvas.getContext("2d");
        const w = canvas.width;
        const h = canvas.height;
        const pad = 30;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#fafbff";
        ctx.fillRect(0, 0, w, h);
        const pulses = history.map((r) => r.pulse);
        const minP = Math.min(...pulses) - 5;
        const maxP = Math.max(...pulses) + 5;
        const range = maxP - minP || 1;
        const pts = pulses.map((p, i) => ({
            x: pad + (i / Math.max(pulses.length - 1, 1)) * (w - pad * 2),
            y: h - pad - ((p - minP) / range) * (h - pad * 2),
        }));
        // Grid
        ctx.strokeStyle = "#e8eaf0";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = pad + (i / 4) * (h - pad * 2);
            ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
        }
        // Fill
        ctx.beginPath();
        pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.lineTo(pts[pts.length - 1].x, h - pad);
        ctx.lineTo(pts[0].x, h - pad);
        ctx.closePath();
        ctx.fillStyle = "rgba(79, 110, 247, 0.07)";
        ctx.fill();
        // Line
        ctx.strokeStyle = "#4f6ef7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        // Dots
        pts.forEach((pt) => {
            ctx.beginPath(); ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = "#4f6ef7"; ctx.fill();
        });
        // Labels
        ctx.fillStyle = "#9ca3af"; ctx.font = "11px Inter, sans-serif"; ctx.textAlign = "right";
        for (let i = 0; i <= 4; i++) {
            const val = Math.round(maxP - (i / 4) * range);
            const y = pad + (i / 4) * (h - pad * 2);
            ctx.fillText(val, pad - 5, y + 4);
        }
    }, [history]);

    // Polling
    useEffect(() => {
        if (running) {
            const poll = () =>
                authFetch(`${API}/monitor?model=${selectedModel}`)
                    .then((res) => {
                        if (res.status === 401) { setRunning(false); navigate("/login"); return null; }
                        return res.json();
                    })
                    .then((data) => {
                        if (!data) return;
                        setMetrics(data);
                        setHistory((prev) => [...prev, data]);
                    })
                    .catch(console.error);
            poll();
            intervalRef.current = setInterval(poll, 2000);
        } else {
            clearInterval(intervalRef.current);
        }
        return () => clearInterval(intervalRef.current);
    }, [running, selectedModel, navigate]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        navigate("/login");
    };

    const handleClear = () => { setHistory([]); setMetrics(null); };

    return (
        <div className="dashboard-page">
            <Navbar
                selectedModel={selectedModel}
                onModelChange={(m) => setSelectedModel(m)}
                onLogout={handleLogout}
                username={username}
            />

            <div className="dashboard-container">
                {/* Live Metrics */}
                <Card title="Live Metrics" icon="💓">
                    <div className="metrics-grid">
                        <div className="metric-item">
                            <span className="metric-label">Pulse</span>
                            <span className="metric-value">{metrics ? `${metrics.pulse} bpm` : "—"}</span>
                        </div>
                        <div className="metric-item">
                            <span className="metric-label">Temperature</span>
                            <span className="metric-value">{metrics ? `${metrics.temperature} °C` : "—"}</span>
                        </div>
                        <div className="metric-item">
                            <span className="metric-label">Prediction</span>
                            <span className="metric-value capitalize">{metrics ? metrics.prediction : "—"}</span>
                        </div>
                        <div className="metric-item">
                            <span className="metric-label">Status</span>
                            {metrics ? (
                                <span
                                    className="status-badge"
                                    style={{
                                        color: getStatusStyle(metrics.status).color,
                                        background: getStatusStyle(metrics.status).bg,
                                        border: `1px solid ${getStatusStyle(metrics.status).border}`,
                                    }}
                                >
                                    {metrics.status}
                                </span>
                            ) : (
                                <span className="metric-value">—</span>
                            )}
                        </div>
                        <div className="metric-item">
                            <span className="metric-label">Active Model</span>
                            <span className="model-chip">{metrics ? MODEL_LABELS[metrics.model_used] : "—"}</span>
                        </div>
                        <div className="metric-item">
                            <span className="metric-label">Model Accuracy</span>
                            <span className="metric-value accent">
                                {metrics ? `${metrics.accuracy}%` : "—"}
                            </span>
                        </div>
                    </div>
                </Card>

                {/* Dataset Stats */}
                <Card title="Dataset Statistics" icon="📊">
                    {stats ? (
                        <div className="stats-grid">
                            <div className="stat-item">
                                <span className="stat-number">{stats.total}</span>
                                <span className="stat-label">Total Cases</span>
                            </div>
                            <div className="stat-item">
                                <span className="stat-number green">{stats.lived}</span>
                                <span className="stat-label">Lived</span>
                            </div>
                            <div className="stat-item">
                                <span className="stat-number red">{stats.died}</span>
                                <span className="stat-label">Died</span>
                            </div>
                            <div className="stat-item">
                                <span className="stat-number orange">{stats.euthanized}</span>
                                <span className="stat-label">Euthanized</span>
                            </div>
                        </div>
                    ) : (
                        <p className="loading-text">Loading statistics…</p>
                    )}
                </Card>

                {/* Pulse Chart */}
                <Card title="Pulse Trend" icon="📈">
                    <canvas ref={canvasRef} width={700} height={180} className="chart-canvas" />
                    {history.length === 0 && (
                        <p className="chart-empty">Start monitoring to see the pulse trend</p>
                    )}
                </Card>

                {/* Controls */}
                <div className="controls-row">
                    <button className="ctrl-btn start" onClick={() => setRunning(true)} disabled={running}>
                        ▶ Start
                    </button>
                    <button className="ctrl-btn stop" onClick={() => setRunning(false)} disabled={!running}>
                        ■ Stop
                    </button>
                    <button className="ctrl-btn clear" onClick={handleClear}>
                        ✕ Clear
                    </button>
                </div>

                {/* History Table */}
                <Card title="Monitoring History" icon="📋">
                    <div className="table-wrap">
                        <table className="history-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Pulse</th>
                                    <th>Temp</th>
                                    <th>Prediction</th>
                                    <th>Status</th>
                                    <th>Model</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="table-empty">No data yet — press Start</td>
                                    </tr>
                                ) : (
                                    history.map((row, i) => {
                                        const st = getStatusStyle(row.status);
                                        return (
                                            <tr key={i}>
                                                <td className="muted">{i + 1}</td>
                                                <td>{row.pulse}</td>
                                                <td>{row.temperature} °C</td>
                                                <td className="capitalize">{row.prediction}</td>
                                                <td>
                                                    <span
                                                        className="status-badge small"
                                                        style={{
                                                            color: st.color,
                                                            background: st.bg,
                                                            border: `1px solid ${st.border}`,
                                                        }}
                                                    >
                                                        {row.status}
                                                    </span>
                                                </td>
                                                <td className="muted">{MODEL_LABELS[row.model_used] || row.model_used}</td>
                                            </tr>
                                        );
                                    })
                                )}
                                <tr ref={tableEndRef} />
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>
        </div>
    );
}
