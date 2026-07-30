import { NextRequest, NextResponse } from "next/server";
import { getFileDownloadBuffer } from "@/lib/mtproto";
import { requireAuth, getGroupOwnerUid } from "@/lib/apiAuth";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const channelId = req.nextUrl.searchParams.get("channelId")!;
    const accessHash = req.nextUrl.searchParams.get("accessHash")!;
    const messageId = parseInt(req.nextUrl.searchParams.get("messageId")!);
    const fileName = req.nextUrl.searchParams.get("fileName") || "file";
    const groupId = req.nextUrl.searchParams.get("groupId") || "";

    if (!channelId || !accessHash || !messageId) {
      return NextResponse.json({ error: "Missing params" }, { status: 400 });
    }

    // Use owner's session to download
    const ownerUid = await getGroupOwnerUid(groupId, auth.uid);
    const buffer = await getFileDownloadBuffer(ownerUid, channelId, accessHash, messageId);
    const uint8 = new Uint8Array(buffer);

    return new NextResponse(uint8, {
      headers: {
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Content-Type": "application/octet-stream",
      },
    });
  } catch (e: any) {
    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json({ error: "TELEGRAM_LOGIN_REQUIRED" }, { status: 401 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
