import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API = "http://localhost:8000";

function validatePassword(pw) {
    const errors = [];
    if (pw.length < 8) errors.push("At least 8 characters");
    if (!/[A-Z]/.test(pw)) errors.push("1 uppercase letter");
    if (!/\d/.test(pw)) errors.push("1 number");
    return errors;
}

export default function Signup() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        username: "",
        email: "",
        password: "",
        confirmPassword: "",
    });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const set = (field) => (e) =>
        setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const pwErrors = validatePassword(form.password);
    const usernameOk = form.username.trim().length >= 3;
    const passwordsMatch =
        form.confirmPassword.length > 0 &&
        form.password === form.confirmPassword;
    const isValid =
        usernameOk &&
        form.email.includes("@") &&
        pwErrors.length === 0 &&
        passwordsMatch;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const res = await fetch(`${API}/signup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: form.username,
                    email: form.email,
                    password: form.password,
                    confirm_password: form.confirmPassword,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                const msg =
                    data.detail?.map?.((e) => e.msg).join(", ") ||
                    data.detail ||
                    "Signup failed";
                setError(msg);
            } else {
                setSuccess("Account created! Redirecting to login…");
                setTimeout(() => navigate("/login"), 1500);
            }
        } catch {
            setError("Unable to connect to server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <span className="auth-logo">🐎</span>
                <h1 className="auth-title">Create account</h1>
                <p className="auth-subtitle">Join Horse Survival Monitor</p>

                {error && <div className="error-banner">{error}</div>}
                {success && <div className="success-banner">{success}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Username</label>
                        <input
                            className={`form-input ${form.username.length > 0 && !usernameOk ? "error" : ""
                                }`}
                            type="text"
                            placeholder="atleast 3 characters"
                            value={form.username}
                            onChange={set("username")}
                            required
                            autoFocus
                        />
                        {form.username.length > 0 && !usernameOk && (
                            <span className="form-hint error-hint">
                                Username must be at least 3 characters
                            </span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            className="form-input"
                            type="email"
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={set("email")}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Password</label>
                        <input
                            className={`form-input ${form.password.length > 0 && pwErrors.length > 0 ? "error" : ""
                                }`}
                            type="password"
                            placeholder="••••••••"
                            value={form.password}
                            onChange={set("password")}
                            required
                        />
                        {form.password.length > 0 && pwErrors.length > 0 && (
                            <span className="form-hint error-hint">
                                Needs: {pwErrors.join(", ")}
                            </span>
                        )}
                        {form.password.length > 0 && pwErrors.length === 0 && (
                            <span className="form-hint success-hint">✓ Strong password</span>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">Confirm Password</label>
                        <input
                            className={`form-input ${form.confirmPassword.length > 0 && !passwordsMatch
                                    ? "error"
                                    : ""
                                }`}
                            type="password"
                            placeholder="••••••••"
                            value={form.confirmPassword}
                            onChange={set("confirmPassword")}
                            required
                        />
                        {form.confirmPassword.length > 0 && !passwordsMatch && (
                            <span className="form-hint error-hint">Passwords do not match</span>
                        )}
                        {passwordsMatch && (
                            <span className="form-hint success-hint">✓ Passwords match</span>
                        )}
                    </div>

                    <button className="btn-primary" type="submit" disabled={!isValid || loading}>
                        {loading ? "Creating account…" : "Create Account"}
                    </button>
                </form>

                <div className="auth-footer">
                    Already have an account?&nbsp;
                    <Link to="/login">Sign in</Link>
                </div>
            </div>
        </div>
    );
}
