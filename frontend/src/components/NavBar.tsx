import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ThemeToggle from "./ThemeToggle";

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <nav className="nav-bar">
      <Link to={user ? "/submit" : "/login"} className="nav-brand">
        <span className="nav-brand-name">PRGI Title Verification</span>
        <span className="nav-brand-tagline">AI-Powered Pre-Screening</span>
      </Link>
      {user && (
        <div className="nav-links">
          <Link to="/submit">Submit</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/my-applications">My Applications</Link>
          {user.is_admin && <Link to="/admin">Admin</Link>}
          <Link to="/profile">Profile</Link>
          <span className="nav-email">{user.email}</span>
          <ThemeToggle />
          <button type="button" className="secondary-button nav-logout" onClick={handleLogout}>
            Log Out
          </button>
        </div>
      )}
      {!user && <ThemeToggle />}
    </nav>
  );
}
