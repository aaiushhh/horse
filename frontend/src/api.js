/**
 * Centralized API client — auto-attaches JWT, handles 401 redirects.
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

class ApiClient {
    constructor() {
        this.base = API_BASE;
    }

    _headers(json = true) {
        const h = {};
        const token = localStorage.getItem("token");
        if (token) h["Authorization"] = `Bearer ${token}`;
        if (json) h["Content-Type"] = "application/json";
        return h;
    }

    async _request(method, path, body = null) {
        const opts = {
            method,
            headers: this._headers(!!body),
        };
        if (body) opts.body = JSON.stringify(body);

        const res = await fetch(`${this.base}${path}`, opts);

        if (res.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("username");
            localStorage.removeItem("user_id");
            window.location.href = "/login";
            throw new Error("Unauthorized");
        }

        if (res.status === 204) return null;

        const data = await res.json();
        if (!res.ok) {
            const msg =
                data.detail?.map?.((e) => e.msg).join(", ") ||
                data.detail ||
                "Request failed";
            throw new Error(msg);
        }
        return data;
    }

    get(path) { return this._request("GET", path); }
    post(path, body) { return this._request("POST", path, body); }
    put(path, body) { return this._request("PUT", path, body); }
    del(path) { return this._request("DELETE", path); }
}

const api = new ApiClient();
export default api;

// ── Auth (no token needed) ──────────────────────────────

export async function loginUser(email, password) {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.detail || "Login failed");
    }
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("username", data.username);
    localStorage.setItem("user_id", data.user_id);
    return data;
}

export async function signupUser(username, email, password, confirm_password) {
    const res = await fetch(`${API_BASE}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password, confirm_password }),
    });
    const data = await res.json();
    if (!res.ok) {
        const msg =
            data.detail?.map?.((e) => e.msg).join(", ") ||
            data.detail ||
            "Signup failed";
        throw new Error(msg);
    }
    return data;
}

export function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    localStorage.removeItem("user_id");
    window.location.href = "/login";
}

export function isAuthenticated() {
    return !!localStorage.getItem("token");
}
