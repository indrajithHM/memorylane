import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAuth(req);

    if ("error" in auth) {
      return NextResponse.json(
        { error: auth.error },
        { status: auth.status }
      );
    }

    const uid = auth.uid;

    const defaultSnap = await adminDb
      .ref(`users/${uid}/defaultGroupId`)
      .get();

    if (!defaultSnap.exists()) {
      return NextResponse.json(
        { error: "DEFAULT_GROUP_NOT_FOUND" },
        { status: 404 }
      );
    }

    const groupId = defaultSnap.val();

    const groupSnap = await adminDb
      .ref(`groups/${groupId}`)
      .get();

    if (!groupSnap.exists()) {
      return NextResponse.json(
        { error: "GROUP_NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      group: {
        id: groupId,
        ...groupSnap.val(),
      },
    });

  } catch (e: any) {
    return NextResponse.json(
      { error: e.message },
      { status: 500 }
    );
  }
}