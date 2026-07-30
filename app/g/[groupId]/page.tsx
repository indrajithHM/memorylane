"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  subscribeGroup, addFileToGroup,
  type Group, type GroupFile,
} from "@/lib/firebase";
import {
  Upload, Download, Trash2, Copy, ExternalLink, Users, ArrowLeft,
  Grid3X3, List, Search, Loader2, CheckCircle, AlertCircle,
  FileText, Image, Film, Music, Archive, Share2, X,
} from "lucide-react";
import { formatSize, timeAgo, typeColor, typeBg, detectType, type FileType } from "@/lib/types";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";

type Toast = { msg: string; type: "success" | "error" } | null;

function FileIcon({ type, size = 18 }: { type: string; size?: number }) {
  const p = { size, strokeWidth: 1.5 };
  const map: Record<string, React.ReactNode> = {
    image: <Image {...p} />, video: <Film {...p} />, audio: <Music {...p} />,
    document: <FileText {...p} />, archive: <Archive {...p} />,
  };
  return <>{map[type] ?? <FileText {...p} />}</>;
}

export default function GroupPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [uploading, setUploading] = useState<{ id: string; name: string; progress: number }[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const [showMembers, setShowMembers] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { user } = useAuth();
  const userId = user?.uid || "";
  const userName = user?.displayName || user?.email?.split("@")[0] || "Unknown";

  useEffect(() => {
    const unsub = subscribeGroup(groupId, g => {
      setGroup(g);
      setLoading(false);
    });
    setTimeout(() => setLoading(false), 5000); // fallback
    return unsub;
  }, [groupId]);

  const showToast = useCallback((msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const uploadFiles = useCallback(async (fileList: FileList) => {
    if (!group) return;
    const arr = Array.from(fileList);
    for (const file of arr) {
      const uid = crypto.randomUUID();
      setUploading(prev => [...prev, { id: uid, name: file.name, progress: 0 }]);
      const ticker = setInterval(() => {
        setUploading(prev => prev.map(u => u.id === uid ? { ...u, progress: Math.min(u.progress + 6, 88) } : u));
      }, 300);
      try {
        const form = new FormData();
        form.append("file", file);
        form.append("channelId", group.channelId);
        form.append("accessHash", group.accessHash);
        form.append("uploadedBy", userName);
        form.append("groupId", group.id);

        const res = await apiFetch("/api/groups/upload", { method: "POST", body: form });
        const data = await res.json();
        clearInterval(ticker);
        if (!res.ok || data.error) throw new Error(data.error || "Upload failed");

        setUploading(prev => prev.map(u => u.id === uid ? { ...u, progress: 100 } : u));
        await new Promise(r => setTimeout(r, 400));
        setUploading(prev => prev.filter(u => u.id !== uid));

        let thumb: string | undefined;
        if (data.type === "image") {
          thumb = await new Promise<string>(r => {
            const reader = new FileReader();
            reader.onload = e => r(e.target?.result as string);
            reader.readAsDataURL(file);
          });
        }
        const fileData: any = {
  name: file.name,
  type: data.type,
  size: file.size,
  fileId: data.fileId,
  messageId: data.messageId,
  uploadedBy: userName,
  uploadedByUserId: userId,
  uploadedAt: Date.now(),
};

if (thumb) {
  fileData.thumb = thumb;
}

await addFileToGroup(groupId, fileData);
        // await addFileToGroup(groupId, {
        //   name: file.name,
        //   type: data.type,
        //   size: file.size,
        //   fileId: data.fileId,
        //   messageId: data.messageId,
        //   uploadedBy: userName,
        //   uploadedByUserId: userId,
        //   uploadedAt: Date.now(),
        //   thumb,
        // });

        showToast(`${file.name} uploaded!`);
      } catch (e) {
        clearInterval(ticker);
        setUploading(prev => prev.filter(u => u.id !== uid));
        showToast((e as Error).message, "error");
      }
    }
  }, [group, groupId, userId, userName, showToast]);

  const downloadFile = useCallback(async (f: GroupFile) => {
    if (!group) return;
    showToast("Downloading…");
    try {
      const url = `/api/groups/download?channelId=${group.channelId}&accessHash=${group.accessHash}&messageId=${f.messageId}&fileName=${encodeURIComponent(f.name)}&groupId=${group.id}`;
      const res = await apiFetch(url);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = f.name;
      a.click();
      showToast("Downloaded!");
    } catch (e) { showToast((e as Error).message, "error"); }
  }, [group, showToast]);

  const deleteFile = useCallback(async (f: GroupFile & { id: string }) => {
    if (!group) return;
    try {
      await apiFetch("/api/groups/delete-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId, fileId: f.id, channelId: group.channelId, accessHash: group.accessHash, messageId: f.messageId }),
      });
      showToast("File deleted");
    } catch (e) { showToast((e as Error).message, "error"); }
  }, [group, groupId, showToast]);

  const copyInviteLink = () => {
    const link = `${window.location.origin}/join/${group?.appInviteCode}`;
    navigator.clipboard.writeText(link);
    showToast("App invite link copied!");
  };

  if (loading) return (
    <div style={center}>
      <Loader2 size={32} style={{ color: "var(--accent)", animation: "spin 1s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (!group) return (
    <div style={center}>
      <AlertCircle size={40} style={{ color: "var(--red)", marginBottom: 12 }} />
      <p>Group not found</p>
      <button onClick={() => router.push("/")} style={aBtn}>Go Home</button>
    </div>
  );

  const files = Object.entries(group.files || {})
    .map(([id, f]) => ({ ...f, id }))
    .filter(f => !search || f.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.uploadedAt - a.uploadedAt);

  const members = Object.values(group.members || {});
  const isAdmin = group.createdByUserId === userId;
  const appInviteUrl = typeof window !== "undefined" ? `${window.location.origin}/join/${group.appInviteCode}` : "";

  return (
    <ProtectedRoute>
    <div style={{ background: "var(--bg)", minHeight: "100dvh", display: "flex", flexDirection: "column" }}>

      {/* Header */}
      <header style={{ background: "var(--bg2)", borderBottom: "1px solid var(--border)", padding: "12px 16px", position: "sticky", top: 0, zIndex: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <button onClick={() => router.push("/")} style={gBtn}><ArrowLeft size={18} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{group.name}</h1>
            <p style={{ fontSize: 11, color: "var(--text3)" }}>{members.length} member{members.length !== 1 ? "s" : ""} · {Object.keys(group.files || {}).length} files</p>
          </div>
          <button onClick={() => setShowMembers(true)} style={gBtn}><Users size={18} /></button>
          <button onClick={() => setShowShare(true)} style={gBtn}><Share2 size={18} /></button>
        </div>
        {/* Toolbar */}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <Search size={13} style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", color: "var(--text3)", pointerEvents: "none" }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files…" style={{ ...inp, paddingLeft: 28, width: "100%", fontSize: 13 }} />
          </div>
          <div style={{ display: "flex", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 6, overflow: "hidden" }}>
            {(["grid","list"] as const).map(l => (
              <button key={l} onClick={() => setLayout(l)} style={{ padding: "6px 8px", border: "none", cursor: "pointer", background: layout === l ? "var(--accent-glow)" : "transparent", color: layout === l ? "var(--accent)" : "var(--text3)", display: "flex", alignItems: "center" }}>
                {l === "grid" ? <Grid3X3 size={14} /> : <List size={14} />}
              </button>
            ))}
          </div>
          <button onClick={() => fileInputRef.current?.click()} style={aBtn}>
            <Upload size={14} />Upload
          </button>
        </div>
      </header>

      {/* Content */}
      <div style={{ flex: 1, padding: 14, overflowY: "auto" }}>

        {/* Upload progress */}
        {uploading.map(u => (
          <div key={u.id} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 10, padding: "12px 14px", marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{u.name}</span>
              <span style={{ fontSize: 12, color: "var(--accent)", marginLeft: 8, display: "flex", alignItems: "center", gap: 4 }}>
                {u.progress < 100 ? <Loader2 size={12} style={{ animation: "spin 1s linear infinite" }} /> : <CheckCircle size={12} />}
                {Math.round(u.progress)}%
              </span>
            </div>
            <div style={{ height: 3, background: "var(--bg4)", borderRadius: 2, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${u.progress}%`, background: "var(--accent)", borderRadius: 2, transition: "width 0.3s" }} />
            </div>
          </div>
        ))}

        {/* Drop zone when no files */}
        {files.length === 0 && uploading.length === 0 && (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); uploadFiles(e.dataTransfer.files); }}
            style={{ border: `2px dashed ${dragging ? "var(--accent)" : "var(--border2)"}`, borderRadius: 14, padding: "3rem 1rem", textAlign: "center", cursor: "pointer", background: dragging ? "var(--accent-glow)" : "transparent", transition: "all 0.2s", marginTop: 20 }}
          >
            <Upload size={28} style={{ color: "var(--text3)", margin: "0 auto 12px" }} />
            <p style={{ fontSize: 14, fontWeight: 600, fontFamily: "Syne,sans-serif", marginBottom: 6 }}>Upload files to this group</p>
            <p style={{ fontSize: 12, color: "var(--text3)" }}>Tap or drag files here · Stored in the group&apos;s Telegram channel</p>
          </div>
        )}

        {/* Files */}
        {files.length > 0 && (
          layout === "list" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {files.map(f => (
                <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: typeBg(f.type as FileType), color: typeColor(f.type as FileType), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <FileIcon type={f.type} size={17} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                    <div style={{ fontSize: 11, color: "var(--text3)" }}>{formatSize(f.size)} · {f.uploadedBy} · {timeAgo(f.uploadedAt)}</div>
                  </div>
                  <button onClick={() => downloadFile(f)} style={iBtn}><Download size={13} /></button>
                  {(isAdmin || f.uploadedByUserId === userId) && (
                    <button onClick={() => deleteFile(f)} style={{ ...iBtn, color: "var(--red)" }}><Trash2 size={13} /></button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(148px,1fr))", gap: 10 }}>
              {files.map(f => (
                <div key={f.id} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
                  <div style={{ height: 95, background: typeBg(f.type as FileType), display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                    {f.thumb
                      ? <img src={f.thumb} alt={f.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <div style={{ color: typeColor(f.type as FileType) }}><FileIcon type={f.type} size={34} /></div>}
                  </div>
                  <div style={{ padding: "8px 10px" }}>
                    <div style={{ fontSize: 12, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 1 }}>{f.name}</div>
                    <div style={{ fontSize: 10, color: "var(--text3)", marginBottom: 7 }}>{f.uploadedBy} · {formatSize(f.size)}</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={() => downloadFile(f)} style={{ ...sBtn, flex: 1 }}><Download size={12} /></button>
                      {(isAdmin || f.uploadedByUserId === userId) && (
                        <button onClick={() => deleteFile(f)} style={{ ...sBtn, color: "var(--red)", flex: 1 }}><Trash2 size={12} /></button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* FAB upload */}
      <button
        onClick={() => fileInputRef.current?.click()}
        style={{ position: "fixed", bottom: 24, right: 20, width: 52, height: 52, borderRadius: "50%", background: "var(--accent)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 4px 20px rgba(99,120,255,0.4)", zIndex: 30 }}
      >
        <Upload size={22} color="white" />
      </button>

      <input ref={fileInputRef} type="file" multiple style={{ display: "none" }} onChange={e => e.target.files && uploadFiles(e.target.files)} />

      {/* Members sheet */}
      {showMembers && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 80, display: "flex", alignItems: "flex-end" }}>
          <div style={{ background: "var(--bg2)", borderRadius: "16px 16px 0 0", width: "100%", maxWidth: 500, margin: "0 auto", padding: "20px 20px 36px", maxHeight: "70dvh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16 }}>Members ({members.length})</h3>
              <button onClick={() => setShowMembers(false)} style={gBtn}><X size={18} /></button>
            </div>
            {members.map(m => (
              <div key={m.userId} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--accent-glow)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 15, flexShrink: 0 }}>
                  {m.name.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{m.name} {m.userId === userId && <span style={{ fontSize: 11, color: "var(--text3)" }}>(you)</span>}</div>
                  <div style={{ fontSize: 11, color: "var(--text3)" }}>Joined {timeAgo(m.joinedAt)}</div>
                </div>
                {m.role === "admin" && <span style={{ fontSize: 10, fontWeight: 600, background: "var(--accent-glow)", color: "var(--accent)", padding: "2px 8px", borderRadius: 20 }}>Admin</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Share sheet */}
      {showShare && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 80, display: "flex", alignItems: "flex-end" }}>
          <div style={{ background: "var(--bg2)", borderRadius: "16px 16px 0 0", width: "100%", maxWidth: 500, margin: "0 auto", padding: "20px 20px 36px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 16 }}>Share Group</h3>
              <button onClick={() => setShowShare(false)} style={gBtn}><X size={18} /></button>
            </div>

            <p style={{ fontSize: 13, color: "var(--text2)", marginBottom: 16, lineHeight: 1.6 }}>
              Share either link to invite people. The app link lets them access files via MemoryLane. The Telegram link adds them to the channel directly.
            </p>

            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text3)", marginBottom: 6 }}>TELEDRIVE INVITE LINK</div>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, padding: "9px 12px", fontSize: 12, fontFamily: "DM Mono,monospace", color: "var(--text2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {appInviteUrl}
                </div>
                <button onClick={copyInviteLink} style={{ ...aBtn, padding: "8px 12px", flexShrink: 0 }}><Copy size={14} /></button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text3)", marginBottom: 6 }}>TELEGRAM CHANNEL LINK</div>
              <div style={{ display: "flex", gap: 8 }}>
                <div style={{ flex: 1, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, padding: "9px 12px", fontSize: 12, fontFamily: "DM Mono,monospace", color: "var(--text2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {group.inviteLink}
                </div>
                <a href={group.inviteLink} target="_blank" rel="noopener noreferrer" style={{ ...aBtn, padding: "8px 12px", textDecoration: "none", flexShrink: 0 }}><ExternalLink size={14} /></a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 90, left: "50%", transform: "translateX(-50%)", background: "var(--bg3)", border: `1px solid ${toast.type === "error" ? "var(--red)" : "var(--green)"}`, borderRadius: 10, padding: "10px 16px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, zIndex: 200, whiteSpace: "nowrap", maxWidth: "90vw", boxShadow: "0 4px 24px rgba(0,0,0,0.4)" }}>
          {toast.type === "error" ? <AlertCircle size={15} style={{ color: "var(--red)" }} /> : <CheckCircle size={15} style={{ color: "var(--green)" }} />}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{toast.msg}</span>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
    </ProtectedRoute>
  );
}

const center: React.CSSProperties = { minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem", background: "var(--bg)", textAlign: "center" };
const gBtn: React.CSSProperties = { background: "none", border: "none", cursor: "pointer", color: "var(--text2)", display: "flex", alignItems: "center", padding: 6, borderRadius: 7 };
const aBtn: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, background: "var(--accent)", color: "white", border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "DM Sans,sans-serif" };
const iBtn: React.CSSProperties = { width: 30, height: 30, borderRadius: 7, border: "1px solid var(--border)", background: "var(--bg4)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text2)", flexShrink: 0 };
const sBtn: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", padding: 6, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 7, cursor: "pointer", color: "var(--text2)" };
const inp: React.CSSProperties = { background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 7, padding: "7px 10px", fontSize: 14, color: "var(--text)", fontFamily: "DM Sans,sans-serif", outline: "none" };
