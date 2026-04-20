import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { HiPlus, HiOutlineRefresh, HiOutlineTrash, HiOutlineChevronRight } from "react-icons/hi";
import Navbar from "../components/Navbar";
import api from "../api";
import "./Dashboard.css";

const BREEDS = [
    "Thoroughbred", "Arabian", "Quarter Horse", "Appaloosa",
    "Morgan", "Paint Horse", "Friesian", "Clydesdale",
    "Mustang", "Andalusian", "Warmblood", "Standardbred",
    "Shetland Pony", "Percheron", "Hanoverian", "Other"
];

const COLORS = [
    "Bay", "Chestnut", "Black", "Gray", "Palomino",
    "Buckskin", "Roan", "Pinto", "White", "Dun", "Other"
];

function getStatusClass(status) {
    if (!status) return "status-unknown";
    const s = status.toLowerCase();
    if (s === "stable") return "status-stable";
    if (s === "critical") return "status-critical";
    if (s === "danger") return "status-danger";
    return "status-unknown";
}

function timeAgo(dateStr) {
    if (!dateStr) return "Never";
    const d = new Date(dateStr);
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
}

export default function Dashboard() {
    const navigate = useNavigate();
    const [horses, setHorses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [monitoringId, setMonitoringId] = useState(null);
    const [form, setForm] = useState({
        name: "", breed: "Thoroughbred", age: "", weight_kg: "", color: "Bay", notes: ""
    });
    const [formError, setFormError] = useState("");
    const [submitLoading, setSubmitLoading] = useState(false);

    const fetchHorses = async () => {
        try {
            const data = await api.get("/api/horses");
            setHorses(data);
        } catch (err) {
            console.error("Failed to fetch horses:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchHorses(); }, []);

    const handleAddHorse = async (e) => {
        e.preventDefault();
        setFormError("");
        setSubmitLoading(true);
        try {
            await api.post("/api/horses", {
                name: form.name,
                breed: form.breed,
                age: parseInt(form.age),
                weight_kg: parseFloat(form.weight_kg),
                color: form.color,
                notes: form.notes,
            });
            setShowModal(false);
            setForm({ name: "", breed: "Thoroughbred", age: "", weight_kg: "", color: "Bay", notes: "" });
            fetchHorses();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSubmitLoading(false);
        }
    };

    const handleQuickMonitor = async (horseId) => {
        setMonitoringId(horseId);
        try {
            await api.post(`/api/horses/${horseId}/monitor?model=random_forest`);
            fetchHorses();
        } catch (err) {
            console.error("Monitor error:", err);
        } finally {
            setMonitoringId(null);
        }
    };

    const handleDelete = async (horseId) => {
        if (!confirm("Are you sure you want to remove this horse?")) return;
        try {
            await api.del(`/api/horses/${horseId}`);
            fetchHorses();
        } catch (err) {
            console.error("Delete error:", err);
        }
    };

    // Stats
    const total = horses.length;
    const stable = horses.filter(h => h.health_status === "stable").length;
    const critical = horses.filter(h => h.health_status === "critical").length;
    const danger = horses.filter(h => h.health_status === "danger").length;

    return (
        <div className="dashboard-page">
            <Navbar />

            <div className="page-container">
                <div className="page-header animate-in">
                    <div>
                        <h1 className="page-title">My Horses</h1>
                        <p className="page-subtitle">Manage and monitor your horses' health</p>
                    </div>
                    <button
                        className="btn-accent btn-icon"
                        onClick={() => setShowModal(true)}
                        id="add-horse-btn"
                    >
                        <HiPlus size={16} /> Add Horse
                    </button>
                </div>

                {/* Stat cards */}
                <div className="stats-row animate-in">
                    <div className="stat-card">
                        <div className="stat-label">Total Horses</div>
                        <div className="stat-value accent">{total}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">Stable</div>
                        <div className="stat-value green">{stable}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">Critical</div>
                        <div className="stat-value amber">{critical}</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-label">At Risk</div>
                        <div className="stat-value red">{danger}</div>
                    </div>
                </div>

                {/* Horse grid */}
                {loading ? (
                    <div className="empty-state">
                        <p>Loading horses…</p>
                    </div>
                ) : horses.length === 0 ? (
                    <div className="empty-state glass-card animate-in">
                        <div className="empty-icon">🐴</div>
                        <h3>No horses yet</h3>
                        <p>Add your first horse to start monitoring their health with AI-powered predictions.</p>
                        <button
                            className="btn-accent btn-icon"
                            onClick={() => setShowModal(true)}
                        >
                            <HiPlus size={16} /> Add Your First Horse
                        </button>
                    </div>
                ) : (
                    <div className="cards-grid animate-in">
                        {horses.map((horse) => (
                            <div className="horse-card glass-card" key={horse.id}>
                                <div className="horse-card-header">
                                    <div className="horse-card-info">
                                        <div className="horse-card-id">{horse.horse_id}</div>
                                        <h3 className="horse-card-name">{horse.name}</h3>
                                        <div className="horse-card-meta">
                                            {horse.breed} · {horse.age}yo · {horse.weight_kg}kg
                                        </div>
                                    </div>
                                    <span className={`status-badge ${getStatusClass(horse.health_status)}`}>
                                        {horse.health_status || "unknown"}
                                    </span>
                                </div>

                                <div className="horse-card-footer">
                                    <span className="horse-card-checked">
                                        {timeAgo(horse.last_checked)}
                                    </span>
                                    <div className="horse-card-actions">
                                        <button
                                            className="btn-action monitor"
                                            onClick={(e) => { e.stopPropagation(); handleQuickMonitor(horse.horse_id); }}
                                            disabled={monitoringId === horse.horse_id}
                                            title="Quick Monitor"
                                        >
                                            <HiOutlineRefresh size={15} className={monitoringId === horse.horse_id ? "spin" : ""} />
                                        </button>
                                        <button
                                            className="btn-action delete"
                                            onClick={(e) => { e.stopPropagation(); handleDelete(horse.horse_id); }}
                                            title="Delete"
                                        >
                                            <HiOutlineTrash size={15} />
                                        </button>
                                        <button
                                            className="btn-action detail"
                                            onClick={() => navigate(`/horses/${horse.horse_id}`)}
                                            title="View Details"
                                        >
                                            <HiOutlineChevronRight size={15} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Add Horse Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Add New Horse</h2>
                            <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
                        </div>

                        {formError && <div className="error-banner">{formError}</div>}

                        <form onSubmit={handleAddHorse} id="add-horse-form">
                            <div className="form-group">
                                <label className="form-label">Name</label>
                                <input
                                    className="form-input"
                                    id="horse-name"
                                    type="text"
                                    placeholder="e.g. Thunder"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Breed</label>
                                    <select
                                        className="form-input"
                                        id="horse-breed"
                                        value={form.breed}
                                        onChange={(e) => setForm({ ...form, breed: e.target.value })}
                                    >
                                        {BREEDS.map(b => <option key={b} value={b}>{b}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Color</label>
                                    <select
                                        className="form-input"
                                        id="horse-color"
                                        value={form.color}
                                        onChange={(e) => setForm({ ...form, color: e.target.value })}
                                    >
                                        {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">Age (years)</label>
                                    <input
                                        className="form-input"
                                        id="horse-age"
                                        type="number"
                                        min="0"
                                        max="50"
                                        placeholder="5"
                                        value={form.age}
                                        onChange={(e) => setForm({ ...form, age: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Weight (kg)</label>
                                    <input
                                        className="form-input"
                                        id="horse-weight"
                                        type="number"
                                        min="50"
                                        max="1500"
                                        step="0.1"
                                        placeholder="480"
                                        value={form.weight_kg}
                                        onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Notes (optional)</label>
                                <input
                                    className="form-input"
                                    id="horse-notes"
                                    type="text"
                                    placeholder="Any additional notes…"
                                    value={form.notes}
                                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                />
                            </div>

                            <div className="modal-actions">
                                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn-accent btn-icon" disabled={submitLoading}>
                                    <HiPlus size={16} />
                                    {submitLoading ? "Adding…" : "Add Horse"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
