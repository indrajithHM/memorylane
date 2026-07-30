import { NextRequest, NextResponse } from "next/server";

const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");

import { authSessions } from "@/lib/telegramAuth";
import { requireAuth } from "@/lib/apiAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);

    if (!auth.success) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const { phone } = await req.json();

    if (!phone) {
      return NextResponse.json(
        { error: "Phone required" },
        { status: 400 }
      );
    }

    const apiId = Number(process.env.TELEGRAM_API_ID);
    const apiHash = process.env.TELEGRAM_API_HASH;

    if (!apiId || Number.isNaN(apiId)) {
      return NextResponse.json(
        { error: "Invalid TELEGRAM_API_ID" },
        { status: 500 }
      );
    }

    if (!apiHash) {
      return NextResponse.json(
        { error: "Missing TELEGRAM_API_HASH" },
        { status: 500 }
      );
    }

    const client = new TelegramClient(
      new StringSession(""),
      apiId,
      apiHash,
      {
        connectionRetries: 3,
      }
    );

    await client.connect();

    const result = await client.sendCode(
      {
        apiId,
        apiHash,
      },
      phone
    );

    authSessions.set(`${auth.uid}:${phone}`, {
      client,
      phoneCodeHash: result.phoneCodeHash,
    });

    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error("SEND CODE ERROR:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Internal server error",
      },
      { status: 500 }
    );
  }
}