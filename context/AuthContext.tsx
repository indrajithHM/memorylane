"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebaseAuth";
import { get, ref } from "firebase/database";
import { db } from "@/lib/firebase";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  telegramConnected: boolean;
  refreshTelegramStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  telegramConnected: false,
  refreshTelegramStatus: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [telegramConnected, setTelegramConnected] = useState(false);

  async function checkTelegram(uid: string) {
    try {
      const snap = await get(ref(db, `users/${uid}/telegram/connected`));
      setTelegramConnected(snap.exists() && snap.val() === true);
    } catch {
      setTelegramConnected(false);
    }
  }

  async function refreshTelegramStatus() {
    if (user) await checkTelegram(user.uid);
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await checkTelegram(u.uid);
      } else {
        setTelegramConnected(false);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, telegramConnected, refreshTelegramStatus }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
