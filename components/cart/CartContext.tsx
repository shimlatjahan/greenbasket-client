'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { getEffectivePrice } from '@/lib/api';
import type { Product } from '@/types';

const STORAGE_KEY = 'greenbasket_cart_v1';

export interface CartItem {
  productId: string;
  title: string;
  price: number;
  discountPrice: number;
  effectivePrice: number;
  unit: string;
  stock: number;
  image: string;
  storeName: string;
  categoryName: string;
  quantity: number;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  addToCart: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function resolveStoreName(product: Product): string {
  if (typeof product.store === 'object' && product.store?.name) {
    return product.store.name;
  }
  if (typeof product.storeId === 'object' && product.storeId?.name) {
    return product.storeId.name;
  }
  return 'GreenBasket Fresh Hub';
}

function resolveCategoryName(product: Product): string {
  return typeof product.category === 'object' && product.category !== null
    ? product.category.name
    : '';
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // Ignore corrupt localStorage data
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        toast.error(`${product.title} is currently out of stock.`);
        return;
      }

      const existing = items.find((item) => item.productId === product._id);
      if (existing && existing.quantity + quantity > product.stock) {
        toast.error(`Only ${product.stock} available for ${product.title}.`);
        return;
      }

      const effectivePrice = getEffectivePrice(
        product.price,
        product.discountPrice
      );
      const image =
        product.images?.[0] ||
        'https://placehold.co/600x450/ecfdf5/065f46?text=GreenBasket';

      setItems((prev) => {
        const found = prev.find((item) => item.productId === product._id);
        if (found) {
          const nextQty = Math.min(found.quantity + quantity, product.stock);
          return prev.map((item) =>
            item.productId === product._id
              ? {
                  ...item,
                  quantity: nextQty,
                  stock: product.stock,
                  effectivePrice,
                }
              : item
          );
        }

        return [
          ...prev,
          {
            productId: product._id,
            title: product.title,
            price: product.price,
            discountPrice: product.discountPrice,
            effectivePrice,
            unit: product.unit,
            stock: product.stock,
            image,
            storeName: resolveStoreName(product),
            categoryName: resolveCategoryName(product),
            quantity: Math.min(quantity, product.stock),
          },
        ];
      });

      toast.success(`Added ${product.title} to your cart.`);
    },
    [items]
  );

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const safeQty =
          item.stock > 0 ? Math.min(quantity, item.stock) : quantity;
        return { ...item, quantity: safeQty };
      })
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
    toast.success('Item removed from cart.');
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce((sum, item) => sum + item.effectivePrice * item.quantity, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      totalItems,
      subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
    }),
    [
      items,
      totalItems,
      subtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}