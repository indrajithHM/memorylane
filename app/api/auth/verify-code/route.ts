import { NextRequest, NextResponse } from "next/server";
import { StringSession } from "telegram/sessions";
import { Api } from "telegram";
import { computeCheck } from "telegram/Password";
import { authSessions } from "@/lib/telegramAuth";
import { requireAuth } from "@/lib/apiAuth";
import { saveTelegramSessionForUser } from "@/lib/firebaseServer";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    const uid = auth.uid;

    const { phone, code, password } = await req.json();
    if (!phone || !code) {
      return NextResponse.json({ error: "Phone and code required" }, { status: 400 });
    }

    const sessionKey = `${uid}:${phone}`;
    const stored = authSessions.get(sessionKey);

    if (!stored) {
      return NextResponse.json(
        { error: "Login session expired. Request a new code." },
        { status: 400 }
      );
    }

    const client = stored.client;

    try {
      await client.invoke(
        new Api.auth.SignIn({
          phoneNumber: phone,
          phoneCodeHash: stored.phoneCodeHash,
          phoneCode: code,
        })
      );
    } catch (e: any) {
      if (e.errorMessage === "SESSION_PASSWORD_NEEDED") {
        if (!password) {
          return NextResponse.json({ requiresPassword: true }, { status: 200 });
        }
        const passwordInfo = await client.invoke(new Api.account.GetPassword());
        const check = await computeCheck(passwordInfo, password);
        await client.invoke(new Api.auth.CheckPassword({ password: check }));
      } else {
        throw e;
      }
    }

    const sessionString = (client.session as StringSession).save();
    authSessions.delete(sessionKey);

    // Save session under the user's Firebase UID
    await saveTelegramSessionForUser(uid, sessionString, phone);

    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("VERIFY ERROR:", e);
    return NextResponse.json(
      { error: e.message, errorMessage: e.errorMessage },
      { status: 500 }
    );
  }
}
