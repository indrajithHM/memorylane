import { NextRequest, NextResponse } from "next/server";
import { createChannel } from "@/lib/mtproto";
//import { saveGroupToFirebase } from "@/lib/firebase";
import { Group } from "@/lib/firebase";
import { requireAuth } from "@/lib/apiAuth";
import { adminDb } from "@/lib/firebaseAdmin";
import { createGroup } from "@/lib/firebaseServer";


export const runtime = "nodejs";
export const maxDuration = 60;

function generateCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export async function POST(req: NextRequest) {
  try {
    // Verify Firebase auth
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const ownerUid = auth.uid;

    const {
  name,
  description,
  createdBy,
  createdByUserId,
  isDefault = false,
} = await req.json();
    if (!name || !createdBy) {
      return NextResponse.json({ error: "Name and creator required" }, { status: 400 });
    }

    // Create Telegram channel using owner's session
    const { channelId, accessHash, inviteLink } = await createChannel(
      ownerUid,
      name,
      description || `MemoryLane group: ${name}`
    );

    const appInviteCode = generateCode();

    const groupData: Omit<Group, "id"> = {
      name,
      description: description || "",
      ownerUid,               // v2: store owner's Firebase UID
      channelId,
      accessHash,
      inviteLink,
      appInviteCode,
      createdBy,
      createdByUserId,
      isDefault,
      createdAt: Date.now(),
      members: {
        [createdByUserId]: { name: createdBy, joinedAt: Date.now(), userId: createdByUserId, role: "admin" },
      },
      files: {},
    };

    //const { push, ref, getDatabase } = await import("firebase/database");
    //const { initializeApp, getApps } = await import("firebase/app");
    // const firebaseConfig = {
    //   apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    //   authDomain: `${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com`,
    //   databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    //   projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    //   appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    // };
    // const app2 = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    // const db = getDatabase(app2);
    // const groupRef = push(ref(db, "groups"));
    // const groupId = groupRef.key!;
    const groupRef = adminDb.ref("groups").push();
const groupId = groupRef.key!;
   await createGroup(groupId, groupData);
    if (isDefault) {
  await adminDb.ref(`users/${ownerUid}`).update({
    defaultGroupId: groupId,
  });
}
    return NextResponse.json({ groupId, appInviteCode, inviteLink, channelId, accessHash });
  } catch (e: any) {
    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json({ error: "TELEGRAM_LOGIN_REQUIRED" }, { status: 401 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
