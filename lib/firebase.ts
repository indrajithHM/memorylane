import { initializeApp, getApps } from "firebase/app";
import { getDatabase, ref, set, get, push, update, onValue, off, DataSnapshot, remove } from "firebase/database";



const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: `${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getDatabase(app);

// ── Types ──────────────────────────────────────────────

export interface GroupMember {
  name: string;
  joinedAt: number;
  userId: string;
  role: "admin" | "member";
}

export interface GroupFile {
  id: string;
  name: string;
  type: string;
  size: number;
  fileId: string;
  messageId: number;
  uploadedBy: string;
  uploadedByUserId: string;
  uploadedAt: number;
  thumb?: string;
}

export interface MyGroup {
  id: string;
  name: string;
  role: string;
  appInviteCode: string;
  isDefault?: boolean;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  ownerUid: string;
  channelId: string;
  accessHash: string;
  inviteLink: string;
  appInviteCode: string;
  createdBy: string;
  createdByUserId: string;
  createdAt: number;
  isDefault?: boolean;
  members: Record<string, GroupMember>;
  files: Record<string, GroupFile>;
  
}

// ── v2: Per-user Telegram session helpers ───────────────

export async function saveTelegramSessionForUser(uid: string, session: string, phone: string) {
  await set(ref(db, `users/${uid}/telegram`), {
    connected: true,
    phone,
    session,
    updatedAt: Date.now(),
  });
}

export async function getTelegramSessionForUser(uid: string): Promise<string | null> {
  const snap = await get(ref(db, `users/${uid}/telegram/session`));
  return snap.exists() ? snap.val() : null;
}

export async function clearTelegramSessionForUser(uid: string) {
  await remove(ref(db, `users/${uid}/telegram`));
  await update(ref(db, `users/${uid}`), { telegramConnected: false });
}

export async function saveUserProfile(uid: string, data: { displayName: string; email: string; photoURL?: string }) {
  await update(ref(db, `users/${uid}`), { ...data, updatedAt: Date.now() });
}

// ── Legacy single-session helpers (kept for migration reference) ─────

export async function saveTelegramSession(session: string) {
  await set(ref(db, "config/telegram"), { session, updatedAt: Date.now() });
}

export async function getTelegramSession(): Promise<string | null> {
  const snap = await get(ref(db, "config/telegram/session"));
  return snap.exists() ? snap.val() : null;
}

export async function clearTelegramSession() {
  await remove(ref(db, "config/telegram"));
}

// ── Legacy localStorage helpers (still used in join flow) ───────────

export function getOrCreateUserId(): string {
  const stored = localStorage.getItem("ml_uid");
  if (stored) return stored;
  const uid = "u_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  localStorage.setItem("ml_uid", uid);
  return uid;
}

export function getSavedUserName(): string | null {
  return localStorage.getItem("ml_username");
}

export function saveUserName(name: string) {
  localStorage.setItem("ml_username", name);
}

export function getMyGroups(): MyGroup[] {
  try {
    return JSON.parse(
      localStorage.getItem("ml_mygroups") || "[]"
    ) as MyGroup[];
  } catch {
    return [];
  }
}

export function saveMyGroup(g: MyGroup) {
  const groups = getMyGroups();

  const updated = [
    ...groups.filter(x => x.id !== g.id),
    g,
  ];

  localStorage.setItem(
    "ml_mygroups",
    JSON.stringify(updated)
  );
}

export function removeMyGroup(id: string) {
  const groups = getMyGroups().filter(g => g.id !== id);
  localStorage.setItem("ml_mygroups", JSON.stringify(groups));
}

// ── Firebase group ops ─────────────────────────────────

export async function saveGroupToFirebase(
  group: Omit<Group, "id">,
  groupId: string
): Promise<void> {
  await set(ref(db, `groups/${groupId}`), group);
  await set(ref(db, `inviteCodes/${group.appInviteCode}`), groupId);
}

export async function getGroupByCode(code: string): Promise<Group | null> {
  const snap = await get(ref(db, `inviteCodes/${code.toUpperCase()}`));
  if (!snap.exists()) return null;
  return getGroupById(snap.val() as string);
}

export async function getGroupById(groupId: string): Promise<Group | null> {
  const snap = await get(ref(db, `groups/${groupId}`));
  if (!snap.exists()) return null;
  return { id: groupId, ...snap.val() } as Group;
}

export async function addMemberToGroup(groupId: string, member: GroupMember): Promise<void> {
  await update(ref(db, `groups/${groupId}/members/${member.userId}`), member);
}

export async function addFileToGroup(groupId: string, file: Omit<GroupFile, "id">): Promise<string> {
  const fileRef = push(ref(db, `groups/${groupId}/files`));
  await set(fileRef, file);
  return fileRef.key!;
}

export async function deleteFileFromGroup(groupId: string, fileId: string): Promise<void> {
  await remove(ref(db, `groups/${groupId}/files/${fileId}`));
}

export async function updateGroupName(groupId: string, name: string): Promise<void> {
  await update(ref(db, `groups/${groupId}`), { name });
}

export async function deleteGroupFromFirebase(groupId: string, appInviteCode: string): Promise<void> {
  await remove(ref(db, `groups/${groupId}`));
  await remove(ref(db, `inviteCodes/${appInviteCode}`));
}

// ── Real-time subscription ─────────────────────────────

export function subscribeGroup(groupId: string, cb: (g: Group) => void): () => void {
  const r = ref(db, `groups/${groupId}`);
  const handler = (snap: DataSnapshot) => {
    if (snap.exists()) cb({ id: groupId, ...snap.val() } as Group);
  };
  onValue(r, handler);
  return () => off(r, "value", handler);
}
