import { auth } from "@/lib/firebaseAuth";

/**
 * Wrapper around fetch that automatically attaches the Firebase ID token
 * and handles auth/Telegram error redirects.
 */
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit) {
  // Attach Firebase auth token if user is signed in
  let headers: Record<string, string> = {
    ...(init?.headers as Record<string, string>),
  };

  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(input, { ...init, headers });

  if (res.status === 401) {
    try {
      const data = await res.json();
      if (data.error === "TELEGRAM_LOGIN_REQUIRED") {
        window.location.href = "/connect-telegram";
        throw new Error("TELEGRAM_LOGIN_REQUIRED");
      }
      if (data.error?.includes("Unauthorized")) {
        window.location.href = "/login";
        throw new Error("UNAUTHORIZED");
      }
    } catch (parseErr) {
      // If JSON parse fails, still redirect
      window.location.href = "/login";
      throw new Error("UNAUTHORIZED");
    }
  }

  return res;
}
