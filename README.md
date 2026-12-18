# GreenBasket – Smart Grocery Marketplace & Delivery System

GreenBasket is a full-stack online grocery marketplace and delivery platform that connects customers, store managers, and administrators in one centralized system. Customers can browse and search fresh groceries, manage carts, check out with Stripe payments, ask the Gemini AI shopping assistant for grocery advice and recipes, and track orders in real time. Store managers manage their store catalog and incoming orders, while administrators oversee users, stores, categories, orders, transactions, and platform analytics.

## Links

- **Live Site (Client):** `<UPDATE_WITH_VERCEL_LIVE_URL>`
- **Live API (Server):** `<UPDATE_WITH_RENDER_LIVE_URL>`
- **Client Repository:** https://github.com/shimlatjahan/greenbasket-client
- **Server Repository:** https://github.com/shimlatjahan/greenbasket-server

## Key Features

### Public Storefront & UI
- Responsive **Navbar** with logo, dynamic **Cart** counter, role-aware **Dashboard** link, and profile dropdown with logout.
- Modern **Home Page** with hero section, featured dynamic products, offers, platform highlights, and smooth animations built with Framer Motion.
- **Shop Page (`/products`)** with dynamic backend data, category filtering, search, and pagination.
- **Product Details (`/products/[id]`)** showing complete product info, pricing/discount, stock availability, store info, and Add to Cart actions.
- **AI Recipes Page (`/recipes`)** and **AI Grocery Assistant** powered by Google Gemini on the backend with loading states and error handling.
- Dedicated **`loading.tsx`**, **`error.tsx`**, and **`not-found.tsx`** (custom 404) pages, plus skeleton loaders, toast notifications (`sonner`), and empty states.

### Authentication & Security
- Powered by **Better Auth** with session handling and MongoDB persistence.
- Email & password login and registration with role selection (**Store Manager** / **Customer**) and password validation.
- **Google Social Login** with account linking enabled on the server.
- **Forgot / Reset Password (`/reset-password`)** workflow.
- Role-protected dashboards and environment-secured client configuration.

### Role-Based Dashboards (Backend Aggregations + Recharts)
- **Admin Dashboard (`/dashboard/admin`):** 8 dynamic overview stat cards, sales and status charts, Store Manager activation/deactivation, All Users, Stores, Orders, Transactions with status filtering, Category management (Create/Edit/Delete), and Profile editing.
- **Store Manager Dashboard (`/dashboard/manager`):** 8 dynamic store stat cards, charts, My Store product management (Add/Edit/Delete), incoming order management with status updates, and Profile editing (scoped to the manager's assigned store).
- **Customer Dashboard (`/dashboard/customer`):** Order overview stats and charts, My Orders tracking and cancellation, Cart shortcut, and Profile editing.

### Cart, Checkout & Payments
- Persistent **Cart (`/cart`)** with quantity updates (`+` / `−`), item removal, and live subtotal calculations.
- **Checkout (`/checkout`)** with delivery address form, server-calculated totals, and **Stripe** payment integration.
- Complete payment callback routes: **`/success`**, **`/fail`**, and **`/cancel`**.

## Application Routes

| Route | Purpose |
| --- | --- |
| `/` | Home storefront |
| `/products` | Shop catalog with search, filter, and pagination |
| `/products/[id]` | Product details page |
| `/recipes` | AI-assisted recipe & grocery suggestions |
| `/cart` | Shopping cart management |
| `/checkout` | Delivery address & checkout flow |
| `/success`, `/fail`, `/cancel` | Payment gateway callback pages |
| `/login` | User login (Email/Password + Google) |
| `/register` | Registration (Customer / Store Manager + Google) |
| `/reset-password` | Password reset flow |
| `/dashboard` | Role-based dashboard redirect |
| `/dashboard/admin` | Admin control panel |
| `/dashboard/manager` | Store Manager panel |
| `/dashboard/customer` | Customer panel |

## Tech Stack & npm Packages

### Dependencies
- `next`, `react`, `react-dom`
- `better-auth`
- `framer-motion`
- `lucide-react`
- `recharts`
- `sonner`

### Dev Dependencies
- `typescript`, `@types/node`, `@types/react`, `@types/react-dom`
- `tailwindcss`, `@tailwindcss/postcss`, `@tailwindcss/turbopack`
- `eslint`, `eslint-config-next`

## Environment Variables

Create a `.env.local` file in the root of `greenbasket-client` (do **not** add a trailing `/api` or `/`):

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

## Local Setup

```bash
git clone [https://github.com/shimlatjahan/greenbasket-client.git](https://github.com/shimlatjahan/greenbasket-client.git)
cd greenbasket-client
npm install
# Create .env.local with NEXT_PUBLIC_API_URL
npm run dev
```

Build for production:

```bash
npm run build
npm run start
```

## Demo Accounts

- **Admin:** Provided securely in the assignment submission portal.
- **Store Manager:** `sonia@gmail.com` / `Admin@123` (linked to active store `GreenBasket Fresh Hub`)
- **Customer:** `admin@greenbasket.com` / `Admin@123` *(role: `customer`)*

> **Note:** Private secrets, database URIs, and personal admin credentials are never committed to this repository.