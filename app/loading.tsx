import { ShoppingBasket } from 'lucide-react';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
      <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
        <ShoppingBasket className="h-7 w-7" />
      </div>
      <p className="text-sm font-semibold text-emerald-800">
        Loading fresh groceries...
      </p>
    </div>
  );
}