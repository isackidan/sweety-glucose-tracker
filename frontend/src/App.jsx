import React, { useEffect, useState } from "react";
import { apiFetch } from "./api.js";
import LoginPage from "./auth/LoginPage.jsx";
import SignupPage from "./auth/SignupPage.jsx";
import ReadingsPage from "./readings/ReadingsPage.jsx";
export default function App() {
  const [session, setSession] = useState(null);
  const [signup, setSignup] = useState(false);
  const [checking, setChecking] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  async function api(path, options) {
    const response = await apiFetch(path, options);
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && session) setSession(null);
      throw new Error(
        data?.error || "Could not reach the server. Please try again.",
      );
    }
    return data;
  }
  useEffect(() => {
    apiFetch("/auth/me")
      .then(async (response) => {
        if (response.ok) setSession(await response.json());
        else if (response.status !== 401)
          throw new Error("Session check failed");
      })
      .catch(() => setError("Could not restore your session. Please log in."))
      .finally(() => setChecking(false));
  }, []);
  async function logout() {
    setSigningOut(true);
    setError("");
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      setSession(null);
      setSignup(false);
    } catch (error) {
      setError(error.message);
    } finally {
      setSigningOut(false);
    }
  }
  if (checking)
    return (
      <p role="status" className="p-8">
        Checking your session…
      </p>
    );
  if (session)
    return (
      <ReadingsPage
        session={session}
        api={api}
        onLogout={logout}
        signingOut={signingOut}
        sessionError={error}
      />
    );
  const AuthPage = signup ? SignupPage : LoginPage;
  return (
    <AuthPage
      api={api}
      sessionError={error}
      onSuccess={(value) => {
        setError("");
        setSession(value);
      }}
      onSwitch={() => {
        setError("");
        setSignup(!signup);
      }}
    />
  );
}
