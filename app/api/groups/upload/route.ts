import { NextRequest, NextResponse } from "next/server";
import { uploadFileToChannel } from "@/lib/mtproto";
import { detectType } from "@/lib/types";
import { requireAuth, getGroupOwnerUid } from "@/lib/apiAuth";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const form = await req.formData();
    const file = form.get("file") as File;
    const channelId = form.get("channelId") as string;
    const accessHash = form.get("accessHash") as string;
    const uploadedBy = form.get("uploadedBy") as string;
    const groupId = form.get("groupId") as string;

    if (!file || !channelId || !accessHash) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Use owner's Telegram session, not the uploader's
    const ownerUid = await getGroupOwnerUid(groupId, auth.uid);

    const type = detectType(file.name, file.type);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const caption = `📁 ${file.name}\n👤 ${uploadedBy || "Unknown"}\n📦 ${(file.size / 1024).toFixed(1)} KB`;

    const { messageId, fileId } = await uploadFileToChannel(
      ownerUid, channelId, accessHash, buffer, file.name, caption, file.type
    );

    return NextResponse.json({ messageId, fileId, type });
  } catch (e: any) {
    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json({ error: "TELEGRAM_LOGIN_REQUIRED" }, { status: 401 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
