'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ShoppingBasket,
  ShoppingCart,
  Search,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Sparkles,
  ChevronDown,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { signOut, useSession } from '@/lib/auth-client';
import { formatRoleLabel, getDashboardPath } from '@/lib/auth-helpers';
import { useCart } from '@/components/cart/CartContext';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const { totalItems } = useCart();

  const [searchTerm, setSearchTerm] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const user = session?.user;
  const userRole = (user as { role?: string } | undefined)?.role;
  const userImage = (user as { image?: string | null } | undefined)?.image || '';
  const dashboardHref = getDashboardPath(userRole);

  useEffect(() => {
    setProfileOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setMobileOpen(false);
    router.push(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success('Signed out successfully.');
      setProfileOpen(false);
      setMobileOpen(false);
      router.push('/');
      router.refresh();
    } catch {
      toast.error('Failed to sign out. Please try again.');
    }
  };

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition ${
      active
        ? 'font-semibold text-emerald-700'
        : 'text-gray-700 hover:text-emerald-600'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-emerald-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <ShoppingBasket className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-gray-900">
              Green<span className="text-emerald-600">Basket</span>
            </span>
            <span className="hidden text-[11px] font-medium text-emerald-700 sm:block">
              Smart Fresh Grocery
            </span>
          </div>
        </Link>

        <form
          onSubmit={handleSearch}
          className="hidden max-w-sm flex-1 items-center lg:flex"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search fresh groceries..."
              className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-9 pr-4 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </form>

        <nav className="hidden items-center gap-5 md:flex">
          <Link href="/" className={linkClass(pathname === '/')}>
            Home
          </Link>
          <Link
            href="/products"
            className={linkClass(pathname?.startsWith('/products') ?? false)}
          >
            Shop
          </Link>

          {user && (
            <Link
              href={dashboardHref}
              className={linkClass(pathname?.startsWith('/dashboard') ?? false)}
            >
              Dashboard
            </Link>
          )}

          <Link
            href="/cart"
            className="relative inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-sm font-medium text-gray-800 transition hover:border-emerald-300 hover:text-emerald-700"
            aria-label="Shopping cart"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Cart</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
              {totalItems}
            </span>
          </Link>

          {isPending ? (
            <div className="h-9 w-24 animate-pulse rounded-full bg-gray-100" />
          ) : user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 py-1 pl-1 pr-3 text-sm font-medium text-gray-900 transition hover:bg-emerald-100/70"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
              >
                {userImage ? (
                  <img
                    src={userImage}
                    alt={user.name || 'User'}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold uppercase text-white">
                    {user.name?.charAt(0) || 'U'}
                  </span>
                )}
                <span className="max-w-[100px] truncate">{user.name}</span>
                <ChevronDown
                  className={`h-4 w-4 text-emerald-700 transition ${
                    profileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-lg"
                >
                  <div className="border-b border-gray-100 bg-emerald-50/60 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-gray-500">{user.email}</p>
                    <span className="mt-1.5 inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      {formatRoleLabel(userRole)}
                    </span>
                  </div>

                  <div className="p-1.5">
                    <Link
                      href={dashboardHref}
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      {formatRoleLabel(userRole)} Dashboard
                    </Link>
                    <Link
                      href="/recipes"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                      AI Assistant
                    </Link>
                    <Link
                      href="/cart"
                      role="menuitem"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      My Cart ({totalItems})
                    </Link>
                  </div>

                  <div className="border-t border-gray-100 p-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Register
              </Link>
            </div>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/cart"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-700"
            aria-label="Shopping cart"
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
              {totalItems}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-700"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-gray-100 bg-white px-4 pb-5 pt-3 md:hidden">
          <form onSubmit={handleSearch} className="mb-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search groceries..."
                className="w-full rounded-full border border-gray-200 bg-gray-50 py-2 pl-9 pr-4 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </form>

          <div className="flex flex-col gap-1.5">
            <Link
              href="/"
              className="rounded-lg px-3 py-2 text-sm font-medium text-gray-800 hover:bg-emerald-50"
            >
              Home
            </Link>
            <Link
              href="/products"
              className="rounded-lg px-3 py-2 text-sm font-medium text-gray-800 hover:bg-emerald-50"
            >
              Shop
            </Link>
            <Link
              href="/recipes"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-800 hover:bg-emerald-50"
            >
              <Sparkles className="h-4 w-4 text-emerald-600" />
              AI Assistant
            </Link>
            <Link
              href="/cart"
              className="rounded-lg px-3 py-2 text-sm font-medium text-gray-800 hover:bg-emerald-50"
            >
              My Cart ({totalItems})
            </Link>

            <div className="mt-2 border-t border-gray-100 pt-3">
              {user ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2.5 rounded-lg bg-emerald-50 px-3 py-2">
                    <UserIcon className="h-4 w-4 text-emerald-700" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {user.name}
                      </p>
                      <p className="text-[11px] font-medium uppercase text-emerald-700">
                        {formatRoleLabel(userRole)}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={dashboardHref}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm font-semibold text-white"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-red-200 px-3 py-2 text-center text-sm font-medium text-red-600"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    href="/login"
                    className="flex-1 rounded-full border border-gray-200 px-4 py-2 text-center text-sm font-medium text-gray-700"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    className="flex-1 rounded-full bg-emerald-600 px-4 py-2 text-center text-sm font-semibold text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}