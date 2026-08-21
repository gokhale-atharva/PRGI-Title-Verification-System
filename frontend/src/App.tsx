import { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import EmailVerificationBanner from "./components/EmailVerificationBanner";
import NavBar from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Admin from "./pages/Admin";
import Dashboard from "./pages/Dashboard";
import ForgotPassword from "./pages/ForgotPassword";
import Login from "./pages/Login";
import MyApplications from "./pages/MyApplications";
import Profile from "./pages/Profile";
import Results from "./pages/Results";
import Signup from "./pages/Signup";
import SubmitTitle from "./pages/SubmitTitle";
import type { TitleSubmission, VerificationResult } from "./types";
import "./App.css";

function SubmitFlow() {
  const [submission, setSubmission] = useState<TitleSubmission | undefined>(undefined);
  const [result, setResult] = useState<VerificationResult | null>(null);

  function handleVerified(sub: TitleSubmission, res: VerificationResult) {
    setSubmission(sub);
    setResult(res);
  }

  function handleResubmit(sub: TitleSubmission) {
    setSubmission(sub);
    setResult(null);
  }

  return result && submission ? (
    <Results submission={submission} result={result} onResubmit={handleResubmit} />
  ) : (
    <SubmitTitle initial={submission} onVerified={handleVerified} />
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="subtitle">Loading...</p>;
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/submit" replace /> : <Login />} />
      <Route path="/signup" element={user ? <Navigate to="/submit" replace /> : <Signup />} />
      <Route
        path="/forgot-password"
        element={user ? <Navigate to="/submit" replace /> : <ForgotPassword />}
      />
      <Route
        path="/submit"
        element={
          <ProtectedRoute>
            <SubmitFlow />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-applications"
        element={
          <ProtectedRoute>
            <MyApplications />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <Admin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Navigate to={user ? "/submit" : "/login"} replace />} />
      <Route path="*" element={<Navigate to={user ? "/submit" : "/login"} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <div className="app-shell">
        <NavBar />
        <EmailVerificationBanner />
        <AppRoutes />
      </div>
    </AuthProvider>
  );
}
