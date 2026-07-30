import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { getGroup } from "@/lib/firebaseServer";
import { deleteMessageFromChannel } from "@/lib/mtproto";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { groupId, messageId } = await req.json();

    if (!groupId || !messageId) {
      return NextResponse.json(
        { error: "Missing groupId or messageId" },
        { status: 400 }
      );
    }

    const group = await getGroup(groupId);

    await deleteMessageFromChannel(
      auth.uid,
      group.channelId,
      group.accessHash,
      Number(messageId)
    );

    return NextResponse.json({
      success: true,
    });

  } catch (e: any) {
    return NextResponse.json(
      { error: e.message },
      { status: 500 }
    );
  }
}