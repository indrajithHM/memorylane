import { NextRequest, NextResponse } from "next/server";
import { deleteChannel } from "@/lib/mtproto";
//import { deleteGroupFromFirebase } from "@/lib/firebase";
import { requireAuth, getGroupOwnerUid } from "@/lib/apiAuth";
import { deleteGroup } from "@/lib/firebaseServer";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { groupId, channelId, accessHash, appInviteCode } = await req.json();

    // Only the owner (admin) can delete — use their session
    const ownerUid = await getGroupOwnerUid(groupId, auth.uid);
    if (ownerUid !== auth.uid) {
      return NextResponse.json({ error: "Only the group owner can delete it" }, { status: 403 });
    }

    await deleteChannel(ownerUid, channelId, accessHash);
    //await deleteGroupFromFirebase(groupId, appInviteCode);
await deleteGroup(groupId, appInviteCode);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e.message === "TELEGRAM_LOGIN_REQUIRED") {
      return NextResponse.json({ error: "TELEGRAM_LOGIN_REQUIRED" }, { status: 401 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
