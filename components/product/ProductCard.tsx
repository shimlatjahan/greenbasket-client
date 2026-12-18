'use client';

import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Leaf, Star, ShoppingCart, Store, Eye } from 'lucide-react';
import { formatBDT, getEffectivePrice } from '@/lib/api';
import { useCart } from '@/components/cart/CartContext';
import type { Product } from '@/types';

interface ProductCardProps {
  product: Product;
}

const FALLBACK_IMAGE =
  'https://placehold.co/600x450/ecfdf5/065f46?text=GreenBasket';

function getStoreName(product: Product): string {
  if (typeof product.store === 'object' && product.store?.name) {
    return product.store.name;
  }
  if (typeof product.storeId === 'object' && product.storeId?.name) {
    return product.storeId.name;
  }
  return 'GreenBasket Fresh Hub';
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const initialImg = product.images?.[0] || FALLBACK_IMAGE;
  const [imgSrc, setImgSrc] = useState(initialImg);

  const effectivePrice = getEffectivePrice(product.price, product.discountPrice);
  const hasDiscount =
    product.discountPrice > 0 && product.discountPrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;
  const categoryName =
    typeof product.category === 'object' && product.category !== null
      ? product.category.name
      : 'Grocery';
  const storeName = getStoreName(product);

  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 10;

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-shadow hover:border-emerald-300 hover:shadow-md"
    >
      <Link
        href={`/products/${product._id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-emerald-50"
      >
        <img
          src={imgSrc}
          alt={product.title}
          referrerPolicy="no-referrer"
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE) setImgSrc(FALLBACK_IMAGE);
          }}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.isOrganic && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
              <Leaf className="h-3 w-3" />
              Organic
            </span>
          )}
          {hasDiscount && (
            <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
              -{discountPercent}%
            </span>
          )}
        </div>

        <div className="absolute bottom-3 right-3">
          {isOutOfStock ? (
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 shadow-sm">
              Low Stock ({product.stock})
            </span>
          ) : (
            <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 shadow-sm">
              In Stock
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate font-semibold text-emerald-700">
            {categoryName}
          </span>
          <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600">
            {product.unit}
          </span>
        </div>

        <Link href={`/products/${product._id}`} className="mt-1.5">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 text-gray-900 transition group-hover:text-emerald-700">
            {product.title}
          </h3>
        </Link>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-500">
          <Store className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="truncate">{storeName}</span>
        </div>

        <div className="mt-2 flex items-center gap-1 text-xs text-gray-500">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span className="font-medium text-gray-700">
            {(product.averageRating ?? 0).toFixed(1)}
          </span>
          <span>({product.reviewCount ?? 0})</span>
        </div>

        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-emerald-700">
              {formatBDT(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-gray-400 line-through">
                {formatBDT(product.price)}
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => addToCart(product, 1)}
              disabled={isOutOfStock}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {isOutOfStock ? 'Unavailable' : 'Add to Cart'}
            </button>
            <Link
              href={`/products/${product._id}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Eye className="h-3.5 w-3.5" />
              Details
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}