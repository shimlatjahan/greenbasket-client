import Link from 'next/link';
import { Home, ShoppingBag, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <SearchX className="h-8 w-8" />
      </span>
      <p className="mt-4 text-xs font-bold uppercase tracking-widest text-emerald-600">
        Error 404
      </p>
      <h1 className="mt-1 text-3xl font-extrabold text-gray-900">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          <Home className="h-4 w-4" />
          Back Home
        </Link>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
        >
          <ShoppingBag className="h-4 w-4" />
          Browse Shop
        </Link>
      </div>
    </div>
  );
}