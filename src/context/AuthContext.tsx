"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";

export interface UserSession {
  id: string;
  email: string;
  fullName: string;
  role: "APPLICANT" | "EMPLOYER" | "HR_RECRUITER" | "ADMIN";
  status: string;
  phone?: string | null;
  applicant?: {
    id: string;
    isEntitled: boolean;
    currentCity: string;
    currentState: string;
    totalExperienceYears: number;
  } | null;
  employer?: {
    id: string;
    organizationName: string;
    isVerified: boolean;
  } | null;
  hrRecruiter?: {
    id: string;
    approvalStatus: string;
    activeVacanciesCount: number;
  } | null;
}

interface AuthContextType {
  user: UserSession | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (data: Record<string, unknown>) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchSession = async () => {
    try {
      const data = await apiFetch<{ user: UserSession | null }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch<{ user: UserSession | null }>("/api/auth/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await fetchSession();
      return { success: true };
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Network error during login";
      return { success: false, error: message };
    }
  };

  const register = async (formData: Record<string, unknown>) => {
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      await apiFetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(formData),
      });
      await fetchSession();
      return { success: true };
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Network error during registration";
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/login");
    } catch {
      router.push("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser: fetchSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
