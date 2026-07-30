import { NextRequest } from "next/server";
import { getDatabase, ref, get } from "firebase/database";
import { initializeApp, getApps, getApp } from "firebase/app";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: `${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function getDb() {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

  return getDatabase(app);
}

export interface AuthResult {
  success: true;
  uid: string;
  idToken: string;
}

export interface AuthError {
  success: false;
  error: string;
  status: number;
}

export type RequireAuthResult = AuthResult | AuthError;

/**
 * Verify the Firebase ID token from the Authorization header.
 *
 * Returns:
 * - { success: true, uid }
 * - { success: false, error, status }
 */
export async function requireAuth(
  req: NextRequest
): Promise<RequireAuthResult> {
  const authHeader = req.headers.get("authorization") ?? "";

  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return {
      success: false,
      error: "Unauthorized: missing token",
      status: 401,
    };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          idToken: token,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok || !data.users?.[0]?.localId) {
      return {
        success: false,
        error: "Unauthorized: invalid token",
        status: 401,
      };
    }

    return {
      success: true,
      uid: data.users[0].localId,
      idToken: token, 
    };
  } catch (error) {
    console.error("Auth verification error:", error);

    return {
      success: false,
      error: "Unauthorized: token verification failed",
      status: 401,
    };
  }
}

/**
 * Get the owner UID for a group.
 * Falls back to the current UID for legacy groups.
 */
export async function getGroupOwnerUid(
  groupId: string,
  fallbackUid: string
): Promise<string> {
  const db = getDb();

  const snapshot = await get(
    ref(db, `groups/${groupId}/ownerUid`)
  );

  return snapshot.exists()
    ? snapshot.val()
    : fallbackUid;
}