"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Loader2 } from "lucide-react";

interface Props {
  children: React.ReactNode;
  requireTelegram?: boolean;
}

export default function ProtectedRoute({ children, requireTelegram = false }: Props) {
  const { user, loading, telegramConnected } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (requireTelegram && !telegramConnected) {
      router.replace("/connect-telegram");
    }
  }, [user, loading, telegramConnected, requireTelegram, router]);

  if (loading || !user || (requireTelegram && !telegramConnected)) {
    return (
      <div style={{
        minHeight: "100dvh",
        background: "var(--bg)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <Loader2 size={32} style={{ color: "var(--accent)", animation: "spin 1s linear infinite" }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }

  return <>{children}</>;
}
