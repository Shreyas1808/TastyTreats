"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import { DESIGNATED_ADMIN_EMAIL } from "@/lib/supabase/env";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const resetParam = searchParams.get("reset");
  const nextPath = searchParams.get("next") || "/admin";

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(() => {
    if (errorParam === "unauthorized") {
      return "Access denied. Only the designated Tasty Treats owner account may access the admin panel.";
    }
    if (errorParam === "recovery_failed") {
      return "Password recovery link is invalid or expired. Please request a new reset email.";
    }
    return null;
  });
  const [recoverySent, setRecoverySent] = useState(false);
  const [resetSuccessBanner] = useState(resetParam === "success");

  useEffect(() => {
    const checkSession = async () => {
      const adminSupabase = createAdminBrowserClient();
      if (!adminSupabase) return;

      const {
        data: { user },
      } = await adminSupabase.auth.getUser();
      if (!user) return;

      if (user.email?.toLowerCase() !== DESIGNATED_ADMIN_EMAIL) {
        await adminSupabase.auth.signOut({ scope: "local" });
        return;
      }

      const { data: adminRole } = await adminSupabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (adminRole) {
        const safeNext =
          nextPath.startsWith("/admin") &&
          nextPath !== "/admin/login" &&
          !nextPath.startsWith("/admin/auth")
            ? nextPath
            : "/admin";
        router.replace(safeNext);
      } else {
        await adminSupabase.auth.signOut({ scope: "local" });
      }
    };

    void checkSession();
  }, [nextPath, router]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setStatusError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatusError("Please enter a valid admin email address.");
      return;
    }
    if (!password) {
      setStatusError("Please enter your password.");
      return;
    }

    const adminSupabase = createAdminBrowserClient();
    if (!adminSupabase) {
      setStatusError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);

    const { data, error } = await adminSupabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error || !data.user) {
      setLoading(false);
      setStatusError(error?.message || "Invalid email or password.");
      return;
    }

    // Verify both designated email AND user_roles 'admin' record
    const isDesignatedEmail =
      data.user.email?.toLowerCase() === DESIGNATED_ADMIN_EMAIL;

    const { data: adminRole, error: roleError } = await adminSupabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!isDesignatedEmail || roleError || !adminRole) {
      // Clear ONLY the admin session locally; never touch customer session
      await adminSupabase.auth.signOut({ scope: "local" });
      setLoading(false);
      setStatusError(
        "Unauthorized account. Only the designated Tasty Treats owner account has admin access."
      );
      return;
    }

    const safeNext =
      nextPath.startsWith("/admin") &&
      nextPath !== "/admin/login" &&
      !nextPath.startsWith("/admin/auth")
        ? nextPath
        : "/admin";

    router.replace(safeNext);
    router.refresh();
  };

  const handlePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setStatusError(null);
    setRecoverySent(false);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setStatusError("Please enter your email address.");
      return;
    }

    if (trimmedEmail !== DESIGNATED_ADMIN_EMAIL) {
      setStatusError(
        "Password recovery is restricted to the designated owner admin account."
      );
      return;
    }

    const adminSupabase = createAdminBrowserClient();
    if (!adminSupabase) {
      setStatusError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    const origin = window.location.origin;

    const { error } = await adminSupabase.auth.resetPasswordForEmail(
      trimmedEmail,
      {
        redirectTo: `${origin}/admin/auth/callback?next=/admin/reset-password`,
      }
    );

    setLoading(false);

    if (error) {
      setStatusError(
        error.message || "Unable to send password recovery email right now."
      );
      return;
    }

    setRecoverySent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-sage-200 bg-white p-8 shadow-lg">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="md" showText={false} />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sage-50 px-3 py-1 text-xs font-semibold text-forest-800">
            <ShieldCheck className="h-3.5 w-3.5 text-gold-600" />
            <span>Owner Admin Portal</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold text-forest-800">
            {mode === "login" ? "Tasty Treats Admin" : "Reset Admin Password"}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-muted">
            {mode === "login"
              ? "Sign in with your authorized owner email and password to manage orders, prices, enquiries, and settings."
              : "Enter your owner email address to receive a secure password recovery link."}
          </p>
        </div>

        {resetSuccessBanner && mode === "login" && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-sage-200 bg-sage-50 p-3.5 text-xs text-forest-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
            <span>
              Your admin password has been updated. You can now sign in with
              your new password.
            </span>
          </div>
        )}

        {statusError && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{statusError}</span>
          </div>
        )}

        {recoverySent && mode === "forgot" && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-sage-200 bg-sage-50 p-3.5 text-xs text-forest-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
            <div>
              <p className="font-semibold">Recovery email sent</p>
              <p className="mt-0.5">
                Check the inbox for <strong>{email.trim().toLowerCase()}</strong>{" "}
                and open the reset link in this browser to choose a new password.
              </p>
            </div>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Admin Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="owner@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 bg-cream-50/50 py-2.5 pr-4 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setStatusError(null);
                    setRecoverySent(false);
                  }}
                  className="text-xs font-semibold text-sage-600 hover:text-forest-800"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 bg-cream-50/50 py-2.5 pr-11 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-neutral-muted hover:text-forest-800"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bakery-btn-primary mt-2 flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? "Signing In..." : "Login"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordRecovery} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="recovery-email"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Admin Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="Enter authorized admin email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 bg-cream-50/50 py-2.5 pr-4 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bakery-btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4 text-gold-300" />
              )}
              <span>
                {loading ? "Sending Link..." : "Send Password Reset Link"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("login");
                setStatusError(null);
                setRecoverySent(false);
              }}
              className="w-full text-center text-xs font-semibold text-sage-600 hover:text-forest-800"
            >
              Back to Admin Login
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-sage-200/70 pt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-600 hover:text-forest-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Customer Storefront</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-cream-100">
          <Loader2 className="h-6 w-6 animate-spin text-forest-800" />
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
