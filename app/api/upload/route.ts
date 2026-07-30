import { NextRequest, NextResponse } from "next/server";
import { uploadFileToChannel } from "@/lib/mtproto";
import { detectType, suggestAlbum } from "@/lib/types";
import { requireAuth } from "@/lib/apiAuth";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const uid = auth.uid;

    const form = await req.formData();

    const file = form.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "No file" },
        { status: 400 }
      );
    }

    // ----------------------------
    // Get user's default group
    // ----------------------------

    const defaultGroupSnap = await adminDb
      .ref(`users/${uid}/defaultGroupId`)
      .get();

    if (!defaultGroupSnap.exists()) {
      return NextResponse.json(
        { error: "Default group not found" },
        { status: 404 }
      );
    }

    const groupId = defaultGroupSnap.val();

    const groupSnap = await adminDb
      .ref(`groups/${groupId}`)
      .get();

    if (!groupSnap.exists()) {
      return NextResponse.json(
        { error: "Group not found" },
        { status: 404 }
      );
    }

    const group = groupSnap.val();

    // ----------------------------
    // Upload
    // ----------------------------

    const buffer = Buffer.from(await file.arrayBuffer());

    const type = detectType(file.name, file.type);

    const caption =
      `📁 ${file.name}\n` +
      `📦 ${(file.size / 1024).toFixed(1)} KB\n` +
      `🗂 ${suggestAlbum(type)}`;

    const { messageId, fileId } =
      await uploadFileToChannel(
        uid,
        group.channelId,
        group.accessHash,
        buffer,
        file.name,
        caption,
        file.type
      );

    return NextResponse.json({
        fileId,
        messageId,
        type,
        album: suggestAlbum(type),
        groupId,
    });

  } catch (e: any) {

    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json(
        { error: "TELEGRAM_LOGIN_REQUIRED" },
        { status: 401 }
      );
    }

    console.error(e);

    return NextResponse.json(
      { error: e.message },
      { status: 500 }
    );
  }
}