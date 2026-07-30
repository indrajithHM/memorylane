import { adminDb } from "@/lib/firebaseAdmin";
import { Group, GroupMember, GroupFile } from "@/lib/firebase";

/* ---------------- Telegram ---------------- */

export async function saveTelegramSessionForUser(
  uid: string,
  session: string,
  phone: string
) {
  await adminDb.ref(`users/${uid}/telegram`).set({
    connected: true,
    phone,
    session,
    updatedAt: Date.now(),
  });
}

export async function getTelegramSessionForUser(
  uid: string
): Promise<string | null> {
  const snap = await adminDb
    .ref(`users/${uid}/telegram/session`)
    .get();

  return snap.exists() ? snap.val() : null;
}

export async function clearTelegramSessionForUser(uid: string) {
  await adminDb.ref(`users/${uid}/telegram`).remove();

  await adminDb.ref(`users/${uid}`).update({
    telegramConnected: false,
  });
}

export async function saveUserProfile(
  uid: string,
  data: {
    displayName: string;
    email: string;
    photoURL?: string;
  }
) {
  await adminDb.ref(`users/${uid}`).update({
    ...data,
    updatedAt: Date.now(),
  });
}

/* ---------------- Groups ---------------- */
export async function getGroup(groupId: string) {
  const snap = await adminDb.ref(`groups/${groupId}`).get();

  if (!snap.exists()) {
    throw new Error("Group not found");
  }

  return {
    id: groupId,
    ...snap.val(),
  };
}
export async function createGroup(
  groupId: string,
  group: Omit<Group, "id">
) {
  await adminDb.ref(`groups/${groupId}`).set(group);
  await adminDb.ref(`inviteCodes/${group.appInviteCode}`).set(groupId);
}

export async function deleteGroup(
  groupId: string,
  inviteCode: string
) {
  await adminDb.ref(`groups/${groupId}`).remove();
  await adminDb.ref(`inviteCodes/${inviteCode}`).remove();
}

export async function deleteGroupFile(
  groupId: string,
  fileId: string
) {
  await adminDb.ref(`groups/${groupId}/files/${fileId}`).remove();
}

export async function addMember(
  groupId: string,
  member: GroupMember
) {
  await adminDb
    .ref(`groups/${groupId}/members/${member.userId}`)
    .set(member);
}

export async function updateGroupName(
  groupId: string,
  name: string
) {
  await adminDb.ref(`groups/${groupId}/name`).set(name);
}

export async function addFile(
  groupId: string,
  file: Omit<GroupFile, "id">
) {
  const fileRef = adminDb
    .ref(`groups/${groupId}/files`)
    .push();

  await fileRef.set(file);

  return fileRef.key!;
}

/* ---------------- Read helpers ---------------- */

export async function getGroupById(
  groupId: string
): Promise<Group | null> {
  const snap = await adminDb.ref(`groups/${groupId}`).get();

  if (!snap.exists()) {
    return null;
  }

  return {
    id: groupId,
    ...snap.val(),
  } as Group;
}

export async function getGroupByCode(
  code: string
): Promise<Group | null> {
  const snap = await adminDb
    .ref(`inviteCodes/${code.toUpperCase()}`)
    .get();

  if (!snap.exists()) {
    return null;
  }

  return getGroupById(snap.val());
}