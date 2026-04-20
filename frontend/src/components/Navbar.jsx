import { NavLink, useNavigate } from "react-router-dom";
import { logout } from "../api";
import { HiOutlineLogout } from "react-icons/hi";
import "./Navbar.css";

export default function Navbar() {
    const navigate = useNavigate();
    const username = localStorage.getItem("username") || "";

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    const initial = username ? username.charAt(0).toUpperCase() : "U";

    return (
        <nav className="navbar" id="main-nav">
            <div className="navbar-brand">
                <span className="navbar-icon">🐎</span>
                <span className="navbar-title">EquiWatch</span>
            </div>

            <div className="navbar-center">
                <NavLink
                    to="/dashboard"
                    className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }
                >
                    Dashboard
                </NavLink>
                <NavLink
                    to="/research"
                    className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }
                >
                    Research
                </NavLink>
            </div>

            <div className="navbar-right">
                <div className="user-chip">
                    <span className="user-avatar">{initial}</span>
                    <span className="user-name">{username}</span>
                </div>
                <button
                    className="logout-btn"
                    onClick={handleLogout}
                    title="Logout"
                    id="logout-btn"
                >
                    <HiOutlineLogout size={18} />
                </button>
            </div>
        </nav>
    );
}
