"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import "@/components/cc/cc.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("denied")) setError("That email is not on the allowed list.");
    if (q.get("failed") === "link") setError("That sign-in link has been used already or has expired. Ask for a new one.");
    if (q.get("failed") === "browser") setError("That link has to be opened where you asked for it. Ask for a new one here.");
  }, []);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setLoading(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="cc">
      <main style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28, width: "100%", maxWidth: 440, margin: "0 auto", padding: "48px 0" }}>
        <h1 className="c-h1">Command Center</h1>
        {sent ? (
          <p style={{ fontSize: 16 }}>
            Check <b style={{ fontWeight: 600 }}>{email}</b> for your sign-in link. It works once, and for about an hour.
          </p>
        ) : (
          <form onSubmit={sendLink} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 8, color: "#aeb5bc" }}>
              Your work email
              <input type="email" required autoComplete="email" className="c-fld" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" style={{ height: 52, padding: "0 16px", fontSize: 16 }} />
            </label>
            <button type="submit" className="c-pri" disabled={loading} style={{ height: 52 }}>
              {loading ? "Sending" : "Email me a sign-in link"}
            </button>
          </form>
        )}
        {error && (
          <p role="alert" style={{ color: "#ff8c8f" }}>
            {error}
          </p>
        )}
        <p className="c-m">Only emails on your allowed list can sign in. The link opens the app with no password.</p>
      </main>
    </div>
  );
}
