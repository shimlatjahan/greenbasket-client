'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useMemo, useState } from 'react';
import {
  ShoppingBasket,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  Circle,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';
import { validatePassword } from '@/lib/auth-helpers';

type ResetPasswordFn = (args: {
  newPassword: string;
  token: string;
}) => Promise<{ error?: { message?: string } }>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const check = useMemo(() => validatePassword(newPassword), [newPassword]);

  const handleReset = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setInlineError('');

    if (!token) {
      const msg = 'Reset token is missing or expired. Request a new link.';
      setInlineError(msg);
      toast.error(msg);
      return;
    }

    if (!check.isValid) {
      setInlineError(check.errorMessage);
      toast.error(check.errorMessage);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setInlineError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const resetFn = (
        authClient as unknown as { resetPassword?: ResetPasswordFn }
      ).resetPassword;

      if (!resetFn) {
        toast.error('Password reset is not available on this auth client.');
        return;
      }

      const res = await resetFn({ newPassword, token });
      if (res?.error) {
        toast.error(res.error.message || 'Could not reset password.');
        return;
      }

      toast.success('Password updated! Please sign in with your new password.');
      router.push('/login');
    } catch {
      toast.error('Could not reset password. The link may have expired.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-gray-200/80 bg-white p-7 shadow-sm sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <ShoppingBasket className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
            Set a new password
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Choose a strong password for your GreenBasket account.
          </p>
        </div>

        <form onSubmit={handleReset} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setInlineError('');
                }}
                placeholder="Enter new password"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-10 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setInlineError('');
                }}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <ul className="space-y-1 text-xs">
            {[
              { ok: check.rules.uppercase, label: 'At least one uppercase letter' },
              { ok: check.rules.lowercase, label: 'At least one lowercase letter' },
              { ok: check.rules.length, label: 'At least 6 characters long' },
            ].map((r) => (
              <li
                key={r.label}
                className={`flex items-center gap-1.5 ${
                  r.ok ? 'font-medium text-emerald-700' : 'text-gray-500'
                }`}
              >
                {r.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Circle className="h-3.5 w-3.5" />
                )}
                {r.label}
              </li>
            ))}
          </ul>

          {inlineError && (
            <p className="text-xs font-medium text-red-600">{inlineError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-70"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>

          <Link
            href="/login"
            className="flex w-full items-center justify-center gap-1.5 text-sm font-medium text-gray-600 hover:text-emerald-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Login
          </Link>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}