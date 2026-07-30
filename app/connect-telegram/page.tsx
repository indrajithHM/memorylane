"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle, Phone, Key, Shield, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

type Step = "phone" | "code" | "password" | "done";

export default function ConnectTelegramPage() {
  const router = useRouter();
  const { user, loading, telegramConnected, refreshTelegramStatus } = useAuth();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
    if (!loading && telegramConnected) {
      router.replace("/groups");
    }
  }, [user, loading, telegramConnected, router]);

  async function getToken() {
    return user ? await user.getIdToken() : "";
  }

  async function sendCode() {
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setStep("code");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode() {
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phone, code, password }),
      });
      const data = await res.json();
      if (data.requiresPassword) {
        setStep("password");
        setBusy(false);
        return;
      }
      if (data.error) throw new Error(data.error);
      await refreshTelegramStatus();
      setStep("done");
      setTimeout(() => router.push("/groups"), 1500);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div style={center}>
        <Loader2 size={32} style={{ color: "var(--accent)", animation: "spin 1s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  const card: React.CSSProperties = {
    background: "var(--bg2)",
    border: "1px solid var(--border)",
    borderRadius: 20,
    padding: "2rem",
    width: "100%",
    maxWidth: 420,
  };

  const inp: React.CSSProperties = {
    width: "100%",
    background: "var(--bg)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: "12px 14px",
    fontSize: 15,
    color: "var(--text)",
    outline: "none",
    boxSizing: "border-box",
    marginBottom: 12,
  };

  const btn: React.CSSProperties = {
    width: "100%",
    background: "var(--accent)",
    color: "#fff",
    border: "none",
    borderRadius: 12,
    padding: "13px",
    fontSize: 15,
    fontWeight: 600,
    cursor: busy ? "not-allowed" : "pointer",
    opacity: busy ? 0.7 : 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  };

  return (
    <div style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem" }}>
      <div style={card}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <button
            onClick={() => router.push("/groups")}
            style={{ background: "none", border: "none", color: "var(--text3)", cursor: "pointer", padding: 4 }}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 18, marginBottom: 2 }}>
              Connect Telegram
            </h1>
            <p style={{ fontSize: 12, color: "var(--text3)" }}>
              Signed in as {user?.displayName || user?.email}
            </p>
          </div>
        </div>

        {step === "done" ? (
          <div style={{ textAlign: "center", padding: "2rem 0" }}>
            <CheckCircle size={48} style={{ color: "#2dd98a", margin: "0 auto 16px", display: "block" }} />
            <p style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 18, marginBottom: 8 }}>
              Telegram Connected!
            </p>
            <p style={{ color: "var(--text3)", fontSize: 14 }}>Redirecting to your groups…</p>
          </div>
        ) : step === "phone" ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(99,120,255,.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Phone size={20} style={{ color: "var(--accent)" }} />
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14 }}>Your Telegram phone number</p>
                <p style={{ fontSize: 12, color: "var(--text3)" }}>Groups will be created on your account</p>
              </div>
            </div>
            <input
              style={inp}
              type="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendCode()}
            />
            {error && <p style={{ color: "#ff5c6c", fontSize: 13, marginBottom: 10 }}>{error}</p>}
            <button style={btn} onClick={sendCode} disabled={busy || !phone.trim()}>
              {busy ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Phone size={16} />}
              Send OTP
            </button>
          </>
        ) : step === "code" ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(99,120,255,.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Key size={20} style={{ color: "var(--accent)" }} />
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14 }}>Enter the code</p>
                <p style={{ fontSize: 12, color: "var(--text3)" }}>Check your Telegram app for the code</p>
              </div>
            </div>
            <input
              style={inp}
              type="text"
              placeholder="12345"
              value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={e => e.key === "Enter" && verifyCode()}
              autoFocus
            />
            {error && <p style={{ color: "#ff5c6c", fontSize: 13, marginBottom: 10 }}>{error}</p>}
            <button style={btn} onClick={verifyCode} disabled={busy || !code.trim()}>
              {busy ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Key size={16} />}
              Verify Code
            </button>
            <button
              onClick={() => { setStep("phone"); setCode(""); setError(""); }}
              style={{ marginTop: 10, background: "none", border: "none", color: "var(--text3)", fontSize: 13, cursor: "pointer", width: "100%" }}
            >
              ← Use a different number
            </button>
          </>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(255,184,77,.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Shield size={20} style={{ color: "#ffb84d" }} />
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: 14 }}>2FA Password</p>
                <p style={{ fontSize: 12, color: "var(--text3)" }}>Your account has two-factor authentication</p>
              </div>
            </div>
            <input
              style={inp}
              type="password"
              placeholder="Enter your 2FA password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === "Enter" && verifyCode()}
              autoFocus
            />
            {error && <p style={{ color: "#ff5c6c", fontSize: 13, marginBottom: 10 }}>{error}</p>}
            <button style={btn} onClick={verifyCode} disabled={busy || !password.trim()}>
              {busy ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Shield size={16} />}
              Confirm
            </button>
          </>
        )}
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

const center: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--bg)",
};
