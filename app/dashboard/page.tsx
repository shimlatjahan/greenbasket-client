'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useSession } from '@/lib/auth-client';
import { getDashboardPath } from '@/lib/auth-helpers';

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) return;

    if (!session?.user) {
      router.replace('/login?redirect=%2Fdashboard');
      return;
    }

    const role = (session.user as { role?: string } | undefined)?.role;
    router.replace(getDashboardPath(role));
  }, [isPending, session, router]);

  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 px-4">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      <p className="text-sm font-medium text-gray-600">
        Opening your dashboard...
      </p>
    </div>
  );
}