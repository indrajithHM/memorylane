import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { getTelegramSessionForUser } from "@/lib/firebase";

export const runtime = "nodejs";

// Returns whether the authenticated user has a Telegram session
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ("error" in auth) {
    return NextResponse.json({ loggedIn: false }, { status: 401 });
  }
  const session = await getTelegramSessionForUser(auth.uid);
  return NextResponse.json({ loggedIn: !!session });
}
