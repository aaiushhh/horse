import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "../api";

export default function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await loginUser(email, password);
            navigate("/dashboard");
        } catch (err) {
            setError(err.message || "Unable to connect to server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="animated-bg">
                <div className="orb"></div>
                <div className="orb"></div>
                <div className="orb"></div>
            </div>

            <div className="auth-card">
                <span className="auth-logo">🐎</span>
                <h1 className="auth-title">Welcome back</h1>
                <p className="auth-subtitle">Sign in to EquiWatch Management System</p>

                {error && <div className="error-banner" id="login-error">{error}</div>}

                <form onSubmit={handleSubmit} id="login-form">
                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            className="form-input"
                            id="login-email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            autoFocus
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            className="form-input"
                            id="login-password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button
                        className="btn-primary"
                        type="submit"
                        disabled={loading}
                        id="login-submit"
                    >
                        {loading ? "Signing in…" : "Sign In"}
                    </button>
                </form>

                <div className="auth-footer">
                    Don&apos;t have an account?&nbsp;
                    <Link to="/signup">Create one</Link>
                </div>
            </div>
        </div>
    );
}
