"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import {
  getMyGroups, saveMyGroup, removeMyGroup,
} from "@/lib/firebase";
import {
  Plus, Users, ArrowLeft, Trash2, ExternalLink, Copy,
  Loader2, X, FolderOpen, Share2, Link,
} from "lucide-react";
import { ALBUM_COLORS } from "@/lib/types";
import { apiFetch } from "@/lib/api";

interface MyGroup { id: string; name: string; role: string; appInviteCode: string }

export default function GroupsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [groups, setGroups] = useState<MyGroup[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const userName = user?.displayName || user?.email?.split("@")[0] || "Unknown";
  const userId = user?.uid || "";

  useEffect(() => {
    setGroups(getMyGroups());
  }, []);

  async function createGroup() {
    if (!groupName.trim() || !userName.trim()) return;
    setCreating(true);
    setError("");
    try {
      const res = await apiFetch("/api/groups/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim(),
          description: groupDesc.trim(),
          createdBy: userName.trim(),
          createdByUserId: userId,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed to create group");

      saveMyGroup({ id: data.groupId, name: groupName.trim(), role: "admin", appInviteCode: data.appInviteCode });
      setGroups(getMyGroups());
      setShowCreate(false);
      setGroupName(""); setGroupDesc("");
      router.push(`/g/${data.groupId}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  }

  function copyInvite(g: MyGroup) {
    const link = `${window.location.origin}/join/${g.appInviteCode}`;
    navigator.clipboard.writeText(link);
    setCopiedId(g.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const colors = Object.values(ALBUM_COLORS);


  return (
    <ProtectedRoute requireTelegram>
    <div style={{ background: "var(--bg)", minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header style={{ background: "var(--bg2)", borderBottom: "1px solid var(--border)", padding: "12px 16px", position: "sticky", top: 0, zIndex: 40, display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={() => router.push("/")} style={gBtn}><ArrowLeft size={18} /></button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16 }}>My Groups</h1>
          <p style={{ fontSize: 11, color: "var(--text3)" }}>{groups.length} group{groups.length !== 1 ? "s" : ""}</p>
        </div>
        <button onClick={() => setShowCreate(true)} style={aBtn}><Plus size={15} />New Group</button>
      </header>

      <div style={{ flex: 1, padding: 16 }}>
        {groups.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 1rem", color: "var(--text3)" }}>
            <Users size={52} style={{ margin: "0 auto 16px", opacity: 0.25 }} />
            <p style={{ fontSize: 15, fontFamily: "Syne,sans-serif", fontWeight: 600, marginBottom: 8, color: "var(--text2)" }}>No groups yet</p>
            <p style={{ fontSize: 13, marginBottom: 24 }}>Create a group to share files with others.<br />Each group gets its own Telegram channel.</p>
            <button onClick={() => setShowCreate(true)} style={aBtn}><Plus size={15} />Create your first group</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {groups.map((g, i) => (
              <div key={g.id} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden" }}>
                <div
                  onClick={() => router.push(`/g/${g.id}`)}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", cursor: "pointer" }}
                >
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: `${colors[i % colors.length]}22`, color: colors[i % colors.length], display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <FolderOpen size={22} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, fontFamily: "Syne,sans-serif", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
                      <span style={{ background: g.role === "admin" ? "var(--accent-glow)" : "var(--bg3)", color: g.role === "admin" ? "var(--accent)" : "var(--text3)", padding: "1px 8px", borderRadius: 20, fontSize: 10, fontWeight: 600 }}>
                        {g.role === "admin" ? "Admin" : "Member"}
                      </span>
                    </div>
                  </div>
                  <div style={{ color: "var(--text3)", fontSize: 18 }}>›</div>
                </div>
                {/* Actions bar */}
                <div style={{ display: "flex", borderTop: "1px solid var(--border)", background: "var(--bg3)" }}>
                  <button onClick={() => copyInvite(g)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px", background: "none", border: "none", cursor: "pointer", fontSize: 12, color: copiedId === g.id ? "var(--green)" : "var(--text2)", fontFamily: "DM Sans,sans-serif" }}>
                    {copiedId === g.id ? <><Copy size={13} />Copied!</> : <><Link size={13} />Copy invite</>}
                  </button>
                  <div style={{ width: 1, background: "var(--border)" }} />
                  <button onClick={() => router.push(`/g/${g.id}`)} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px", background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--text2)", fontFamily: "DM Sans,sans-serif" }}>
                    <FolderOpen size={13} />Open
                  </button>
                  <div style={{ width: 1, background: "var(--border)" }} />
                  <button onClick={() => { removeMyGroup(g.id); setGroups(getMyGroups()); }} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px", background: "none", border: "none", cursor: "pointer", fontSize: 12, color: "var(--red)", fontFamily: "DM Sans,sans-serif" }}>
                    <Trash2 size={13} />Leave
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Group Sheet */}
      {showCreate && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 80, display: "flex", alignItems: "flex-end" }}>
          <div style={{ background: "var(--bg2)", borderRadius: "16px 16px 0 0", width: "100%", maxWidth: 500, margin: "0 auto", padding: "20px 20px 40px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <h3 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 18 }}>Create Group</h3>
              <button onClick={() => setShowCreate(false)} style={gBtn}><X size={18} /></button>
            </div>
            <p style={{ fontSize: 13, color: "var(--text2)", marginBottom: 20, lineHeight: 1.6 }}>
              A real Telegram supergroup will be created. You&apos;ll get a shareable invite link for both MemoryLane and Telegram.
            </p>

            <div style={{ marginBottom: 14 }}>
              <label style={lbl}>Your name</label>
              <input
  value={userName}
  readOnly
  placeholder="e.g. Arjun"
  style={{ ...inp, width: "100%" }}
/>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={lbl}>Group name</label>
              <input value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="e.g. Team Project" style={{ ...inp, width: "100%" }} autoFocus />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={lbl}>Description <span style={{ color: "var(--text3)", fontWeight: 400 }}>(optional)</span></label>
              <input value={groupDesc} onChange={e => setGroupDesc(e.target.value)} placeholder="What is this group for?" style={{ ...inp, width: "100%" }} />
            </div>

            {error && <p style={{ fontSize: 13, color: "var(--red)", marginBottom: 12, background: "rgba(255,92,108,0.08)", padding: "8px 12px", borderRadius: 8 }}>{error}</p>}

            <button onClick={createGroup} disabled={!groupName.trim() || creating} style={{ ...aBtn, width: "100%", justifyContent: "center", opacity: !groupName.trim() ? 0.5 : 1 }}>
              {creating ? <><Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />Creating channel…</> : <><Plus size={16} />Create Group</>}
            </button>
            <p style={{ fontSize: 11, color: "var(--text3)", textAlign: "center", marginTop: 10 }}>
              This creates a real Telegram supergroup via MTProto
            </p>
          </div>
        </div>
      )}
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
    </ProtectedRoute>
  );
}

const gBtn: React.CSSProperties = { background: "none", border: "none", cursor: "pointer", color: "var(--text2)", display: "flex", alignItems: "center", padding: 6, borderRadius: 7 };
const aBtn: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, background: "var(--accent)", color: "white", border: "none", borderRadius: 10, padding: "10px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "DM Sans,sans-serif" };
const inp: React.CSSProperties = { background: "var(--bg3)", border: "1px solid var(--border2)", borderRadius: 9, padding: "10px 14px", fontSize: 14, color: "var(--text)", fontFamily: "DM Sans,sans-serif", outline: "none" };
const lbl: React.CSSProperties = { display: "block", fontSize: 12, fontWeight: 500, color: "var(--text2)", marginBottom: 6 };
