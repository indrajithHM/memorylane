"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getGroupByCode, addMemberToGroup, saveMyGroup } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import type { Group } from "@/lib/firebase";
import { Users, Loader2, CheckCircle, AlertCircle, ExternalLink } from "lucide-react";

export default function JoinPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState("");
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getGroupByCode(code).then(g => {
      if (!g) setNotFound(true);
      else setGroup(g);
      setLoading(false);
    });
    // Pre-fill name from Firebase auth if available
  }, [code]);

  const { user } = useAuth();

  async function handleJoin() {
    if (!name.trim() || !group) return;
    setJoining(true);
    setError("");
    try {
      const userId = user?.uid || ("guest_" + Math.random().toString(36).slice(2, 10));
      // Check if already a member
      if (group.members?.[userId]) {
        saveMyGroup({ id: group.id, name: group.name, role: "member", appInviteCode: group.appInviteCode });
        router.push(`/g/${group.id}`);
        return;
      }
      await addMemberToGroup(group.id, { name: name.trim(), joinedAt: Date.now(), userId, role: "member" });
      saveMyGroup({ id: group.id, name: group.name, role: "member", appInviteCode: group.appInviteCode });
      setJoined(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setJoining(false);
    }
  }

  if (loading) return (
    <div style={center}>
      <Loader2 size={32} style={{ color: "var(--accent)", animation: "spin 1s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (notFound) return (
    <div style={center}>
      <AlertCircle size={48} style={{ color: "var(--red)", marginBottom: 16 }} />
      <h2 style={heading}>Invalid invite link</h2>
      <p style={sub}>This group doesn't exist or the link has expired.</p>
      <button onClick={() => router.push("/")} style={btn}>Go Home</button>
    </div>
  );

  if (joined && group) return (
    <div style={center}>
      <div style={{ width: 64, height: 64, background: "rgba(45,217,138,0.15)", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
        <CheckCircle size={32} style={{ color: "var(--green)" }} />
      </div>
      <h2 style={heading}>You joined <span style={{ color: "var(--accent)" }}>{group.name}</span>!</h2>
      <p style={{ ...sub, marginBottom: 24 }}>
        Also join the Telegram channel to access files directly on Telegram.
      </p>
      <a href={group.inviteLink} target="_blank" rel="noopener noreferrer" style={{ ...btn, display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 12, textDecoration: "none" }}>
        <ExternalLink size={15} /> Join Telegram Channel
      </a>
      <button onClick={() => router.push(`/g/${group.id}`)} style={{ ...btn, background: "var(--bg3)", color: "var(--text)" }}>
        Open in MemoryLane
      </button>
    </div>
  );

  const memberCount = Object.keys(group?.members || {}).length;

  return (
    <div style={center}>
      <div style={{ width: 64, height: 64, background: "var(--accent-glow)", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
        <Users size={30} style={{ color: "var(--accent)" }} />
      </div>
      <h2 style={heading}>Join <span style={{ color: "var(--accent)" }}>{group?.name}</span></h2>
      <p style={sub}>{memberCount} member{memberCount !== 1 ? "s" : ""} · Created by {group?.createdBy}</p>
      {group?.description && <p style={{ ...sub, marginBottom: 24, fontStyle: "italic" }}>{group.description}</p>}

      <div style={{ width: "100%", maxWidth: 340, marginTop: 8 }}>
        <label style={label}>Your display name</label>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Enter your name"
          onKeyDown={e => e.key === "Enter" && handleJoin()}
          style={{ ...input, width: "100%", marginBottom: 16 }}
          autoFocus
        />
        {error && <p style={{ color: "var(--red)", fontSize: 13, marginBottom: 12 }}>{error}</p>}
        <button onClick={handleJoin} disabled={!name.trim() || joining} style={{ ...btn, width: "100%", opacity: !name.trim() ? 0.5 : 1 }}>
          {joining ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <Users size={16} />}
          {joining ? "Joining…" : "Join Group"}
        </button>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

const center: React.CSSProperties = {
  minHeight: "100dvh", display: "flex", flexDirection: "column",
  alignItems: "center", justifyContent: "center", padding: "2rem 1.5rem",
  background: "var(--bg)", textAlign: "center",
};
const heading: React.CSSProperties = { fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 22, marginBottom: 8 };
const sub: React.CSSProperties = { fontSize: 14, color: "var(--text2)", marginBottom: 8, lineHeight: 1.6 };
const label: React.CSSProperties = { display: "block", fontSize: 12, fontWeight: 500, color: "var(--text2)", marginBottom: 6, textAlign: "left" };
const input: React.CSSProperties = { background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 9, padding: "10px 14px", fontSize: 14, color: "var(--text)", fontFamily: "DM Sans,sans-serif", outline: "none" };
const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, background: "var(--accent)", color: "white", border: "none", borderRadius: 10, padding: "11px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "DM Sans,sans-serif" };
