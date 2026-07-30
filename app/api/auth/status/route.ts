import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { getTelegramSessionForUser } from "@/lib/firebase";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) {
    return NextResponse.json({ loggedIn: false, telegramConnected: false });
  }

  const session = await getTelegramSessionForUser(auth.uid);
  return NextResponse.json({
    loggedIn: true,
    uid: auth.uid,
    telegramConnected: !!session,
  });
}
