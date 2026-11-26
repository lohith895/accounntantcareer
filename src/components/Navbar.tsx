"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  Briefcase,
  Building2,
  PlusCircle,
  Menu,
  X,
  UserCheck,
  ShieldCheck,
  User,
  LogOut,
  Bell,
} from "lucide-react";

interface NavNotification {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
}

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState<NavNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, logout, loading } = useAuth();

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<{ data?: NavNotification[]; unreadCount?: number }>("/api/notifications")
      .then((res) => {
        if (!active) return;
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount ?? 0);
      })
      .catch(() => undefined);

    const es = new EventSource("/api/notifications/stream", { withCredentials: true });
    es.onmessage = (ev) => {
      try {
        const item = JSON.parse(ev.data) as NavNotification & { heartbeat?: boolean };
        if (item.heartbeat || !item.id) return;
        setNotifications((prev) => [item, ...prev].slice(0, 20));
        setUnreadCount((c) => c + 1);
      } catch {
        // Ignore malformed SSE payload
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [user]);

  const handleMarkAllRead = async () => {
    await apiFetch("/api/notifications/readall", { method: "POST" }).catch(() => undefined);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const getDashboardHref = () => {
    if (!user) return "/login";
    if (user.role === "ADMIN") return "/admin/dashboard";
    if (user.role === "EMPLOYER") return "/employer/dashboard";
    if (user.role === "HR_RECRUITER") return "/hr/dashboard";
    return "/applicant/dashboard";
  };

  const getRoleBadge = () => {
    if (!user) return null;
    switch (user.role) {
      case "ADMIN":
        return (
          <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Admin
          </span>
        );
      case "EMPLOYER":
        return (
          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
            <Building2 className="w-3 h-3" /> Employer
          </span>
        );
      case "HR_RECRUITER":
        return (
          <span className="text-[10px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full flex items-center gap-1">
            <UserCheck className="w-3 h-3" /> HR Recruiter
          </span>
        );
      case "APPLICANT":
      default:
        return (
          <span className="text-[10px] font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full flex items-center gap-1">
            <User className="w-3 h-3" /> Accountant
          </span>
        );
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900 flex items-center">
                Accountants<span className="text-blue-600">Career</span>
                <span className="text-xs text-blue-600 font-bold">.com</span>
              </span>
              <p className="text-[10px] text-slate-500 -mt-0.5 font-medium">
                AP & Telangana Accountant Recruitment Ecosystem
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-700">
            <Link href="/jobs" className="hover:text-blue-600 transition-colors">
              Jobs
            </Link>
            <Link href="/success-stories" className="hover:text-blue-600 transition-colors">
              Success stories
            </Link>
            <Link href="/enhance-skills" className="hover:text-blue-600 transition-colors">
              Enhance Skills
            </Link>
            <Link href="/salary-guide" className="hover:text-blue-600 transition-colors">
              Salary Guide
            </Link>
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            {!loading && user ? (
              <div className="flex items-center gap-3">
                <Link
                  href={getDashboardHref()}
                  className="text-xs font-semibold text-slate-700 hover:text-blue-600 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2"
                >
                  <span className="font-medium text-slate-900">{user.fullName}</span>
                  {getRoleBadge()}
                </Link>

                {user.role === "EMPLOYER" && (
                  <Link
                    href="/post-job"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 rounded-lg shadow-sm transition-all"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Post Vacancy (Free)
                  </Link>
                )}

                {/* Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setBellOpen((o) => !o)}
                    className="relative p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {bellOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 p-3 z-50">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold text-slate-800">Notifications</span>
                        <button
                          type="button"
                          onClick={() => void handleMarkAllRead()}
                          className="text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 mt-1">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 text-center">No notifications</p>
                        ) : (
                          notifications.map((n) =>
                            n.link ? (
                              <Link
                                key={n.id}
                                href={n.link}
                                onClick={() => setBellOpen(false)}
                                className={`block py-2 text-xs hover:bg-slate-50 rounded px-1 ${n.isRead ? "opacity-60" : "font-medium"}`}
                              >
                                <div className="font-semibold text-slate-900 flex items-center justify-between gap-2">
                                  <span>{n.title}</span>
                                  <span className="text-[10px] text-blue-600 font-semibold shrink-0">Open →</span>
                                </div>
                                <div className="text-slate-600 text-[11px]">{n.message}</div>
                              </Link>
                            ) : (
                              <div key={n.id} className={`py-2 text-xs ${n.isRead ? "opacity-60" : "font-medium"}`}>
                                <div className="font-semibold text-slate-900">{n.title}</div>
                                <div className="text-slate-600 text-[11px]">{n.message}</div>
                              </div>
                            ),
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => logout()}
                  title="Sign Out"
                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="text-xs font-semibold text-slate-700 hover:text-blue-600 px-3.5 py-2 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="text-xs font-semibold text-blue-600 border border-blue-200 hover:bg-blue-50 px-3.5 py-2 rounded-lg transition-colors"
                >
                  Register
                </Link>
                <Link
                  href="/post-job"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-2 rounded-lg shadow-sm hover:shadow transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  Post Job (Free)
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-6 space-y-3">
          {user && (
            <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between mb-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">{user.fullName}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
              {getRoleBadge()}
            </div>
          )}

          <Link
            href="/jobs"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Jobs
          </Link>
          <Link
            href="/success-stories"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Success stories
          </Link>
          <Link
            href="/enhance-skills"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Enhance Skills
          </Link>
          <Link
            href="/salary-guide"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Salary Guide
          </Link>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href={getDashboardHref()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-center text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Go to Portal Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="px-3 py-2 text-center text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-center text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-center text-sm font-semibold text-blue-600 border border-blue-200 hover:bg-blue-50 rounded-lg"
                >
                  Register
                </Link>
                <Link
                  href="/post-job"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-center text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Post Job (Free)
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
