'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Truck,
  ShieldCheck,
  Leaf,
  BadgePercent,
  ShoppingBag,
  Search,
  CreditCard,
  PackageCheck,
  Apple,
  Milk,
  Wheat,
  Flame,
  ShoppingBasket,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, formatBDT, getEffectivePrice } from '@/lib/api';
import { useCart } from '@/components/cart/CartContext';
import ProductCard from '@/components/product/ProductCard';
import type { Category, Product } from '@/types';

const CATEGORIES_ENDPOINT = '/categories';
const PRODUCTS_ENDPOINT = '/products?limit=24';
const FALLBACK_OFFER_IMAGE =
  'https://placehold.co/600x450/ecfdf5/065f46?text=Offer';

const HERO_SLIDES = [
  {
    badge: 'Farm-to-Door Freshness',
    title: 'Fresh Groceries, Smarter Shopping.',
    description:
      'Handpicked vegetables, organic fruits, and everyday staples delivered straight from trusted local stores to your kitchen.',
    ctaText: 'Shop Now',
    ctaHref: '/products',
    secondaryText: 'Try AI Assistant',
    secondaryHref: '/recipes',
    highlights: [
      { label: 'Fresh Harvest', value: 'Daily Sourced' },
      { label: 'Fast Delivery', value: 'Free over ৳1,000' },
      { label: 'Local Stores', value: 'Verified Hubs' },
    ],
  },
  {
    badge: 'Weekly Grocery Deals',
    title: 'Save Big on Organic Essentials.',
    description:
      'Unlock special discounts on seasonal mangoes, pure honey, mustard oil, and pantry staples with transparent pricing every day.',
    ctaText: 'Shop Now',
    ctaHref: '#special-offers',
    secondaryText: 'Browse Organic',
    secondaryHref: '/products?isOrganic=true',
    highlights: [
      { label: 'Active Discounts', value: 'Up to 20% Off' },
      { label: 'Pure Quality', value: '100% Checked' },
      { label: 'Fair Prices', value: 'No Hidden Fees' },
    ],
  },
  {
    badge: 'Powered by Google Gemini AI',
    title: 'Plan Meals, Fill Your Basket Faster.',
    description:
      'Ask our smart AI grocery assistant for weekly lists, meal-based ingredients, budget baskets, and instant substitutes.',
    ctaText: 'Shop Now',
    ctaHref: '/products',
    secondaryText: 'Open AI Assistant',
    secondaryHref: '/recipes',
    highlights: [
      { label: 'Meal Planning', value: 'Recipe-to-Cart' },
      { label: 'Unit Guidance', value: 'Smart Quantities' },
      { label: 'Checkout', value: 'Stripe & COD' },
    ],
  },
];

const WHY_CHOOSE = [
  {
    icon: Leaf,
    title: 'Fresh and Quality Products',
    description:
      'Every vegetable, fruit, dairy item, and pantry staple is handpicked and quality checked before dispatch.',
  },
  {
    icon: BadgePercent,
    title: 'Affordable Prices',
    description:
      'Enjoy everyday fair pricing, seasonal discounts, and direct sourcing from verified local stores.',
  },
  {
    icon: Truck,
    title: 'Fast Home Delivery',
    description:
      'Quick doorstep delivery with ৳60 flat rate across town and free shipping on orders over ৳1,000.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Payment System',
    description:
      'Pay safely via Stripe online card payment or choose convenient Cash on Delivery at your door.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Search,
    title: 'Browse & Search',
    description:
      'Explore stores, filter categories, and compare prices in seconds.',
  },
  {
    step: '02',
    icon: Sparkles,
    title: 'Smart AI Picks',
    description:
      'Get meal ideas, substitutes, and budget shopping lists from Gemini AI.',
  },
  {
    step: '03',
    icon: CreditCard,
    title: 'Fast Checkout',
    description:
      'Add delivery details and pay with Stripe or Cash on Delivery.',
  },
  {
    step: '04',
    icon: PackageCheck,
    title: 'Doorstep Delivery',
    description: 'Track order status from confirmation right up to delivery.',
  },
];

function extractArray<T>(payload: unknown, keys: string[]): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key] as T[];
    }
    if (obj.data) return extractArray<T>(obj.data, keys);
  }
  return [];
}

function getCategoryIcon(slugOrName: string) {
  const s = slugOrName.toLowerCase();
  if (s.includes('veg')) return Leaf;
  if (s.includes('fruit')) return Apple;
  if (s.includes('dairy') || s.includes('egg') || s.includes('milk')) return Milk;
  if (s.includes('rice') || s.includes('grain')) return Wheat;
  if (s.includes('spice') || s.includes('oil')) return Flame;
  if (s.includes('organic') || s.includes('pantry')) return Sparkles;
  return ShoppingBasket;
}

export default function HomeStorefront() {
  const { addToCart } = useCart();
  const [activeSlide, setActiveSlide] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, prodRes] = await Promise.all([
        apiFetch(CATEGORIES_ENDPOINT),
        apiFetch(PRODUCTS_ENDPOINT),
      ]);
      setCategories(extractArray<Category>(catRes, ['categories', 'items']));
      setProducts(extractArray<Product>(prodRes, ['products', 'items']));
    } catch {
      setError(
        'Could not connect to the GreenBasket API. Make sure greenbasket-server is running on port 5000.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const featuredProducts = (() => {
    const featured = products.filter((p) => p.isFeatured);
    return (featured.length > 0 ? featured : products).slice(0, 8);
  })();

  const specialOffers = products
    .filter((p) => p.discountPrice > 0 && p.discountPrice < p.price)
    .slice(0, 4);

  const slide = HERO_SLIDES[activeSlide];

  return (
    <div className="space-y-16 pb-16">
      {/* 1. Hero Section — 3 Interactive Grocery Sliders */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-teal-300/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSlide}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="grid items-center gap-10 lg:grid-cols-12"
            >
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3.5 py-1 text-xs font-semibold text-emerald-100">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  {slide.badge}
                </span>

                <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.1]">
                  {slide.title}
                </h1>

                <p className="mt-4 max-w-xl text-base leading-relaxed text-emerald-100/90 sm:text-lg">
                  {slide.description}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href={slide.ctaHref}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50"
                  >
                    {slide.ctaText}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={slide.secondaryHref}
                    className="inline-flex items-center gap-2 rounded-full border border-emerald-300/50 bg-emerald-800/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700/60"
                  >
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                    {slide.secondaryText}
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
                {slide.highlights.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xl font-bold text-white">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {HERO_SLIDES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === activeSlide
                      ? 'w-8 bg-white'
                      : 'w-2.5 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setActiveSlide(
                    (prev) =>
                      (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                  )
                }
                aria-label="Previous slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)
                }
                aria-label="Next slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
        {error && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchData}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* 2. Shop by Category */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                Shop by Category
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Browse daily essentials organized fresh for your kitchen.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"
            >
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-2xl bg-gray-200/70"
                />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
              No categories available yet.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map((cat) => {
                const Icon = getCategoryIcon(cat.slug || cat.name);
                return (
                  <Link
                    key={cat._id}
                    href={`/products?category=${cat._id}`}
                    className="group flex h-full flex-col items-center justify-center rounded-2xl border border-gray-200/80 bg-white p-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition group-hover:bg-emerald-600 group-hover:text-white">
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="mt-3 text-sm font-semibold text-gray-900 group-hover:text-emerald-700">
                      {cat.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </motion.section>

        {/* 3. Featured Products */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                Featured Products
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Handpicked groceries directly from our live store catalog.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"
            >
              Browse shop
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-80 animate-pulse rounded-2xl bg-gray-200/70"
                />
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">
              No products available yet.
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </motion.section>

        {/* 4. Special Offers */}
        <motion.section
          id="special-offers"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50/40 p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  <BadgePercent className="h-3.5 w-3.5" />
                  Limited-Time Savings
                </span>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                  Special Offers
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Grab active discounts on fresh staples before stock runs out.
                </p>
              </div>
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Shop All Deals
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {loading ? (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-64 animate-pulse rounded-2xl bg-gray-200/70"
                  />
                ))}
              </div>
            ) : specialOffers.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-emerald-200 bg-white/80 p-8 text-center text-sm text-gray-500">
                No discounted products right now. Check back soon!
              </div>
            ) : (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {specialOffers.map((product) => {
                  const effective = getEffectivePrice(
                    product.price,
                    product.discountPrice
                  );
                  const savings = product.price - effective;
                  const percent = Math.round((savings / product.price) * 100);
                  const imageSrc = product.images?.[0] || FALLBACK_OFFER_IMAGE;

                  return (
                    <motion.div
                      key={product._id}
                      whileHover={{ y: -3 }}
                      className="flex h-full flex-col overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-emerald-50">
                        <img
                          src={imageSrc}
                          alt={product.title}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            if (
                              e.currentTarget.dataset.fallbackApplied !== 'true'
                            ) {
                              e.currentTarget.dataset.fallbackApplied = 'true';
                              e.currentTarget.src = FALLBACK_OFFER_IMAGE;
                            }
                          }}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                          {percent}% OFF
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="line-clamp-1 text-sm font-semibold text-gray-900">
                          {product.title}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-emerald-700">
                          Save {formatBDT(savings)} • {product.unit}
                        </p>

                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="text-lg font-bold text-emerald-700">
                            {formatBDT(effective)}
                          </span>
                          <span className="text-xs text-gray-400 line-through">
                            {formatBDT(product.price)}
                          </span>
                        </div>

                        <div className="mt-auto flex gap-2 pt-3">
                          <Link
                            href={`/products/${product._id}`}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            Shop Now
                          </Link>
                          <button
                            type="button"
                            onClick={() => addToCart(product, 1)}
                            disabled={product.stock <= 0}
                            aria-label={`Add ${product.title} to cart`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40"
                          >
                            <ShoppingBag className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.section>

        {/* 5. Why Choose GreenBasket? */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              Why Choose GreenBasket?
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-600">
              Built for fresh quality, transparent prices, and effortless
              grocery delivery every week.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex h-full flex-col rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-gray-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* 6. How It Works */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              How It Works
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
              From smart product discovery to doorstep delivery in four easy
              steps.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative flex h-full flex-col rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-2xl font-extrabold text-emerald-100">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-gray-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* 7. AI Assistant CTA Banner */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-emerald-900 p-8 text-white sm:p-10 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" />
                Google Gemini AI Grocery Assistant
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                Not sure what to cook or buy this week?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                Generate weekly grocery lists, compare unit quantities, find
                alternatives for out-of-stock items, and turn recipes into carts
                instantly.
              </p>
            </div>
            <Link
              href="/recipes"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50"
            >
              Ask AI Assistant
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.section>
      </div>
    </div>
  );
}