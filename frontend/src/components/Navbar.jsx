import "./Navbar.css";

const MODEL_LABELS = {
    random_forest: "Random Forest",
    logistic_regression: "Logistic Regression",
    svm: "SVM",
};

export default function Navbar({ selectedModel, onModelChange, onLogout, username }) {
    return (
        <nav className="navbar">
            <div className="navbar-brand">
                <span className="navbar-icon">🐎</span>
                <span className="navbar-title">Horse Survival Monitor</span>
            </div>

            <div className="navbar-center">
                <span className="navbar-link active">Dashboard</span>
            </div>

            <div className="navbar-right">
                <div className="model-selector-wrap">
                    <select
                        className="model-select"
                        value={selectedModel}
                        onChange={(e) => onModelChange(e.target.value)}
                    >
                        {Object.entries(MODEL_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>

                {username && (
                    <span className="navbar-user">Hi, {username}</span>
                )}

                <button className="logout-btn" onClick={onLogout}>
                    Logout
                </button>
            </div>
        </nav>
    );
}
