"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

/** If IndexedDB/Auth never resolves, unblock the UI. */
const AUTH_READY_TIMEOUT_MS = 8_000;

type AuthContextValue = {
  user: User | null;
  uid: string | null;
  ready: boolean;
  /** True when we gave up waiting for Firebase Auth. */
  authTimedOut: boolean;
  error: string | null;
  retryAuth: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(error: unknown): string {
  if (typeof error === "object" && error && "code" in error) {
    const code = String((error as { code: string }).code);
    switch (code) {
      case "auth/operation-not-allowed":
        return "Anonymous sign-in is disabled in Firebase. Enable it under Authentication → Sign-in method.";
      case "auth/unauthorized-domain":
        return "This domain is not authorized for Firebase Auth. Add it under Authentication → Settings → Authorized domains.";
      case "auth/network-request-failed":
        return "Network error. Check your connection.";
      case "auth/too-many-requests":
        return "Too many attempts. Try again later.";
      default:
        break;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not connect to Firebase Auth.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [authTimedOut, setAuthTimedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authEpoch, setAuthEpoch] = useState(0);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    let sawAuthEvent = false;

    const timeoutId = setTimeout(() => {
      if (cancelled || sawAuthEvent) return;
      console.warn(
        "[PipelineParty] Firebase Auth did not become ready in time; continuing without a session.",
      );
      setAuthTimedOut(true);
      setReady(true);
    }, AUTH_READY_TIMEOUT_MS);

    try {
      const auth = getFirebaseAuth();
      unsub = onAuthStateChanged(
        auth,
        async (next) => {
          sawAuthEvent = true;
          clearTimeout(timeoutId);
          setAuthTimedOut(false);

          if (next) {
            if (!cancelled) {
              setUser(next);
              setError(null);
              setReady(true);
            }
            return;
          }

          try {
            const cred = await signInAnonymously(auth);
            if (!cancelled) {
              setUser(cred.user);
              setError(null);
              setReady(true);
            }
          } catch (err) {
            if (!cancelled) {
              setUser(null);
              setError(mapAuthError(err));
              setReady(true);
            }
          }
        },
        (err) => {
          sawAuthEvent = true;
          clearTimeout(timeoutId);
          if (!cancelled) {
            setError(mapAuthError(err));
            setReady(true);
          }
        },
      );
    } catch (err) {
      clearTimeout(timeoutId);
      // Defer so we don't call setState synchronously inside the effect body.
      queueMicrotask(() => {
        if (!cancelled) {
          setError(mapAuthError(err));
          setReady(true);
        }
      });
    }

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      unsub?.();
    };
  }, [authEpoch]);

  const retryAuth = useCallback(() => {
    setReady(false);
    setAuthTimedOut(false);
    setError(null);
    setAuthEpoch((n) => n + 1);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      uid: user?.uid ?? null,
      ready,
      authTimedOut,
      error,
      retryAuth,
    }),
    [user, ready, authTimedOut, error, retryAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
