"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2,Globe } from "lucide-react";
import { loginWithGoogle } from "@/lib/firebaseAuth";
import { useAuth } from "@/context/AuthContext";
import Image from "next/image";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && user) {
      router.replace("/groups");
    }
  }, [user, loading, router]);

  async function handleGoogleLogin() {
    setSigningIn(true);
    setError("");
    try {
      await loginWithGoogle();
      // AuthContext will pick up the user change and redirect above
    } catch (e) {
      setError((e as Error).message);
      setSigningIn(false);
    }
  }

  if (loading) {
    return (
      <div style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Loader2 size={32} style={{ color: "var(--accent)", animation: "spin 1s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100dvh",
      background: "var(--bg)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "1.5rem",
    }}>
      <div style={{ width: "100%", maxWidth: 400, textAlign: "center" }}>
        {/* Logo */}
        <div style={{ marginBottom: 32 }}>
          <Image src="/memoryLane.png" alt="MemoryLane" width={72} height={72}
            style={{ borderRadius: 18, margin: "0 auto 16px" }} />
          <h1 style={{
            fontFamily: "Syne, sans-serif",
            fontWeight: 800,
            fontSize: 28,
            background: "linear-gradient(135deg, var(--accent), #a855f7)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            marginBottom: 8,
          }}>
            MemoryLane
          </h1>
          <p style={{ color: "var(--text3)", fontSize: 14 }}>
            Sign in to access your groups and memories
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: "var(--bg2)",
          border: "1px solid var(--border)",
          borderRadius: 20,
          padding: "2rem",
        }}>
          <p style={{ color: "var(--text2)", fontSize: 14, marginBottom: 24, lineHeight: 1.6 }}>
            MemoryLane uses Google Sign-In to keep your account secure.
            Your files are stored in your own Telegram channels.
          </p>

          <button
            onClick={handleGoogleLogin}
            disabled={signingIn}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              background: "var(--accent)",
              color: "#fff",
              border: "none",
              borderRadius: 12,
              padding: "14px 20px",
              fontSize: 15,
              fontWeight: 600,
              cursor: signingIn ? "not-allowed" : "pointer",
              opacity: signingIn ? 0.7 : 1,
            }}
          >
            {signingIn ? (
              <Loader2 size={18} style={{ animation: "spin 1s linear infinite" }} />
            ) : (
             <Globe size={18} />
            )}
            {signingIn ? "Signing in…" : "Continue with Google"}
          </button>

          {error && (
            <p style={{ color: "var(--danger, #ff5c6c)", fontSize: 13, marginTop: 12 }}>
              {error}
            </p>
          )}
        </div>

        <p style={{ color: "var(--text3)", fontSize: 12, marginTop: 20 }}>
          By signing in you agree to our terms of service.
        </p>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
