'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Image as ImageIcon,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api';
import { useSession } from '@/lib/auth-client';
import { formatRoleLabel } from '@/lib/auth-helpers';

export interface ProfileTabProps {
  title?: string;
  subtitle?: string;
  defaultRole?: string;
}

interface ProfileData {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  image?: string;
  phone?: string;
  address?: string;
  role?: string;
  isActive?: boolean;
}

function unwrapProfile(res: unknown): ProfileData {
  if (!res || typeof res !== 'object') return {};
  const obj = res as { data?: ProfileData } & ProfileData;
  return obj.data && typeof obj.data === 'object' ? obj.data : obj;
}

export default function AdminProfileTab({
  title = 'Edit Admin Profile',
  subtitle = 'Update your account details stored in GreenBasket.',
  defaultRole = 'admin',
}: ProfileTabProps = {}) {
  const { data: session } = useSession();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [image, setImage] = useState('');
  const [role, setRole] = useState(defaultRole);
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res: unknown = await apiFetch('/users/profile');
      const profile = unwrapProfile(res);

      setName(profile.name || session?.user?.name || '');
      setEmail(profile.email || session?.user?.email || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setImage(profile.image || '');
      setRole(
        profile.role ||
          (session?.user as { role?: string } | undefined)?.role ||
          defaultRole
      );
      setIsActive(profile.isActive !== false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, [session?.user, defaultRole]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedImage = image.trim();

    if (!trimmedName) {
      toast.error('Name cannot be empty.');
      return;
    }
    if (trimmedImage && !/^https?:\/\/\S+$/i.test(trimmedImage)) {
      toast.error('Image URL must start with http:// or https://');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res: unknown = await apiFetch('/users/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          phone: phone.trim(),
          address: address.trim(),
          image: trimmedImage,
        }),
      });
      const updated = unwrapProfile(res);
      setName(updated.name ?? trimmedName);
      setPhone(updated.phone ?? phone.trim());
      setAddress(updated.address ?? address.trim());
      setImage(updated.image ?? trimmedImage);
      setSavedAt(
        new Date().toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      toast.success('Profile updated successfully.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to update profile.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-gray-200/80 bg-white">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
      </div>
    );
  }

  const initials = (name || email || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-center text-center">
          {image && /^https?:\/\/\S+$/i.test(image.trim()) ? (
            <img
              src={image.trim()}
              alt={name || 'Profile avatar'}
              className="h-24 w-24 rounded-full border-2 border-emerald-100 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800">
              {initials || 'U'}
            </div>
          )}

          <h2 className="mt-4 text-lg font-bold text-gray-900">
            {name || 'GreenBasket User'}
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">{email || '—'}</p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              {formatRoleLabel(role)}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <button
            type="button"
            onClick={loadProfile}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reload Profile
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm lg:col-span-2">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-gray-900">{title}</h3>
            <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>
          </div>
          {savedAt ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved at {savedAt}
            </span>
          ) : null}
        </div>

        {error ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Email (Read-only)
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  readOnly
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm text-gray-500"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="profile-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-image"
                className="mb-1.5 block text-xs font-semibold text-gray-700"
              >
                Profile Image URL
              </label>
              <div className="relative">
                <ImageIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  id="profile-image"
                  type="url"
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-address"
              className="mb-1.5 block text-xs font-semibold text-gray-700"
            >
              Address
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <textarea
                id="profile-address"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Dhaka, Bangladesh"
                className="w-full rounded-xl border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}