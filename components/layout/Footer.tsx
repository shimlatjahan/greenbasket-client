import Link from 'next/link';
import { ShoppingBasket, Truck, ShieldCheck, Sparkles } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-emerald-900 bg-emerald-950 text-emerald-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
              <ShoppingBasket className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">
              GreenBasket
            </span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-emerald-200">
            Fresh local produce, organic staples, and Gemini AI meal suggestions
            delivered across Bangladesh.
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              aria-label="GreenBasket on X"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-800 bg-emerald-900/70 text-emerald-100 transition hover:border-emerald-500 hover:bg-emerald-800 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-current"
                aria-hidden="true"
              >
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="GreenBasket on Facebook"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-800 bg-emerald-900/70 text-emerald-100 transition hover:border-emerald-500 hover:bg-emerald-800 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-current"
                aria-hidden="true"
              >
                <path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.3V14h2.8v8h3.4z" />
              </svg>
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="GreenBasket on Instagram"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-800 bg-emerald-900/70 text-emerald-100 transition hover:border-emerald-500 hover:bg-emerald-800 hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 fill-current"
                aria-hidden="true"
              >
                <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.9c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2-.1-1.3-.1-1.6-.1-4.9s0-3.6.1-4.9c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4 1.3-.1 1.6-.1 4.9-.1zm0 1.8c-3.1 0-3.5 0-4.7.1-1 .1-1.5.2-1.9.3-.5.2-.8.4-1.1.7-.3.3-.6.7-.7 1.1-.1.4-.3.9-.3 1.9-.1 1.2-.1 1.6-.1 4.7s0 3.5.1 4.7c.1 1 .2 1.5.3 1.9.2.5.4.8.7 1.1.3.3.7.6 1.1.7.4.1.9.3 1.9.3 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1-.1 1.5-.2 1.9-.3.5-.2.8-.4 1.1-.7.3-.3.6-.7.7-1.1.1-.4.3-.9.3-1.9.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.1-1-.2-1.5-.3-1.9-.2-.5-.4-.8-.7-1.1-.3-.3-.7-.6-1.1-.7-.4-.1-.9-.3-1.9-.3-1.2-.1-1.6-.1-4.7-.1zm0 3.1a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8zm0 8a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2zm6.2-8.2a1.15 1.15 0 1 1-2.3 0 1.15 1.15 0 0 1 2.3 0z" />
              </svg>
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            Shop
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-emerald-100/90">
            <li>
              <Link href="/" className="transition hover:text-white">
                Home
              </Link>
            </li>
            <li>
              <Link href="/products" className="transition hover:text-white">
                All Products
              </Link>
            </li>
            <li>
              <Link
                href="/products?isOrganic=true"
                className="transition hover:text-white"
              >
                Organic Essentials
              </Link>
            </li>
            <li>
              <Link href="/recipes" className="transition hover:text-white">
                AI Grocery Assistant
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            Account
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-emerald-100/90">
            <li>
              <Link href="/login" className="transition hover:text-white">
                Login
              </Link>
            </li>
            <li>
              <Link href="/register" className="transition hover:text-white">
                Create Account
              </Link>
            </li>
            <li>
              <Link href="/cart" className="transition hover:text-white">
                My Cart
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="transition hover:text-white">
                Dashboard
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            Delivery &amp; Trust
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-emerald-100/90">
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-emerald-400" />
              ৳60 delivery (Free over ৳1,000)
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              Stripe &amp; Cash on Delivery
            </li>
            <li className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
              Powered by Google Gemini AI
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-emerald-900 px-4 py-4 text-center text-xs text-emerald-300/80">
        © 2026 GreenBasket — Smart Grocery Marketplace &amp; Delivery System.
      </div>
    </footer>
  );
}