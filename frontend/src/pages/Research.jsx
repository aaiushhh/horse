import { useState, useEffect } from "react";
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { HiOutlineBeaker, HiOutlineRefresh } from "react-icons/hi";
import Navbar from "../components/Navbar";
import api from "../api";
import "./Research.css";

const CHART_COLORS = ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6"];
const TOOLTIP_STYLE = {
    background: "#111827",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    color: "#f1f5f9",
    fontSize: "12px",
};

const MODEL_LABELS = {
    random_forest: "Random Forest",
    logistic_regression: "Logistic Reg.",
    svm: "SVM",
};

export default function Research() {
    const [stats, setStats] = useState(null);
    const [models, setModels] = useState([]);
    const [features, setFeatures] = useState([]);
    const [distribution, setDistribution] = useState(null);
    const [generated, setGenerated] = useState(null);
    const [genModel, setGenModel] = useState("random_forest");
    const [genLoading, setGenLoading] = useState(false);
    const [customPulse, setCustomPulse] = useState("80");
    const [customTemp, setCustomTemp] = useState("38.5");
    const [customModel, setCustomModel] = useState("random_forest");
    const [customResult, setCustomResult] = useState(null);
    const [customLoading, setCustomLoading] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            api.get("/api/analysis/stats"),
            api.get("/api/analysis/models"),
            api.get("/api/analysis/feature-importance"),
            api.get("/api/analysis/distribution"),
        ]).then(([statsData, modelsData, featData, distData]) => {
            setStats(statsData);
            setModels(modelsData);
            setFeatures(featData.slice(0, 12));
            setDistribution(distData);
        }).catch(console.error)
          .finally(() => setLoading(false));
    }, []);

    const handleGenerate = async () => {
        setGenLoading(true);
        try {
            const data = await api.post(`/api/analysis/generate?model=${genModel}`);
            setGenerated(data);
        } catch (err) {
            console.error(err);
        } finally {
            setGenLoading(false);
        }
    };

    const handleCustomPredict = async () => {
        setCustomLoading(true);
        try {
            const data = await api.post(
                `/api/analysis/predict?pulse=${customPulse}&temperature=${customTemp}&model=${customModel}`
            );
            setCustomResult(data);
        } catch (err) {
            console.error(err);
        } finally {
            setCustomLoading(false);
        }
    };

    // Prepare chart data
    const pieOriginal = distribution
        ? Object.entries(distribution.original).map(([name, value]) => ({ name, value }))
        : [];
    const pieSmote = distribution
        ? Object.entries(distribution.smote).map(([name, value]) => ({ name, value }))
        : [];

    const modelCompareData = models.map(m => ({
        name: MODEL_LABELS[m.model_name] || m.model_name,
        Original: m.accuracy_original,
        SMOTE: m.accuracy_smote,
    }));

    const featureData = features.map(f => ({
        name: f.feature.length > 15 ? f.feature.slice(0, 14) + "…" : f.feature,
        fullName: f.feature,
        importance: +(f.importance * 100).toFixed(1),
    }));

    function getStatusClass(status) {
        if (!status) return "status-unknown";
        const s = status.toLowerCase();
        if (s === "stable") return "status-stable";
        if (s === "critical") return "status-critical";
        if (s === "danger") return "status-danger";
        return "status-unknown";
    }

    if (loading) {
        return (
            <div className="dashboard-page">
                <Navbar />
                <div className="page-container">
                    <p style={{ color: "var(--text-muted)" }}>Loading research data…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="dashboard-page">
            <Navbar />

            <div className="page-container">
                <div className="page-header animate-in">
                    <div>
                        <h1 className="page-title">Research & Analysis</h1>
                        <p className="page-subtitle">
                            Dataset insights, SMOTE augmentation results, and ML model comparisons
                        </p>
                    </div>
                </div>

                {/* Dataset stats */}
                {stats && (
                    <div className="stats-row animate-in">
                        <div className="stat-card">
                            <div className="stat-label">Original Records</div>
                            <div className="stat-value">{stats.original_count}</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-label">After SMOTE</div>
                            <div className="stat-value accent">{stats.smote_count}</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-label">Augmentation</div>
                            <div className="stat-value green">
                                {Math.round(((stats.smote_count - stats.original_count) / stats.original_count) * 100)}%
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-label">Models Trained</div>
                            <div className="stat-value">{models.length}</div>
                        </div>
                    </div>
                )}

                {/* Distribution + Model Comparison */}
                <div className="research-grid animate-in">
                    {/* Pie charts */}
                    <div className="glass-card">
                        <div className="glass-card-title">📊 Outcome Distribution</div>
                        <div className="pie-row">
                            <div className="pie-section">
                                <h4 className="pie-label">Original (299)</h4>
                                <ResponsiveContainer width="100%" height={200}>
                                    <PieChart>
                                        <Pie
                                            data={pieOriginal}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={45}
                                            outerRadius={75}
                                            dataKey="value"
                                            paddingAngle={3}
                                        >
                                            {pieOriginal.map((_, i) => (
                                                <Cell key={i} fill={CHART_COLORS[i]} />
                                            ))}
                                        </Pie>
                                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                                        <Legend
                                            iconSize={8}
                                            wrapperStyle={{ fontSize: "11px", color: "#94a3b8" }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="pie-section">
                                <h4 className="pie-label">SMOTE Enhanced</h4>
                                <ResponsiveContainer width="100%" height={200}>
                                    <PieChart>
                                        <Pie
                                            data={pieSmote}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={45}
                                            outerRadius={75}
                                            dataKey="value"
                                            paddingAngle={3}
                                        >
                                            {pieSmote.map((_, i) => (
                                                <Cell key={i} fill={CHART_COLORS[i]} />
                                            ))}
                                        </Pie>
                                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                                        <Legend
                                            iconSize={8}
                                            wrapperStyle={{ fontSize: "11px", color: "#94a3b8" }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Model comparison */}
                    <div className="glass-card">
                        <div className="glass-card-title">🤖 Model Accuracy Comparison</div>
                        <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={modelCompareData} barGap={4}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                                <YAxis stroke="#64748b" fontSize={11} domain={[50, 100]} />
                                <Tooltip contentStyle={TOOLTIP_STYLE} />
                                <Legend iconSize={10} wrapperStyle={{ fontSize: "11px", color: "#94a3b8" }} />
                                <Bar dataKey="Original" fill="#64748b" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="SMOTE" fill="#10b981" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Feature Importance */}
                <div className="glass-card animate-in" style={{ marginBottom: 20 }}>
                    <div className="glass-card-title">🏆 Feature Importance (Random Forest)</div>
                    <ResponsiveContainer width="100%" height={Math.max(300, featureData.length * 28)}>
                        <BarChart data={featureData} layout="vertical" margin={{ left: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                            <XAxis type="number" stroke="#64748b" fontSize={11} />
                            <YAxis
                                dataKey="name"
                                type="category"
                                stroke="#64748b"
                                fontSize={11}
                                width={120}
                                tick={{ fill: "#94a3b8" }}
                            />
                            <Tooltip
                                contentStyle={TOOLTIP_STYLE}
                                formatter={(value, name, props) => [
                                    `${value}%`,
                                    props.payload.fullName,
                                ]}
                            />
                            <Bar dataKey="importance" fill="#06b6d4" radius={[0, 4, 4, 0]}>
                                {featureData.map((_, i) => (
                                    <Cell
                                        key={i}
                                        fill={i === 0 ? "#10b981" : i < 3 ? "#06b6d4" : "#3b82f6"}
                                        opacity={1 - i * 0.05}
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                {/* Interactive Tools */}
                <div className="research-grid animate-in">
                    {/* Random Generator */}
                    <div className="glass-card">
                        <div className="glass-card-title">🎲 Random Data Generator</div>
                        <p className="tool-desc">
                            Generate random horse vitals and get an instant ML prediction.
                        </p>
                        <div className="tool-controls">
                            <select
                                className="form-input"
                                value={genModel}
                                onChange={(e) => setGenModel(e.target.value)}
                            >
                                {Object.entries(MODEL_LABELS).map(([k, v]) => (
                                    <option key={k} value={k}>{v}</option>
                                ))}
                            </select>
                            <button
                                className="btn-accent btn-icon"
                                onClick={handleGenerate}
                                disabled={genLoading}
                            >
                                <HiOutlineRefresh size={14} className={genLoading ? "spin" : ""} />
                                {genLoading ? "Generating…" : "Generate"}
                            </button>
                        </div>
                        {generated && (
                            <div className="gen-result">
                                <div className="gen-row">
                                    <span>Pulse:</span>
                                    <strong>{generated.pulse} bpm</strong>
                                </div>
                                <div className="gen-row">
                                    <span>Temperature:</span>
                                    <strong>{generated.temperature} °C</strong>
                                </div>
                                <div className="gen-row">
                                    <span>Prediction:</span>
                                    <strong style={{ textTransform: "capitalize" }}>{generated.prediction}</strong>
                                </div>
                                <div className="gen-row">
                                    <span>Status:</span>
                                    <span className={`status-badge ${getStatusClass(generated.status)}`}>
                                        {generated.status}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Custom Predictor */}
                    <div className="glass-card">
                        <div className="glass-card-title">🔬 Custom Prediction</div>
                        <p className="tool-desc">
                            Enter custom vitals to predict a horse's outcome.
                        </p>
                        <div className="custom-inputs">
                            <div className="form-group">
                                <label className="form-label">Pulse (bpm)</label>
                                <input
                                    className="form-input"
                                    type="number"
                                    min="20"
                                    max="200"
                                    value={customPulse}
                                    onChange={(e) => setCustomPulse(e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Temperature (°C)</label>
                                <input
                                    className="form-input"
                                    type="number"
                                    min="35"
                                    max="43"
                                    step="0.1"
                                    value={customTemp}
                                    onChange={(e) => setCustomTemp(e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Model</label>
                                <select
                                    className="form-input"
                                    value={customModel}
                                    onChange={(e) => setCustomModel(e.target.value)}
                                >
                                    {Object.entries(MODEL_LABELS).map(([k, v]) => (
                                        <option key={k} value={k}>{v}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <button
                            className="btn-accent btn-icon"
                            onClick={handleCustomPredict}
                            disabled={customLoading}
                            style={{ marginTop: 12 }}
                        >
                            <HiOutlineBeaker size={14} />
                            {customLoading ? "Predicting…" : "Predict"}
                        </button>
                        {customResult && (
                            <div className="gen-result">
                                <div className="gen-row">
                                    <span>Prediction:</span>
                                    <strong style={{ textTransform: "capitalize" }}>{customResult.prediction}</strong>
                                </div>
                                <div className="gen-row">
                                    <span>Status:</span>
                                    <span className={`status-badge ${getStatusClass(customResult.status)}`}>
                                        {customResult.status}
                                    </span>
                                </div>
                                <div className="gen-row">
                                    <span>Accuracy:</span>
                                    <strong style={{ color: "var(--accent)" }}>{customResult.accuracy}%</strong>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
