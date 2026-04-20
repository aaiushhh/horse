import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Area, AreaChart
} from "recharts";
import { HiArrowLeft, HiOutlinePencil, HiOutlineTrash } from "react-icons/hi";
import Navbar from "../components/Navbar";
import api from "../api";
import "./HorseDetail.css";

const MODEL_LABELS = {
    random_forest: "Random Forest",
    logistic_regression: "Logistic Regression",
    svm: "SVM",
};

function getStatusClass(status) {
    if (!status) return "status-unknown";
    const s = status.toLowerCase();
    if (s === "stable") return "status-stable";
    if (s === "critical") return "status-critical";
    if (s === "danger") return "status-danger";
    return "status-unknown";
}

export default function HorseDetail() {
    const { horseId } = useParams();
    const navigate = useNavigate();
    const [horse, setHorse] = useState(null);
    const [history, setHistory] = useState([]);
    const [latest, setLatest] = useState(null);
    const [running, setRunning] = useState(false);
    const [selectedModel, setSelectedModel] = useState("random_forest");
    const [loading, setLoading] = useState(true);
    const [editModal, setEditModal] = useState(false);
    const [editForm, setEditForm] = useState({});
    const intervalRef = useRef(null);

    const fetchHorse = async () => {
        try {
            const data = await api.get(`/api/horses/${horseId}`);
            setHorse(data);
        } catch {
            navigate("/dashboard");
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        try {
            const data = await api.get(`/api/horses/${horseId}/history?limit=100`);
            setHistory(data);
            if (data.length > 0) setLatest(data[data.length - 1]);
        } catch (err) {
            console.error("History error:", err);
        }
    };

    useEffect(() => {
        fetchHorse();
        fetchHistory();
    }, [horseId]);

    // Polling
    useEffect(() => {
        if (running) {
            const poll = async () => {
                try {
                    const data = await api.post(
                        `/api/horses/${horseId}/monitor?model=${selectedModel}`
                    );
                    setLatest(data);
                    setHistory(prev => [...prev, data]);
                    fetchHorse(); // refresh status
                } catch (err) {
                    console.error("Monitor error:", err);
                    setRunning(false);
                }
            };
            poll();
            intervalRef.current = setInterval(poll, 2500);
        } else {
            clearInterval(intervalRef.current);
        }
        return () => clearInterval(intervalRef.current);
    }, [running, selectedModel, horseId]);

    const handleDelete = async () => {
        if (!confirm("Permanently delete this horse and all monitoring data?")) return;
        try {
            await api.del(`/api/horses/${horseId}`);
            navigate("/dashboard");
        } catch (err) {
            console.error("Delete error:", err);
        }
    };

    const handleEdit = async (e) => {
        e.preventDefault();
        try {
            const updates = {};
            if (editForm.name) updates.name = editForm.name;
            if (editForm.age) updates.age = parseInt(editForm.age);
            if (editForm.weight_kg) updates.weight_kg = parseFloat(editForm.weight_kg);
            if (editForm.notes !== undefined) updates.notes = editForm.notes;
            await api.put(`/api/horses/${horseId}`, updates);
            setEditModal(false);
            fetchHorse();
        } catch (err) {
            console.error("Update error:", err);
        }
    };

    const openEdit = () => {
        if (!horse) return;
        setEditForm({
            name: horse.name,
            age: String(horse.age),
            weight_kg: String(horse.weight_kg),
            notes: horse.notes || "",
        });
        setEditModal(true);
    };

    const chartData = history.map((h, i) => ({
        index: i + 1,
        pulse: h.pulse,
        temperature: h.temperature,
    }));

    if (loading) {
        return (
            <div className="dashboard-page">
                <Navbar />
                <div className="page-container"><p style={{ color: "var(--text-muted)" }}>Loading…</p></div>
            </div>
        );
    }

    if (!horse) return null;

    return (
        <div className="dashboard-page">
            <Navbar />

            <div className="page-container">
                {/* Back + Header */}
                <div className="detail-header animate-in">
                    <button className="btn-back" onClick={() => navigate("/dashboard")}>
                        <HiArrowLeft size={16} /> Back
                    </button>
                    <div className="detail-info">
                        <span className="horse-card-id">{horse.horse_id}</span>
                        <h1 className="page-title">{horse.name}</h1>
                        <p className="horse-meta-detail">
                            {horse.breed} · {horse.age} years · {horse.weight_kg} kg · {horse.color}
                        </p>
                        {horse.notes && <p className="horse-notes">{horse.notes}</p>}
                    </div>
                    <div className="detail-actions">
                        <span className={`status-badge ${getStatusClass(horse.health_status)}`}>
                            {horse.health_status || "unknown"}
                        </span>
                        <button className="btn-action detail" onClick={openEdit} title="Edit">
                            <HiOutlinePencil size={16} />
                        </button>
                        <button className="btn-action delete" onClick={handleDelete} title="Delete">
                            <HiOutlineTrash size={16} />
                        </button>
                    </div>
                </div>

                {/* Controls */}
                <div className="monitor-controls glass-card animate-in">
                    <div className="control-row">
                        <div className="control-group">
                            <label className="form-label">ML Model</label>
                            <select
                                className="form-input"
                                value={selectedModel}
                                onChange={(e) => setSelectedModel(e.target.value)}
                                id="model-select"
                            >
                                {Object.entries(MODEL_LABELS).map(([k, v]) => (
                                    <option key={k} value={k}>{v}</option>
                                ))}
                            </select>
                        </div>
                        <div className="control-buttons">
                            <button
                                className="btn-accent btn-icon"
                                onClick={() => setRunning(true)}
                                disabled={running}
                                id="start-monitor"
                            >
                                ▶ Start
                            </button>
                            <button
                                className="btn-danger btn-icon"
                                onClick={() => setRunning(false)}
                                disabled={!running}
                                id="stop-monitor"
                            >
                                ■ Stop
                            </button>
                            <button
                                className="btn-secondary"
                                onClick={() => { setHistory([]); setLatest(null); }}
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    {/* Live readings */}
                    {latest && (
                        <div className="live-readings">
                            <div className="reading-item">
                                <span className="reading-label">Pulse</span>
                                <span className="reading-value">{latest.pulse} <small>bpm</small></span>
                            </div>
                            <div className="reading-item">
                                <span className="reading-label">Temp</span>
                                <span className="reading-value">{latest.temperature} <small>°C</small></span>
                            </div>
                            <div className="reading-item">
                                <span className="reading-label">Prediction</span>
                                <span className="reading-value capitalize">{latest.prediction}</span>
                            </div>
                            <div className="reading-item">
                                <span className="reading-label">Status</span>
                                <span className={`status-badge ${getStatusClass(latest.status)}`}>
                                    {latest.status}
                                </span>
                            </div>
                            <div className="reading-item">
                                <span className="reading-label">Accuracy</span>
                                <span className="reading-value accent">{latest.accuracy}%</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Charts */}
                {chartData.length > 0 && (
                    <div className="charts-row animate-in">
                        <div className="glass-card chart-card">
                            <div className="glass-card-title">💓 Pulse Trend</div>
                            <ResponsiveContainer width="100%" height={200}>
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="pulseGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis dataKey="index" stroke="#64748b" fontSize={11} />
                                    <YAxis stroke="#64748b" fontSize={11} />
                                    <Tooltip
                                        contentStyle={{
                                            background: "#111827",
                                            border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "8px",
                                            color: "#f1f5f9",
                                            fontSize: "12px"
                                        }}
                                    />
                                    <Area type="monotone" dataKey="pulse" stroke="#10b981" fill="url(#pulseGrad)" strokeWidth={2} dot={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="glass-card chart-card">
                            <div className="glass-card-title">🌡️ Temperature Trend</div>
                            <ResponsiveContainer width="100%" height={200}>
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
                                            <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis dataKey="index" stroke="#64748b" fontSize={11} />
                                    <YAxis stroke="#64748b" fontSize={11} domain={["auto", "auto"]} />
                                    <Tooltip
                                        contentStyle={{
                                            background: "#111827",
                                            border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "8px",
                                            color: "#f1f5f9",
                                            fontSize: "12px"
                                        }}
                                    />
                                    <Area type="monotone" dataKey="temperature" stroke="#06b6d4" fill="url(#tempGrad)" strokeWidth={2} dot={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* History Table */}
                <div className="glass-card animate-in">
                    <div className="glass-card-title">📋 Monitoring History</div>
                    <div className="table-wrap">
                        <table className="data-table">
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
                                        <td colSpan={6} style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                                            No monitoring data yet — press Start
                                        </td>
                                    </tr>
                                ) : (
                                    history.map((row, i) => (
                                        <tr key={i}>
                                            <td style={{ color: "var(--text-muted)" }}>{i + 1}</td>
                                            <td>{row.pulse} bpm</td>
                                            <td>{row.temperature} °C</td>
                                            <td style={{ textTransform: "capitalize" }}>{row.prediction}</td>
                                            <td>
                                                <span className={`status-badge ${getStatusClass(row.status)}`}>
                                                    {row.status}
                                                </span>
                                            </td>
                                            <td style={{ color: "var(--text-muted)" }}>
                                                {MODEL_LABELS[row.model_used] || row.model_used}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {editModal && (
                <div className="modal-overlay" onClick={() => setEditModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Edit Horse</h2>
                            <button className="modal-close" onClick={() => setEditModal(false)}>×</button>
                        </div>
                        <form onSubmit={handleEdit}>
                            <div className="form-group">
                                <label className="form-label">Name</label>
                                <input
                                    className="form-input"
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Age</label>
                                    <input
                                        className="form-input"
                                        type="number"
                                        value={editForm.age}
                                        onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Weight (kg)</label>
                                    <input
                                        className="form-input"
                                        type="number"
                                        step="0.1"
                                        value={editForm.weight_kg}
                                        onChange={(e) => setEditForm({ ...editForm, weight_kg: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Notes</label>
                                <input
                                    className="form-input"
                                    value={editForm.notes}
                                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setEditModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn-accent">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
