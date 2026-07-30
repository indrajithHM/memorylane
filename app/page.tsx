"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Upload, Home, FolderOpen, Search, Settings, Grid3X3, List,
  Download, Trash2, X, Menu, Plus, CheckCircle,
  AlertCircle, Image as ImageIcon, FileText, Film, Music, Archive, Loader2,
  Users,
} from "lucide-react";
import {
  TeleFile, FileType, ALBUMS, ALBUM_COLORS,
  formatSize, timeAgo, typeColor, typeBg,
} from "@/lib/types";
import { useRouter } from "next/dist/client/components/navigation";
import Image from "next/image";
import {
  getMyGroups,
  saveMyGroup,
} from "@/lib/firebase";
import { apiFetch } from "@/lib/api";

type View = "home" | "all" | "upload" | `album:${string}`;
type Layout = "grid" | "list";
type Toast = { msg: string; type: "success" | "error" } | null;

const STORAGE_KEY = "ml_files";
const DEFAULT_GROUP_KEY = "ml_default_group_id";

interface MyGroup {
  id: string;
  name: string;
  role: string;
  appInviteCode: string;
   isDefault?: boolean;
}

function loadFiles(): TeleFile[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveFiles(files: TeleFile[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(files)); }

function FileIcon({ type, size = 18 }: { type: FileType; size?: number }) {
  const p = { size, strokeWidth: 1.5 };
  return { image: <ImageIcon {...p} />, video: <Film {...p} />, audio: <Music {...p} />, document: <FileText {...p} />, archive: <Archive {...p} /> }[type];
}

function getDefaultGroupId() {
  return localStorage.getItem(DEFAULT_GROUP_KEY);
}

function setDefaultGroupId(groupId: string) {
  localStorage.setItem(DEFAULT_GROUP_KEY, groupId);
}

export default function MemoryLanePage() {
  const [files, setFiles] = useState<TeleFile[]>([]);
  const [view, setView] = useState<View>("home");
  const [layout, setLayout] = useState<Layout>("grid");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<FileType | "">("");
  const [uploading, setUploading] = useState<{ id: string; name: string; progress: number }[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [groups, setGroups] = useState<MyGroup[]>([]);
 const creatingDefaultRef = useRef(false);


  

  const router = useRouter();

useEffect(() => {
  setFiles(loadFiles());
  setGroups(getMyGroups());
}, []);

  //const userGroups = getMyGroups();

  
//}, []);


  const { user, loading: authLoading } = useAuth();
  const showToast = useCallback(
  (
    msg: string,
    type: "success" | "error" = "success"
  ) => {
    setToast({ msg, type });

    clearTimeout(toastTimer.current);

    toastTimer.current = setTimeout(
      () => setToast(null),
      3000
    );
  },
  []
);
  useEffect(() => {
  if (!user) return;

  ensureDefaultGroup();
}, [user]);

 useEffect(() => {
  if (!authLoading && !user) {
    router.push("/login");
  }
}, [user, authLoading, router]);


  async function ensureDefaultGroup() {
  if (creatingDefaultRef.current) return;

  creatingDefaultRef.current = true;

  try {
    // --------------------------------------------
    // 1. Check if default group already exists
    // --------------------------------------------
    const defaultRes = await apiFetch("/api/groups/default");

    if (defaultRes.ok) {
      const { group } = await defaultRes.json();

      // Update local cache
      saveMyGroup(group);
      setDefaultGroupId(group.id);

      const existingGroups = getMyGroups();

      setGroups([
        group,
        ...existingGroups.filter(g => g.id !== group.id),
      ]);

      return;
    }

    // If it's not a 404, something went wrong
    if (defaultRes.status !== 404) {
      const err = await defaultRes.json();
      throw new Error(err.error || "Failed to fetch default group");
    }

    // --------------------------------------------
    // 2. Default group doesn't exist -> Create it
    // --------------------------------------------
    const createdBy =
      user?.displayName ||
      user?.email?.split("@")[0] ||
      "User";

    const createRes = await apiFetch("/api/groups/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "MemoryLane",
        description: "Personal storage",
        createdBy,
        createdByUserId: user?.uid,
        isPrivate: true,
        isDefault: true,
      }),
    });

    const data = await createRes.json();

    if (!createRes.ok || data.error) {
      throw new Error(
        data.error || "Failed to create MemoryLane group"
      );
    }

    const group: MyGroup = {
      id: data.groupId,
      name: "MemoryLane",
      role: "admin",
      appInviteCode: data.appInviteCode,
      isDefault: true,
    };

    // Update local cache
    saveMyGroup(group);
    setDefaultGroupId(group.id);

    const existingGroups = getMyGroups();

    setGroups([
      group,
      ...existingGroups,
    ]);
  } catch (err) {
    console.error(err);

    showToast(
      "Failed to create MemoryLane group",
      "error"
    );
  } finally {
    creatingDefaultRef.current = false;
  }
}

  const uploadFiles = useCallback(async (fileList: FileList) => {
    const arr = Array.from(fileList);
    for (const file of arr) {
      const uid = crypto.randomUUID();
      setUploading(prev => [...prev, { id: uid, name: file.name, progress: 0 }]);
      const ticker = setInterval(() => {
        setUploading(prev => prev.map(u => u.id === uid ? { ...u, progress: Math.min(u.progress + 8, 90) } : u));
      }, 200);
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await apiFetch("/api/upload", { method: "POST", body: form });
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
        const newFile: TeleFile = {
          id: crypto.randomUUID(), name: file.name, type: data.type, size: file.size,
          fileId: data.fileId, messageId: data.messageId, album: data.album,
          uploadedAt: Date.now(), thumb,
        };
        setFiles(prev => { const updated = [newFile, ...prev]; saveFiles(updated); return updated; });
        showToast(`${file.name} uploaded!`);
      } catch (e) {
        clearInterval(ticker);
        setUploading(prev => prev.filter(u => u.id !== uid));
        showToast((e as Error).message, "error");
      }
    }
  }, [showToast]);

  const downloadFile = useCallback(async (f: TeleFile) => {
    showToast("Getting download link…");
    try {
      const res = await fetch(`/api/download?fileId=${f.fileId}`);
      const { url, error } = await res.json();
      if (error) throw new Error(error);
      const a = document.createElement("a");
      a.href = url; a.download = f.name; a.target = "_blank"; a.click();
    } catch (e) { showToast((e as Error).message, "error"); }
  }, [showToast]);

  const deleteFile = useCallback(async (f: TeleFile) => {
    setFiles(prev => { const u = prev.filter(x => x.id !== f.id); saveFiles(u); return u; });
    showToast("Removed");
    try { await fetch("/api/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    groupId: groups.find(g => g.isDefault)?.id,
    messageId: f.messageId,
}) }); } catch { /* best effort */ }
  }, [showToast]);

  const navTo = (v: View) => { setView(v); setSidebarOpen(false); };
  const albumCounts = ALBUMS.reduce((acc, a) => ({ ...acc, [a]: files.filter(f => f.album === a).length }), {} as Record<string, number>);
  const totalSize = files.reduce((a, f) => a + f.size, 0);
  const viewTitle = view === "home" ? "Home" : view === "all" ? "All Files" : view === "upload" ? "Upload" : view.split(":")[1];

  const filteredFiles = files.filter(file => {
  const matchesSearch =
    !search ||
    file.name.toLowerCase().includes(search.toLowerCase());

  const matchesType =
    !filterType || file.type === filterType;

  const matchesAlbum =
    !view.startsWith("album:") ||
    file.album === view.split(":")[1];

  return (
    matchesSearch &&
    matchesType &&
    matchesAlbum
  );
});

  return (
    <div style={{ background: "var(--bg)", minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* Top bar */}
      <header style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: "var(--bg2)", borderBottom: "1px solid var(--border)", position: "sticky", top: 0, zIndex: 50 }}>
        <button onClick={() => setSidebarOpen(true)} style={gBtn}><Menu size={20} /></button>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
  <Image
    src="/memoryLane.png"
    alt="MemoryLane"
    width={32}
    height={32}
    style={{
      borderRadius: "50%",
    }}
  />

  <span
    style={{
      fontFamily: "Syne,sans-serif",
      fontWeight: 700,
      fontSize: 16,
    }}
  >
    Memory
    <span style={{ color: "var(--accent)" }}>
      Lane
    </span>
  </span>
</div>
       <button
    onClick={() =>
  document
    .getElementById("groups-section")
    ?.scrollIntoView({ behavior: "smooth" })
}
    style={{
      ...aBtn,
      background: "var(--bg3)",
      color: "var(--text)",
      marginRight: 8,
    }}
  >
    <Users size={15} />
    Groups
  </button>

  <button onClick={() => navTo("upload")} style={aBtn}>
    <Plus size={15} />
    Upload
  </button>
      </header>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Sidebar overlay */}
        {sidebarOpen && <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 60 }} />}

        {/* Sidebar */}
        <aside style={{
          position: "fixed", left: sidebarOpen ? 0 : -240, top: 0, bottom: 0,
          width: 220, background: "var(--bg2)", borderRight: "1px solid var(--border)",
          display: "flex", flexDirection: "column", zIndex: 70,
          transition: "left 0.25s cubic-bezier(0.4,0,0.2,1)",
        }}>
          <div style={{ padding: "16px 16px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 15 }}>Memory<span style={{ color: "var(--accent)" }}>Lane</span></span>
            <button onClick={() => setSidebarOpen(false)} style={gBtn}><X size={18} /></button>
          </div>
          <nav style={{ flex: 1, padding: "4px 0", overflowY: "auto" }}>
            {([["home","Home",[<Home key="h" size={15}/>]],["all","All Files",[<FolderOpen key="f" size={15}/>]],["upload","Upload",[<Upload key="u" size={15}/>]]] as [View,string,React.ReactNode[]][]).map(([v,label,icon]) => (
              <button key={v} onClick={() => navTo(v)} style={nItem(view === v)}>{icon}{label}</button>
            ))}
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", color: "var(--text3)", textTransform: "uppercase", padding: "14px 16px 6px" }}>Albums</div>
            {ALBUMS.map(a => (
              <button key={a} onClick={() => navTo(`album:${a}` as View)} style={nItem(view === `album:${a}`)}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: ALBUM_COLORS[a], flexShrink: 0 }} />
                {a}
                {albumCounts[a] > 0 && <span style={{ marginLeft: "auto", fontSize: 10, color: "var(--text3)" }}>{albumCounts[a]}</span>}
              </button>
            ))}
          </nav>
          <div style={{ padding: "10px 12px 20px", borderTop: "1px solid var(--border)" }}>
            <button onClick={() => { setSetupOpen(true); setSidebarOpen(false); }} style={{ ...gBtn, width: "100%", gap: 8, padding: "8px 10px", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 8, justifyContent: "flex-start" }}>
              <Settings size={14} /><span style={{ fontSize: 12 }}>Bot Settings</span>
            </button>
          </div>
        </aside>

        {/* Content */}
        <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Toolbar */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: "var(--bg2)", borderBottom: "1px solid var(--border)", flexShrink: 0, flexWrap: "wrap" }}>
            <span style={{ fontFamily: "Syne,sans-serif", fontWeight: 600, fontSize: 14 }}>{viewTitle}</span>
            <div style={{ flex: 1, minWidth: 100, position: "relative" }}>
              <Search size={13} style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", color: "var(--text3)", pointerEvents: "none" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" style={{ ...inp, paddingLeft: 28, width: "100%" }} />
            </div>
            <select value={filterType} onChange={e => setFilterType(e.target.value as FileType | "")} style={{ ...inp, cursor: "pointer", fontSize: 12 }}>
              <option value="">All</option>
              {(["image","video","audio","document","archive"] as FileType[]).map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
            </select>
            <div style={{ display: "flex", background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 6, overflow: "hidden" }}>
              {(["grid","list"] as Layout[]).map(l => (
                <button key={l} onClick={() => setLayout(l)} style={{ padding: "6px 8px", cursor: "pointer", border: "none", background: layout === l ? "var(--accent-glow)" : "transparent", color: layout === l ? "var(--accent)" : "var(--text3)", display: "flex", alignItems: "center" }}>
                  {l === "grid" ? <Grid3X3 size={14} /> : <List size={14} />}
                </button>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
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
                  <div style={{ height: "100%", width: `${u.progress}%`, background: "var(--accent)", borderRadius: 2, transition: "width 0.3s ease" }} />
                </div>
              </div>
            ))}

            {view === "home" && (
              <>
                {/* Stats */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
                  {[{l:"Total Files",v:files.length,c:"var(--accent)"},{l:"Storage Used",v:formatSize(totalSize),c:"var(--green)"},{l:"Photos",v:files.filter(f=>f.type==="image").length,c:"#9b5cff"},{l:"Videos",v:files.filter(f=>f.type==="video").length,c:"var(--amber)"}].map(s => (
                    <div key={s.l} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px" }}>
                      <div style={{ fontSize: 11, color: "var(--text3)", marginBottom: 4 }}>{s.l}</div>
                      <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "Syne,sans-serif", color: s.c }}>{s.v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginBottom: 18 }}>
  <div
    style={{
      fontSize: 13,
      fontWeight: 600,
      fontFamily: "Syne,sans-serif",
      marginBottom: 10,
    }}
  >
    My Space
  </div>

  <button
    onClick={() => {
  const defaultGroup = groups.find(g => g.isDefault);

  if (defaultGroup) {
    router.push(`/g/${defaultGroup.id}`);
  }
}}
    style={{
      width: "100%",
      background: "var(--bg2)",
      border: "1px solid var(--border)",
      borderRadius: 16,
      padding: 18,
      textAlign: "left",
      cursor: "pointer",
      color: "var(--text)",
    }}
  >
    <div
      style={{
        width: 56,
        height: 56,
        borderRadius: 16,
        background: "var(--accent-glow)",
        color: "var(--accent)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
      }}
    >
      <FolderOpen size={28} />
    </div>

    <div
      style={{
        fontSize: 18,
        fontWeight: 700,
        fontFamily: "Syne,sans-serif",
      }}
    >
      
  {groups.find(g => g.isDefault)?.name ?? "MemoryLane"}

    </div>

    <div
      style={{
        marginTop: 4,
        fontSize: 13,
        color: "var(--text3)",
      }}
    >
      {groups.find(g => g.isDefault)
  ? `${files.length} files · ${formatSize(totalSize)}`
  : "Creating your space..."}
    </div>
  </button>
</div>
                {/* Albums */}
                <div style={{ marginBottom: 18 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, fontFamily: "Syne,sans-serif" }}>Albums</span>
                    <button onClick={() => navTo("all")} style={{ fontSize: 12, color: "var(--accent)", background: "none", border: "none", cursor: "pointer" }}>All files</button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 10 }}>
                    {ALBUMS.map(a => (
                      <button key={a} onClick={() => navTo(`album:${a}` as View)} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 12px", textAlign: "left", cursor: "pointer", fontFamily: "DM Sans,sans-serif", color: "var(--text)" }}>
                        <div style={{ width: 34, height: 34, borderRadius: 9, background: `${ALBUM_COLORS[a]}22`, color: ALBUM_COLORS[a], display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                          <FolderOpen size={17} />
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 600, fontFamily: "Syne,sans-serif" }}>{a}</div>
                        <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>{albumCounts[a]||0} files</div>
                      </button>
                    ))}
                  </div>
                </div>
                <div id="groups-section" style={{ marginBottom: 18 }}>
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    }}
  >
    <span
      style={{
        fontSize: 13,
        fontWeight: 600,
        fontFamily: "Syne,sans-serif",
      }}
    >
      Groups
    </span>

    <button
      onClick={() => router.push("/groups")}
      style={{
        background: "none",
        border: "none",
        color: "var(--accent)",
        cursor: "pointer",
        fontSize: 12,
      }}
    >
      Manage
    </button>
  </div>

  {groups.filter(g => !g.isDefault).length === 0 ? (
    <div
      style={{
        background: "var(--bg2)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 18,
        textAlign: "center",
        color: "var(--text3)",
      }}
    >
      No shared groups yet
    </div>
  ) : (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          "repeat(auto-fill,minmax(160px,1fr))",
        gap: 10,
      }}
    >
      {groups
        .filter(g => !g.isDefault)
        .map((g, i) => (
          <button
            key={g.id}
            onClick={() => router.push(`/g/${g.id}`)}
            style={{
              background: "var(--bg2)",
              border: "1px solid var(--border)",
              borderRadius: 14,
              padding: 16,
              textAlign: "left",
              cursor: "pointer",
              color: "var(--text)",
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: `${Object.values(ALBUM_COLORS)[i % Object.values(ALBUM_COLORS).length]}22`,
                color: Object.values(ALBUM_COLORS)[i % Object.values(ALBUM_COLORS).length],
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Users size={20} />
            </div>

            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                fontFamily: "Syne,sans-serif",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {g.name}
            </div>

            <div
              style={{
                marginTop: 4,
                fontSize: 11,
                color: "var(--text3)",
              }}
            >
              {g.role === "admin" ? "Admin" : "Member"}
            </div>
          </button>
        ))}
    </div>
  )}
</div>
                {/* Recent */}
                {files.length > 0 ? (
                  <>
                    <div style={{ fontSize: 13, fontWeight: 600, fontFamily: "Syne,sans-serif", marginBottom: 10 }}>Recent</div>
                    <FilesView files={files.slice(0,8)} layout={layout} onDownload={downloadFile} onDelete={deleteFile} />
                  </>
                ) : <EmptyState />}
              </>
            )}

            {view === "upload" && (
              <>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files); }}
                  style={{ border: `2px dashed ${dragging ? "var(--accent)" : "var(--border2)"}`, borderRadius: 14, padding: "2.5rem 1rem", textAlign: "center", cursor: "pointer", background: dragging ? "var(--accent-glow)" : "transparent", marginBottom: 20, transition: "all 0.2s" }}
                >
                  <div style={{ width: 52, height: 52, background: "var(--accent-glow)", borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                    <Upload size={24} style={{ color: "var(--accent)" }} />
                  </div>
                  <p style={{ fontSize: 15, fontWeight: 600, fontFamily: "Syne,sans-serif", marginBottom: 6 }}>Tap to select files</p>
                  <p style={{ fontSize: 12, color: "var(--text3)" }}>Any file type · Up to 2GB · Unlimited storage</p>
                </div>
                <input ref={fileInputRef} type="file" multiple style={{ display: "none" }} onChange={e => e.target.files && uploadFiles(e.target.files)} />
                {files.length > 0 && (
                  <>
                    <div style={{ fontSize: 13, fontWeight: 600, fontFamily: "Syne,sans-serif", marginBottom: 10 }}>Recently uploaded</div>
                    <FilesView files={files.slice(0,6)} layout={layout} onDownload={downloadFile} onDelete={deleteFile} />
                  </>
                )}
              </>
            )}

            {(view === "all" || view.startsWith("album:")) && (
              filteredFiles.length === 0 ? <EmptyState /> :
              <FilesView files={filteredFiles} layout={layout} onDownload={downloadFile} onDelete={deleteFile} />
            )}
          </div>
        </main>
      </div>

      {/* Bottom nav */}
      <nav style={{ display: "flex", background: "var(--bg2)", borderTop: "1px solid var(--border)", padding: "8px 0 14px", position: "sticky", bottom: 0, zIndex: 40 }}>
        {([["home","Home",<Home key="h" size={20}/>],["all","Files",<FolderOpen key="f" size={20}/>],["upload","Upload",<Upload key="u" size={20}/>]] as [View,string,React.ReactNode][]).map(([v,label,icon]) => (
          <button key={v} onClick={() => navTo(v)} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", cursor: "pointer", color: view === v ? "var(--accent)" : "var(--text3)", fontSize: 10, fontFamily: "DM Sans,sans-serif", padding: "4px 0" }}>
            {icon}{label}
          </button>
        ))}
        <button
  onClick={() =>
  document
    .getElementById("groups-section")
    ?.scrollIntoView({ behavior: "smooth" })
}
  style={{
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 3,
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "var(--text3)",
    fontSize: 10,
    fontFamily: "DM Sans,sans-serif",
    padding: "4px 0"
  }}
>
  <Users size={20} />
  Groups
</button>

<button
  onClick={() => setSetupOpen(true)}
  style={{
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 3,
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "var(--text3)",
    fontSize: 10,
    fontFamily: "DM Sans,sans-serif",
    padding: "4px 0"
  }}
>
  <Settings size={20} />
  Settings
</button>
      </nav>

      {/* Setup modal */}
      {setupOpen && <SetupModal onClose={() => setSetupOpen(false)} />}

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 80, left: "50%", transform: "translateX(-50%)", background: "var(--bg3)", border: `1px solid ${toast.type === "error" ? "var(--red)" : "var(--green)"}`, borderRadius: 10, padding: "10px 16px", display: "flex", alignItems: "center", gap: 8, fontSize: 13, zIndex: 200, whiteSpace: "nowrap", maxWidth: "90vw", boxShadow: "0 4px 24px rgba(0,0,0,0.4)" }}>
          {toast.type === "error" ? <AlertCircle size={15} style={{ color: "var(--red)", flexShrink: 0 }} /> : <CheckCircle size={15} style={{ color: "var(--green)", flexShrink: 0 }} />}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{toast.msg}</span>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function FilesView({ files, layout, onDownload, onDelete }: { files: TeleFile[]; layout: Layout; onDownload:(f:TeleFile)=>void; onDelete:(f:TeleFile)=>void }) {
  if (layout === "list") return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {files.map(f => (
        <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: typeBg(f.type), color: typeColor(f.type), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <FileIcon type={f.type} size={17} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
            <div style={{ fontSize: 11, color: "var(--text3)" }}>{formatSize(f.size)} · {timeAgo(f.uploadedAt)}</div>
          </div>
          <button onClick={() => onDownload(f)} style={iBtn}><Download size={13} /></button>
          <button onClick={() => onDelete(f)} style={{ ...iBtn, color: "var(--red)" }}><Trash2 size={13} /></button>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(148px,1fr))", gap: 10 }}>
      {files.map(f => (
        <div key={f.id} style={{ background: "var(--bg2)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
          <div style={{ height: 100, background: typeBg(f.type), display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {f.thumb ? <img src={f.thumb} alt={f.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <div style={{ color: typeColor(f.type) }}><FileIcon type={f.type} size={36} /></div>}
          </div>
          <div style={{ padding: "8px 10px" }}>
            <div style={{ fontSize: 12, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 2 }}>{f.name}</div>
            <div style={{ fontSize: 10, color: "var(--text3)", marginBottom: 8 }}>{formatSize(f.size)}</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button onClick={() => onDownload(f)} style={{ ...sBtn, flex: 1 }}><Download size={12} /></button>
              <button onClick={() => onDelete(f)} style={{ ...sBtn, color: "var(--red)", flex: 1 }}><Trash2 size={12} /></button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div style={{ textAlign: "center", padding: "3rem 1rem", color: "var(--text3)" }}>
      <FolderOpen size={48} style={{ margin: "0 auto 12px", opacity: 0.3 }} />
      <p style={{ fontSize: 14, marginBottom: 4 }}>No files yet</p>
      <span style={{ fontSize: 12 }}>Upload some files to get started</span>
    </div>
  );
}

function SetupModal({ onClose }: { onClose: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "flex-end", zIndex: 100 }}>
      <div style={{ background: "var(--bg2)", borderTop: "1px solid var(--border2)", borderRadius: "16px 16px 0 0", padding: "20px 20px 36px", width: "100%", maxWidth: 500, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ fontFamily: "Syne,sans-serif", fontWeight: 700, fontSize: 17 }}>Bot Settings</h2>
          <button onClick={onClose} style={gBtn}><X size={18} /></button>
        </div>
        <p style={{ fontSize: 13, color: "var(--text2)", marginBottom: 18, lineHeight: 1.6 }}>
          Set your credentials in <code style={{ fontFamily: "DM Mono,monospace", fontSize: 12, background: "var(--bg3)", padding: "1px 6px", borderRadius: 4 }}>.env.local</code> and redeploy.
        </p>
        {[
          { label: "TELEGRAM_BOT_TOKEN", hint: "From @BotFather → /newbot" },
          { label: "TELEGRAM_CHAT_ID", hint: "Forward a message to @userinfobot" },
        ].map(({ label, hint }) => (
          <div key={label} style={{ background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 9, padding: "12px 14px", marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontFamily: "DM Mono,monospace", color: "var(--accent)", marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 11, color: "var(--text3)" }}>{hint}</div>
          </div>
        ))}
        <div style={{ background: "var(--bg3)", borderRadius: 9, border: "1px solid var(--border)", padding: "12px 14px", marginTop: 14, marginBottom: 20 }}>
          <pre style={{ fontFamily: "DM Mono,monospace", fontSize: 12, color: "var(--text2)", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{`# .env.local\nTELEGRAM_BOT_TOKEN=your_token_here\nTELEGRAM_CHAT_ID=your_chat_id_here`}</pre>
        </div>
        <button onClick={onClose} style={{ ...aBtn, width: "100%", justifyContent: "center" }}>Got it</button>
      </div>
    </div>
  );
}

const gBtn: React.CSSProperties = { background: "none", border: "none", cursor: "pointer", color: "var(--text2)", display: "flex", alignItems: "center", padding: 6, borderRadius: 7 };
const aBtn: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, background: "var(--accent)", color: "white", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "DM Sans,sans-serif" };
const nItem = (active: boolean): React.CSSProperties => ({ display: "flex", alignItems: "center", gap: 9, width: "100%", padding: "9px 16px", fontSize: 13, fontFamily: "DM Sans,sans-serif", color: active ? "var(--accent)" : "var(--text2)", background: active ? "var(--accent-glow)" : "none", border: "none", borderLeft: `2px solid ${active ? "var(--accent)" : "transparent"}`, cursor: "pointer" });
const inp: React.CSSProperties = { background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 7, padding: "7px 10px", fontSize: 13, color: "var(--text)", fontFamily: "DM Sans,sans-serif", outline: "none" };
const iBtn: React.CSSProperties = { width: 30, height: 30, borderRadius: 7, border: "1px solid var(--border)", background: "var(--bg4)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "var(--text2)", flexShrink: 0 };
const sBtn: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", padding: 6, background: "var(--bg3)", border: "1px solid var(--border)", borderRadius: 7, cursor: "pointer", color: "var(--text2)" };

// ─── Groups Dashboard Component (add to bottom of page.tsx) ───
export function GroupsDashboard() {
  // This is imported and used inside the main page
  return null;
}