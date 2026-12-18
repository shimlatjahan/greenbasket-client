'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useMemo, useState } from 'react';
import {
  ShoppingBasket,
  User as UserIcon,
  Mail,
  Lock,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  Circle,
  Store,
  ShoppingBag,
} from 'lucide-react';
import { toast } from 'sonner';
import { signIn, signOut, signUp } from '@/lib/auth-client';
import { isValidHttpUrl, validatePassword } from '@/lib/auth-helpers';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [role, setRole] = useState<'customer' | 'manager'>('customer');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [previewFailed, setPreviewFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const passwordCheck = useMemo(() => validatePassword(password), [password]);

  const trimmedPhoto = photoUrl.trim();
  const showAvatarPreview =
    Boolean(trimmedPhoto) && isValidHttpUrl(trimmedPhoto) && !previewFailed;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError('');
    setPhotoError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      toast.error('Please enter your full name.');
      return;
    }

    if (!trimmedEmail) {
      toast.error('Please enter your email address.');
      return;
    }

    if (trimmedPhoto && !isValidHttpUrl(trimmedPhoto)) {
      const msg = 'Please enter a valid http:// or https:// Photo URL.';
      setPhotoError(msg);
      toast.error(msg);
      return;
    }

    if (!passwordCheck.isValid) {
      setPasswordError(passwordCheck.errorMessage);
      toast.error(passwordCheck.errorMessage);
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password,
        role,
        ...(trimmedPhoto ? { image: trimmedPhoto } : {}),
      });

      if (res?.error) {
        toast.error(res.error.message || 'Registration failed.');
        return;
      }

      // Redirect to Login page after successful registration
      await signOut().catch(() => {});
      toast.success('Registration successful! Please log in to continue.');
      router.push('/login');
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Registration failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const res = await signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/dashboard`,
      });
      if (res?.error) {
        toast.error(
          res.error.message ||
            'Google login failed. Check Google OAuth config on greenbasket-server.'
        );
      }
    } catch {
      toast.error('Google Social Login is not configured on the server yet.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-lg items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-gray-200/80 bg-white p-7 shadow-sm sm:p-8">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <ShoppingBasket className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-gray-900">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Join GreenBasket as a shopper or manage your own grocery store.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Name
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-photo"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Photo URL{' '}
              <span className="text-xs font-normal text-gray-400">(optional)</span>
            </label>
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <ImageIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="register-photo"
                  type="url"
                  value={photoUrl}
                  onChange={(e) => {
                    setPhotoUrl(e.target.value);
                    setPhotoError('');
                    setPreviewFailed(false);
                  }}
                  placeholder="https://example.com/photo.jpg"
                  className={`w-full rounded-xl border bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:bg-white focus:ring-2 ${
                    photoError
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                      : 'border-gray-200 focus:border-emerald-500 focus:ring-emerald-100'
                  }`}
                />
              </div>
              {showAvatarPreview && (
                <img
                  src={trimmedPhoto}
                  alt="Profile preview"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewFailed(true)}
                  className="h-10 w-10 shrink-0 rounded-full border border-emerald-200 object-cover"
                />
              )}
            </div>
            {photoError && (
              <p className="mt-1 text-xs font-medium text-red-600">{photoError}</p>
            )}
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-gray-700">
              Role Selection
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('customer')}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  role === 'customer'
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                    : 'border-gray-200 bg-gray-50 hover:border-emerald-200'
                }`}
              >
                <ShoppingBag
                  className={`h-4 w-4 ${
                    role === 'customer' ? 'text-emerald-700' : 'text-gray-500'
                  }`}
                />
                <span className="mt-1.5 text-sm font-semibold text-gray-900">
                  Normal User
                </span>
                <span className="text-[11px] text-gray-500">
                  Browse, order &amp; track
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRole('manager')}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  role === 'manager'
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                    : 'border-gray-200 bg-gray-50 hover:border-emerald-200'
                }`}
              >
                <Store
                  className={`h-4 w-4 ${
                    role === 'manager' ? 'text-emerald-700' : 'text-gray-500'
                  }`}
                />
                <span className="mt-1.5 text-sm font-semibold text-gray-900">
                  Store Manager
                </span>
                <span className="text-[11px] text-gray-500">
                  Manage store &amp; orders
                </span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setPasswordError('');
                }}
                placeholder="Create a password"
                className={`w-full rounded-xl border bg-gray-50 py-2.5 pl-10 pr-10 text-sm text-gray-900 outline-none transition focus:bg-white focus:ring-2 ${
                  passwordError
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-gray-200 focus:border-emerald-500 focus:ring-emerald-100'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <ul className="mt-2 space-y-1 text-xs">
              {[
                {
                  ok: passwordCheck.rules.uppercase,
                  label: 'At least one uppercase letter (A-Z)',
                },
                {
                  ok: passwordCheck.rules.lowercase,
                  label: 'At least one lowercase letter (a-z)',
                },
                {
                  ok: passwordCheck.rules.length,
                  label: 'At least 6 characters long',
                },
              ].map((rule) => (
                <li
                  key={rule.label}
                  className={`flex items-center gap-1.5 ${
                    rule.ok ? 'font-medium text-emerald-700' : 'text-gray-500'
                  }`}
                >
                  {rule.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Circle className="h-3.5 w-3.5" />
                  )}
                  {rule.label}
                </li>
              ))}
            </ul>

            {passwordError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {passwordError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Creating account...' : 'Register'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-200" />
          <span className="text-xs font-medium uppercase text-gray-400">or</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleLoading || submitting}
          className="flex w-full items-center justify-center gap-2.5 rounded-full border border-gray-200 bg-white py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {googleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon />
          )}
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}