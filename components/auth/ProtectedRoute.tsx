'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useSession } from '@/lib/auth-client';
import { getDashboardPath, normalizeRole } from '@/lib/auth-helpers';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();

  const user = session?.user;
  const role = normalizeRole((user as { role?: string } | undefined)?.role);
  const roleBlocked =
    Boolean(user) &&
    Boolean(allowedRoles?.length) &&
    !allowedRoles!.includes(role);

  useEffect(() => {
    // Wait until session loads so reloading a private route never redirects early
    if (isPending) return;

    if (!user) {
      const search =
        typeof window !== 'undefined' ? window.location.search : '';
      const intended = `${pathname || '/'}${search}`;
      router.replace(`/login?redirect=${encodeURIComponent(intended)}`);
      return;
    }

    if (roleBlocked) {
      router.replace(getDashboardPath(role));
    }
  }, [isPending, user, roleBlocked, role, pathname, router]);

  if (isPending || !user || roleBlocked) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        <p className="text-sm font-medium text-gray-600">
          Verifying your session...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}