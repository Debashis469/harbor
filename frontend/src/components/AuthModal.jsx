import { Github, Mail, X } from "lucide-react";
import React, { useState } from "react";
import { api, DEV_AUTH_ENABLED, loginWithGithub } from "../lib/api.js";

export default function AuthModal({ open, onClose, onAuthenticated }) {
  const [email, setEmail] = useState("founder@harbor.dev");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleDevLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const payload = await api.devLogin(email);
      onAuthenticated(payload.data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close auth dialog">
          <X size={18} />
        </button>

        <div className="auth-mark">H</div>
        <h2 id="auth-title">Enter Harbor</h2>
        <p>Connect GitHub and keep every deployed site tied to its source repository.</p>

        <button className="button button-dark button-full" onClick={loginWithGithub}>
          <Github size={18} />
          Continue with GitHub
        </button>

        {DEV_AUTH_ENABLED && (
          <form className="dev-login" onSubmit={handleDevLogin}>
            <label htmlFor="dev-email">Developer test email</label>
            <div className="input-row">
              <Mail size={18} />
              <input
                id="dev-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <button className="button button-soft button-full" disabled={loading}>
              {loading ? "Creating session..." : "Use local test session"}
            </button>
          </form>
        )}

        {error && <p className="form-error">{error}</p>}
      </section>
    </div>
  );
}
