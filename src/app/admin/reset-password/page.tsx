"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import { DESIGNATED_ADMIN_EMAIL } from "@/lib/supabase/env";

export default function AdminResetPasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    const adminSupabase = createAdminBrowserClient();
    if (!adminSupabase) {
      setErrorMsg("Supabase is not configured.");
      return;
    }

    setLoading(true);

    const {
      data: { user },
    } = await adminSupabase.auth.getUser();

    if (!user || user.email?.toLowerCase() !== DESIGNATED_ADMIN_EMAIL) {
      await adminSupabase.auth.signOut({ scope: "local" });
      setLoading(false);
      setErrorMsg("Unauthorized recovery session.");
      return;
    }

    const { error } = await adminSupabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setLoading(false);
      setErrorMsg(error.message || "Unable to update password.");
      return;
    }

    // Sign out locally so owner logs in cleanly with their new password
    await adminSupabase.auth.signOut({ scope: "local" });
    setLoading(false);
    setSuccess(true);
    router.replace("/admin/login?reset=success");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-sage-200 bg-white p-8 shadow-lg">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="md" showText={false} />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sage-50 px-3 py-1 text-xs font-semibold text-forest-800">
            <ShieldCheck className="h-3.5 w-3.5 text-gold-600" />
            <span>Admin Password Recovery</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold text-forest-800">
            Set New Password
          </h1>
          <p className="mt-1.5 text-sm text-neutral-muted">
            Choose a strong password for your Tasty Treats admin account.
          </p>
        </div>

        {errorMsg && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success ? (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-sage-200 bg-sage-50 p-4 text-xs text-forest-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
            <span>Password updated! Redirecting to admin login...</span>
          </div>
        ) : (
          <form onSubmit={handleUpdatePassword} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="new-admin-password"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                New Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
                <input
                  id="new-admin-password"
                  type={showNew ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 bg-cream-50/50 py-2.5 pr-11 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-neutral-muted hover:text-forest-800"
                  aria-label={showNew ? "Hide password" : "Show password"}
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-admin-password"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Confirm New Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
                <input
                  id="confirm-admin-password"
                  type={showConfirm ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-sage-200 bg-cream-50/50 py-2.5 pr-11 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-neutral-muted hover:text-forest-800"
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  {showConfirm ? (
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
              className="bakery-btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{loading ? "Updating Password..." : "Update Password"}</span>
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-sage-200/70 pt-5 text-center">
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-600 hover:text-forest-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Admin Login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
