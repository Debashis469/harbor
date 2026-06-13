import React, { useEffect, useState } from "react";
import { api } from "./lib/api.js";
import AuthModal from "./components/AuthModal.jsx";
import Dashboard from "./components/Dashboard.jsx";
import LandingPage from "./components/LandingPage.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    api
      .me()
      .then((payload) => setUser(payload.data.user))
      .catch(() => setUser(null))
      .finally(() => setCheckingAuth(false));
  }, []);

  async function handleLogout() {
    await api.logout().catch(() => null);
    setUser(null);
    window.history.replaceState(null, "", "/");
  }

  if (checkingAuth) {
    return <div className="boot-screen">Harbor</div>;
  }

  if (user) {
    return <Dashboard user={user} onLogout={handleLogout} />;
  }

  return (
    <>
      <LandingPage onAuthOpen={() => setAuthOpen(true)} />
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(nextUser) => {
          setUser(nextUser);
          setAuthOpen(false);
          window.history.replaceState(null, "", "/dashboard");
        }}
      />
    </>
  );
}
