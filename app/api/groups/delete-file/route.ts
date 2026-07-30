import { NextRequest, NextResponse } from "next/server";
import { deleteChannelMessage } from "@/lib/mtproto";
//import { deleteFileFromGroup } from "@/lib/firebase";
import { requireAuth, getGroupOwnerUid } from "@/lib/apiAuth";
import { deleteGroupFile } from "@/lib/firebaseServer";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { groupId, fileId, channelId, accessHash, messageId } = await req.json();

    // Always use the owner's Telegram session to delete messages
    const ownerUid = await getGroupOwnerUid(groupId, auth.uid);

    await deleteChannelMessage(ownerUid, channelId, accessHash, messageId);
    //await deleteFileFromGroup(groupId, fileId);
    await deleteGroupFile(groupId, fileId);

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json({ error: "TELEGRAM_LOGIN_REQUIRED" }, { status: 401 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
