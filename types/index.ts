export type UserRole = 'admin' | 'manager' | 'customer';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  image?: string;
  phone?: string;
  address?: string;
  role: UserRole;
  storeId?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
}

export interface Product {
  isFeatured?: boolean;
  store?: string | { _id?: string; name?: string; slug?: string } | null;
  _id: string;
  title: string;
  slug: string;
  description?: string;
  price: number;
  discountPrice: number;
  unit: string;
  stock: number;
  images: string[];
  isOrganic: boolean;
  category: Category | string;
  storeId?: string | { _id?: string; name?: string; slug?: string } | null;
  tags?: string[];
  averageRating?: number;
  reviewCount?: number;
  soldCount?: number;
}

export interface Store {
  _id: string;
  name: string;
  description?: string;
  logo?: string;
  address?: string;
  managerId: string;
  isActive: boolean;
  productCount?: number;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  searchKeyword?: string;
}

export interface RecipeSuggestionResponse {
  recipe: {
    dish: string;
    servings: number;
    summary: string;
    ingredients: RecipeIngredient[];
    steps: string[];
  };
  matchedProducts: Product[];
}