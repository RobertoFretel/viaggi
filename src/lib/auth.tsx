import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import type { MeUser } from "./types";

interface AuthResponse {
  token?: string;
  user?: MeUser;
}

async function postAuth<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    let message = `Errore ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string; error?: string };
      message = data.message ?? data.error ?? message;
    } catch {
      // keep status message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export function signIn(email: string, password: string): Promise<AuthResponse> {
  return postAuth<AuthResponse>("sign-in/email", { email, password });
}

export function signUp(input: {
  name: string;
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return postAuth<AuthResponse>("sign-up/email", input);
}

export async function signOut(): Promise<void> {
  await postAuth<unknown>("sign-out", {});
}

interface SessionContextValue {
  user: MeUser | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
  setUser: (user: MeUser | null) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MeUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/me");
        if (!active) return;
        setUser(response.ok ? ((await response.json()) as MeUser) : null);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const refresh = async () => {
    try {
      const response = await fetch("/api/me");
      setUser(response.ok ? ((await response.json()) as MeUser) : null);
    } catch {
      setUser(null);
    }
  };

  return (
    <SessionContext.Provider value={{ user, isLoading, refresh, setUser }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession deve essere usato dentro SessionProvider");
  }
  return context;
}