import { NextRequest, NextResponse } from "next/server";
import { deleteMessage } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const { messageId } = await req.json();
  if (!messageId) return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
  try {
    const res = await deleteMessage(messageId);
    return NextResponse.json(res);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
