# AGENTS.md — Sasthas E-Commerce Web App (MERN + User & Admin Portals + 3D Scroll)

Read this file completely before writing any code. Keep this single file at the repository root named exactly `AGENTS.md` (remove any duplicate copies).

Work strictly in order:
1. Complete **Section 12 (Launch Phases 1–7)** one phase at a time until the full store works end-to-end in Razorpay test mode.
2. Only after Phases 1–7 pass, complete **Section 13 (Post-Launch Hardening H1–H7)** one phase at a time.

Finish, run, and verify each phase's gate before starting the next. Do not build everything at once.

## 1. Project Overview & Scope

- **Domain**: Single-brand boutique e-commerce store selling designer blouses, kids' dresses, and sarees.
- **Brand name**: **Sasthas** (store in a single frontend/backend config constant `BRAND_NAME` so it can be changed in one place if needed).
- **Two portals in one modular monolith**:
  - **Customer storefront** (`/` and storefront routes): editorial boutique shopping experience with scroll-driven 3D animation on the landing page and an optional on-demand 3D viewer on product pages.
  - **Admin portal** (`/admin/*`): fast, clean operations dashboard for products, 3D models, categories, coupons, orders, and customers.
- **Performance principle**: 3D animations live **only** on the landing page (`/`) and optional product viewer (`/product/:id`). Every other page (shop, cart, checkout, orders, profile, admin) stays lightweight and 2D.
- **Mobile first**: Most shoppers and admins will use phones. Design at `360px` width first, then scale up.
- **Out of scope (do not build)**:
  - Multi-vendor marketplace features (seller onboarding, payouts, commissions, tenant isolation).
  - Microservices, Redis, or external queue infrastructure (stay a modular monolith; use MongoDB for the outbox in H5).
  - Recommendations, recently viewed products, and abandoned-cart emails (post-launch enhancements, not launch blockers).

## 2. Tech Stack & Monorepo Structure

### Launch Stack (Phases 1–7)

- **Frontend**: React 18+ (Vite), React Router v6+, Zustand (or Redux Toolkit), Tailwind CSS
- **3D & Scroll Animation**: Three.js, `@react-three/fiber` (R3F), `@react-three/drei`, `gsap` (with `ScrollTrigger`), `lenis`
- **Backend**: Node.js 20+, Express, MongoDB with Mongoose (MongoDB Atlas replica set for transactions)
- **Auth & Security**: JWT in `httpOnly` cookie, `bcrypt`, role-based access (`user`, `admin`), double-submit CSRF protection, `helmet`, `cors`, `express-rate-limit`
- **Media & 3D Assets**: Cloudinary (images + `.glb` models via `resource_type: 'raw'`), Multer (memory storage + magic-byte file-signature validation)
- **Payments**: Razorpay (test mode first; server-side HMAC-SHA256 verification + raw-body webhook)
- **Validation**: Zod (preferred) or Joi on every request body, query, and param
- **Currency & Locale**: INR (`₹`) by default, formatted with `Intl.NumberFormat('en-IN')`; keep currency, locale, tax, and shipping rules configurable rather than hardcoded

### Additional Approved Dependencies for Hardening (H1–H7)

- `resend`, `pino`, `@sentry/node`, `@sentry/react`, `vitest`, `supertest`, `mongodb-memory-server`, `@playwright/test`
- Ask before adding any dependency not listed above.

### Repository Layout

```text
/
├── AGENTS.md
├── client/
│   ├── src/
│   │   ├── config/          # brand constants, env helpers
│   │   ├── layouts/         # StoreLayout (with mobile bottom nav), AdminLayout
│   │   ├── pages/
│   │   │   ├── store/       # Landing, Shop, ProductDetail, Cart, Checkout, Orders, Wishlist, Profile
│   │   │   └── admin/       # Dashboard, Products, ProductForm, Categories, Coupons, Orders, Customers, AuditLog
│   │   ├── components/
│   │   │   ├── common/      # Buttons, Inputs, ScallopedDivider, ArchCard, BottomSheet, Skeletons
│   │   │   ├── store/       # ProductCard, FilterSheet, StickyCartBar
│   │   │   └── admin/       # StatCard, ResponsiveTable, StockQuickEdit
│   │   ├── three/           # Lazy-loaded 3D scenes, HeroCanvas, GarmentModel, ProductViewer3D, WebGLFallback
│   │   ├── services/        # Axios/fetch API clients (auth, products, cart, orders, admin)
│   │   ├── store/           # Zustand / Redux slices (auth, cart, ui)
│   │   └── hooks/           # useLenisScroll, useReducedMotion, useWebGLSupport
│   └── .env.example
└── server/
    ├── src/
    │   ├── config/          # db.js, cloudinary.js, razorpay.js, env.js, constants.js
    │   ├── models/          # User, Product, Category, Cart, Order, Review, Coupon (+ hardening models in H1–H5)
    │   ├── routes/          # auth, products, categories, cart, wishlist, orders, payment, users, admin, health
    │   ├── controllers/     # Thin route handlers
    │   ├── services/        # finalizeOrder, refundService, pricingService, shippingAdapter
    │   ├── middleware/      # auth, requireRole, csrf, validate, upload, errorHandler, rateLimiter
    │   ├── validators/      # Zod/Joi schemas
    │   ├── utils/           # apiResponse, asyncHandler, fileSignature
    │   └── seeds/           # seed.js (admin account, categories, sample products, WELCOME10 coupon)
    └── .env.example
```

## 3. Design System (Grounded in Boutique Interior & Brand Palette)

### Color Palette (`tailwind.config.js`)

```js
theme: {
  extend: {
    colors: {
      cream: '#FAF8F5',    // Page background
      white: '#FFFFFF',    // Elevated cards and modals
      mint: '#CFE5E0',     // Primary pastel surface (mirrors boutique counter & shelving)
      sky: '#DCE8F0',      // Secondary pastel surface (powder blue)
      peach: '#F2C9B8',    // Accent 1 (blush peach — display plinths)
      blush: '#F4C6CF',    // Accent 2 (soft pink — velvet seating & highlights)
      gold: '#C9A55C',     // Brass gold — CTA buttons, thin borders, icons, active states
      charcoal: '#3B3A3E', // ALL body text, headings, admin sidebar, scalloped trim accents
      walnut: '#8A5A3B',   // Deep brand accent (warm wood flooring & ceiling medallion tones)
      maroon: '#6B1F2A',   // Sale badges, alerts, destructive/error states
    },
  },
}
```

### Contrast & Usage Rules

- **Text contrast**: All body text and headings use `charcoal` (`#3B3A3E`) on light surfaces, or `white` (`#FFFFFF`) on `charcoal`/`maroon`. Never place text in `mint`, `sky`, `peach`, or `blush` on a light background (fails WCAG AA contrast).
- **Brass gold (`#C9A55C`)**: Use for primary CTA buttons, thin 1px–1.5px borders, active tabs, and icons. Never use `gold` for small body text on white or cream backgrounds.
- **Buttons**:
  - Primary CTA: `bg-gold text-charcoal font-medium rounded-full` (hover: slightly deeper warm gold).
  - Secondary: `border border-charcoal/20 bg-mint/40 text-charcoal rounded-full` or `border-mint`.
  - Destructive: `bg-maroon text-white rounded-full`.
- **Admin panel**: `charcoal` sidebar on desktop (drawer on mobile), `cream` page canvas, `white` cards with subtle `charcoal/10` borders, `gold` strictly for active navigation and key primary actions, `maroon` for low-stock and cancellation alerts.

### Typography & Boutique Shape Language

- **Typography**: Pair an editorial serif or script-accented display font for hero/section titles with a clean geometric sans-serif for UI and body text. Keep body copy `>= 16px`.
- **Boutique architectural cues** (drawn from the physical Sasthas store):
  - **Arch & capsule frames**: Rounded arch image masks (`border-radius: 9999px 9999px 16px 16px`) on hero showcases, category cards, and featured lookbooks, plus vertical pill/capsule frames inspired by the boutique's brass-rimmed mirrors.
  - **Scalloped (wavy) dividers**: Reusable SVG scalloped section dividers (horizontal between landing sections, optional subtle vertical accent strip on hero/banners) echoing the boutique's signature scalloped wall trim.
  - **Fluted & brass trim details**: Subtle vertical pill-fluted surface patterns on mint hero/banner cards and thin `1px` brass-gold outlines inspired by the curved garment racks and shelving.
  - **Circular brand badge**: Clean circular `Sasthas` script emblem for header/footer and loading state.
  - **Airy spacing**: Generous whitespace, flat layered surfaces, and very soft/minimal elevation instead of heavy drop shadows.

## 4. Roles, Auth & Access Control

- **`guest`**: Browse storefront, view 3D landing/product scenes, filter/search products, and manage a local cart (`localStorage`). Login is required only at checkout, wishlist, reviews, and order tracking.
- **`user`**: Everything a guest can do + server-synced cart (auto-merges guest cart on login), wishlist, checkout, order history, cancellation/return requests, saved addresses, profile, and verified-buyer reviews.
- **`admin`**: Full access to `/admin/*` and `/api/admin/*`.
- **Server-side enforcement**: Every `/api/admin/*` route MUST pass both `requireAuth` and `requireRole('admin')` middleware. Frontend route guards are for UX only and never substitute for backend authorization.

## 5. Page Routes

### Customer Portal (`StoreLayout`)

| Route | Page | Key Behavior & Notes |
|---|---|---|
| `/` | Landing | Scroll-driven 3D hero, scalloped transitions, animated collections, new arrivals, boutique story |
| `/shop` | Product listing | 2-col grid on mobile, 3 on tablet, 4 on desktop; filters in a bottom sheet; search, sort, pagination |
| `/category/:slug` | Category listing | Reuses Shop layout scoped to category |
| `/product/:id` | Product detail | Swipeable image gallery, size/color variant picker, on-demand 3D `.glb` viewer (if `modelUrl`), sticky mobile Add to Cart bar, verified-buyer reviews |
| `/cart` | Cart | Quantity controls, remove item, coupon code input, server-computed totals |
| `/login`, `/register` | Auth | Redirect back to previous route (`state.from`) after login; merges local guest cart into server cart |
| `/checkout` | Checkout | Requires login; single-column mobile form, saved address picker, shipping summary |
| `/payment` | Payment | Razorpay checkout modal; handles success, failure, and user-cancelled states gracefully |
| `/order-success/:id` | Confirmation | Order number, itemized summary, payment confirmation |
| `/orders` | My orders | Order list with status badges |
| `/orders/:id` | Order detail | Item snapshots, status timeline, tracking info (H5), cancel (if `placed`/`confirmed`) or return request (if `delivered` within return window), clear out-of-stock refund notice if applicable |
| `/wishlist` | Wishlist | Saved items with one-tap Move to Cart |
| `/profile` | Profile | Edit profile details, manage saved addresses, change password |
| `*` | 404 | Clean boutique empty state with link back to `/shop` |

**Mobile navigation**: Persistent bottom tab bar (`Home`, `Shop`, `Wishlist`, `Cart` with item count badge, `Profile`) respecting `env(safe-area-inset-bottom)`.

### Admin Portal (`AdminLayout`)

| Route | Page | Key Behavior & Notes |
|---|---|---|
| `/admin/login` | Admin login | Uses shared auth endpoint, verifies `role === 'admin'`, rejects non-admins |
| `/admin` | Dashboard | Total revenue, order count, pending orders, low-stock alerts, recent orders, sales trend chart |
| `/admin/products` | Products | Search, category/status filter, pagination, toggle active, edit/delete, atomic variant restock; table on desktop, stacked cards `< 768px` |
| `/admin/products/new` | Add product | Multi-image Cloudinary upload, variant matrix (SKU, size, color, stock, active), price/salePrice, optional `.glb` 3D model upload |
| `/admin/products/:id/edit` | Edit product | Reuses Add Product form prefilled with existing product |
| `/admin/categories` | Categories | Create, edit, reorder, upload an optional banner, assign a parent collection and default size template, toggle storefront visibility, and delete only when no products or subcategories remain |
| `/admin/coupons` | Coupons | List, create, edit, deactivate. Show usage count and expiry |
| `/admin/orders` | Orders | Filter by status, search by order number or customer |
| `/admin/orders/:id` | Order detail | Customer info, shipping snapshot, line items, status update dropdown with note; approve/reject return requests; initiate refund; update shipment tracking (H5) |
| `/admin/customers` | Customers | Customer list with order count, total spend, and per-customer order history |
| `/admin/audit-logs` | Audit logs (H4) | Read-only append-only log viewer filterable by actor, action, and date |

## 6. API Contract

- Prefix all routes with `/api`.
- Standard JSON envelope: `{ success: boolean, data: any, message: string, meta?: { page, limit, total, totalPages } }`.
- Use accurate HTTP status codes (`200`, `201`, `202`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`).

### Auth
- `POST /api/auth/register` — create `user` account, set `httpOnly` JWT cookie + `csrf` cookie
- `POST /api/auth/login` — authenticate, set `httpOnly` JWT cookie + `csrf` cookie
- `POST /api/auth/logout` — increment `tokenVersion`, clear JWT cookie
- `GET /api/auth/me` — return current authenticated user profile & role (and refresh `csrf` cookie if missing)

### Public Storefront, Webhooks & Health
- `GET /api/health` — returns server status and MongoDB connectivity check
- `GET /api/products` — query params: `category`, `search`, `minPrice`, `maxPrice`, `inStock`, `sort` (`newest`, `price_asc`, `price_desc`, `popular`), `page`, `limit`
- `GET /api/products/:id` — accept MongoDB `_id` or `slug`; include reviews summary
- `GET /api/categories` — active categories with product counts
- `POST /api/payment/webhook` — public route (no auth cookie, exempt from CSRF and strict rate limiter). Verify `X-Razorpay-Signature` as HMAC-SHA256 of the **raw** request body using `RAZORPAY_WEBHOOK_SECRET` with `crypto.timingSafeEqual`. Handle `payment.captured` (calls `finalizeOrder`), `payment.failed` (`paymentStatus: 'failed'`), `refund.created`, `refund.processed` (`refund.status: 'succeeded'`, `paymentStatus: 'refunded'`), and `refund.failed` (`refund.status: 'failed'`). Always respond `200` quickly once the signature is valid.

### Customer (requires `requireAuth` + CSRF header on state-changing requests)
- `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:itemId`, `DELETE /api/cart/:itemId`, `POST /api/cart/merge` (merges guest cart on login; validates variant ownership and active state)
- `POST /api/cart/coupon` — validate coupon code and return discount breakdown
- `GET /api/wishlist`, `POST /api/wishlist`, `DELETE /api/wishlist/:productId`
- `POST /api/orders` — create pending order from server cart; recompute all prices, discounts, shipping, and check variant stock on server (supports `Idempotency-Key` header in H1)
- `GET /api/orders`, `GET /api/orders/:id`, `PUT /api/orders/:id/cancel`
- `POST /api/orders/:id/return` — body `{ reason, note? }`. Allowed only when status is `delivered` and within `RETURN_WINDOW_DAYS` (default `7`; return `422` if outside the window). Sets status to `return_requested` and records `returnReason` and `returnRequestedAt`.
- `POST /api/payment/create-order` — create Razorpay order for a pending order (supports `Idempotency-Key` header in H1)
- `POST /api/payment/verify` — verify Razorpay HMAC-SHA256 signature and call `finalizeOrder(orderId, razorpayPaymentId)`
- `PUT /api/users/profile`, `PUT /api/users/password` (password change increments `tokenVersion`)
- `POST /api/users/addresses`, `PUT /api/users/addresses/:addressId`, `DELETE /api/users/addresses/:addressId`
- `POST /api/products/:id/reviews` — allowed only for users with a `delivered` order containing that product

### Admin (requires `requireAuth` + `requireRole('admin')` + CSRF header on state-changing requests)
- `GET /api/admin/stats` — revenue, order counts by status, 30-day sales series, low-stock products, recent orders
- `GET /api/admin/products`, `GET /api/admin/products/:id`, `POST /api/admin/products`, `PUT /api/admin/products/:id`, `DELETE /api/admin/products/:id`
- `POST /api/admin/products/:id/restock` — body `{ variantId, delta }`, positive integer only; atomically increments that active variant and the derived product `totalStock`. Product edits cannot overwrite live stock.
- `POST /api/admin/products/upload` — upload product images (`<= 5 MB`) or `.glb` 3D models (`<= 10 MB`, Cloudinary `resource_type: 'raw'`), validated by magic-byte file signature
- `POST /api/admin/categories`, `PUT /api/admin/categories/:id`, `DELETE /api/admin/categories/:id` — categories support generated slugs, description/banner, optional parent, default size template, display order, visibility; deletion is blocked while products or subcategories remain.
- `GET /api/admin/coupons`, `POST /api/admin/coupons`, `PUT /api/admin/coupons/:id`, `DELETE /api/admin/coupons/:id`
- `GET /api/admin/orders`, `GET /api/admin/orders/:id`, `PUT /api/admin/orders/:id/status` — enforces valid state transitions; shipping requires a courier and tracking number.
- `PUT /api/admin/orders/:id/return` — body `{ decision: 'approve' | 'reject', note, restockItems? }`. Approve sets status `returned`. Reject sets status back to `delivered` with the note saved in `statusHistory`.
- `POST /api/admin/orders/:id/refund` — atomically claims and initiates a full Razorpay refund for a paid order and returns `202` with a pending/processing status. Returns `409` if a refund is already `requested`, `processing`, or `succeeded`. Never sets `paymentStatus: 'refunded'` until `refund.processed` webhook or reconciliation confirms it.
- `GET /api/admin/customers`, `GET /api/admin/customers/:id`

## 7. Data Models (Mongoose)

All schemas include `{ timestamps: true }`.

- **User**: `name`, `email` (unique, indexed, lowercase), `passwordHash` (`select: false`), `phone`, `role` (`'user' | 'admin'`, default `'user'`), `tokenVersion` (number, default `0` — checked on auth to invalidate sessions on logout/password change), `addresses[]` (`label`, `fullName`, `phone`, `line1`, `line2`, `city`, `state`, `pincode`, `isDefault`), `wishlist[]` (`ObjectId` ref `Product`).
- **Category**: `name`, `slug` (unique, indexed), `description`, optional `banner` (`{ url, publicId, alt }`), optional `parent` ref, `defaultSizeTemplate` (`label`, `sizes[]`), `image` (`{ url, publicId }`), `displayOrder`, `isActive`.
- **Product**: `name`, `slug` (unique, indexed), `description`, `price`, `salePrice`, `category` (ref `Category`, indexed), `images[]` (`{ url, publicId, alt }`), `variants[]` (stable subdocument `_id`, unique `sku`, `size`, `color`, optional `customization`, `stock`, `isActive`, optional `priceOverride`), `totalStock` (derived and server-computed from active variants; never accepted from client), `modelUrl` (optional `.glb` URL), `ratingAvg`, `ratingCount`, `isFeatured`, `isActive` (indexed). Add text index on `name` and `description`.
- **Cart**: `user` (unique ref `User`), `items[]` (`product` ref `Product`, exact `variantId`, snapshot `sku`, `size`, `color`, `qty`). Reject unknown, inactive, or foreign `variantId`.
- **Coupon**: `code` (unique uppercase), `type` (`'percent' | 'flat'`), `value`, `minOrderAmount`, `maxDiscount`, `usageLimit` (number, optional), `usedCount` (number, default `0`), `expiresAt`, `isActive`.
- **Order**: `orderNumber` (unique human-readable ID, e.g. `SAS-2026-0001`), `user` (ref `User`, indexed), `items[]` (immutable snapshot: `product`, `variantId`, `sku`, `name`, `price`, `image`, `size`, `color`, `qty`), `shippingAddress` (snapshot), `subtotal`, `discount`, `couponCode`, `shipping`, `total`, `paymentStatus` (`'pending' | 'paid' | 'failed' | 'refunded'`), `refund` (`{ status: 'none' | 'requested' | 'processing' | 'succeeded' | 'failed', razorpayRefundId, amount, requestedAt, completedAt, failureReason }`), `shipment` (`carrier`, `trackingNumber`, `shippedAt`, `deliveredAt`), `razorpayOrderId`, `razorpayPaymentId`, `status` (`'placed' | 'confirmed' | 'shipped' | 'delivered' | 'return_requested' | 'returned' | 'cancelled'`), `returnReason`, `returnRequestedAt`, `statusHistory[]` (`status`, `note`, `updatedBy`, `at`).
- **Review**: `user` (ref `User`), `product` (ref `Product`, indexed), `rating` (`1..5`), `comment`. Unique compound index on `{ user: 1, product: 1 }`.

## 8. 3D Scroll Animation Architecture & Performance Rules

### Where 3D Runs
- **Allowed ONLY on**:
  1. **Landing page (`/`)** — scroll-linked 3D hero showcase + depth-animated collections section.
  2. **Product detail (`/product/:id`)** — optional on-demand 3D viewer when `product.modelUrl` exists.
- **Strictly 2D (no Three.js loaded)**: `/shop`, `/category/*`, `/cart`, `/checkout`, `/orders/*`, `/wishlist`, `/profile`, and all `/admin/*` routes. Keep Three.js, R3F, drei, GSAP, and Lenis out of the main entry chunk via `React.lazy`.

### Scroll-Driven 3D Storyboard (`/`)
1. **Smooth scroll sync**: Initialize **Lenis** on the landing page only, pipe `lenis.on('scroll', ScrollTrigger.update)`, and drive Lenis from `gsap.ticker.add` (clean up both on unmount).
2. **Zero React re-renders per scroll frame**: Write GSAP `ScrollTrigger` progress (`0` to `1`) into a mutable ref (`scrollProgressRef.current`), and read that ref inside R3F's `useFrame` to interpolate rotation, vertical float, camera FOV/position, and subtle lighting shifts smoothly at 60fps.
3. **Scroll beats**:
   - **Beat 1 (Hero Intro, `0%–35%`)**: Floating 3D boutique garment (embroidered blouse or dress `.glb`, or a clean sculpted placeholder mesh with a clear `// TODO: replace with Draco-compressed .glb` comment) rotates gently over a `peach`-to-`sky` soft studio gradient framed by an arch motif.
   - **Beat 2 (Craft & Silhouette, `35%–70%`)**: As the user scrolls, the 3D garment rotates 180–270°, scales/shifts cleanly to reveal craftsmanship callouts (fabric, embroidery, tailored fit) without overlapping text on `360px` screens.
   - **Beat 3 (Collections Handoff, `70%–100%`)**: 3D hero settles and fades out smoothly across a scalloped SVG divider into the Featured Collections section, where arch-masked category cards (Blouses, Kids' Dresses, Sarees) animate in with GSAP 3D depth transforms (`y`, `rotateX`, `scale`).
   - **Post-3D sections**: New Arrivals and Boutique Story scroll normally with zero WebGL overhead.

### Performance & Fallback Rules
- **Static-first loading**: Render a crisp static hero poster image immediately; lazy-load `<Canvas>` inside `<Suspense>` and cross-fade in once the model is ready.
- **Pause when offscreen**: Use `IntersectionObserver` on the hero container to pause/suspend rendering (`frameloop={isVisible ? 'always' : 'demand'}`) once scrolled past.
- **Asset & GPU budgets**: `dpr={[1, 1.5]}`, `.glb` models `< 2 MB` (Draco-compressed via `useGLTF`), baked/lightweight studio lighting (`Environment` preset or simple directional + hemisphere lights), no heavy post-processing (`Bloom`, `SSAO`, etc.).
- **Mandatory fallbacks**: Wrap `<Canvas>` in a React `ErrorBoundary` and listen for `webglcontextlost`. Automatically render the static hero image (no WebGL mounted) when:
  - `prefers-reduced-motion: reduce` is enabled,
  - WebGL is unavailable or context is lost, or
  - Device is low-end (`navigator.hardwareConcurrency <= 2` or `navigator.deviceMemory <= 2`).
- **Touch scroll safety**: Never let `OrbitControls` hijack vertical page scrolling on phones. On `/product/:id`, default to the 2D image gallery and reveal the interactive 3D viewer via an explicit **"View in 3D"** toggle/modal or container with clear touch handling.
- **Cleanup**: Dispose geometries, materials, and textures on unmount, and kill all `ScrollTrigger` instances and Lenis listeners on route change.

## 9. Mobile-First Requirements

- Design for `360px` first; test at `360px`, `390px`, `768px`, and `1280px`.
- Zero horizontal overflow (`overflow-x: clip`) at every breakpoint.
- Minimum tap target `44x44px` with at least `8px` spacing between interactive controls.
- Body text `>= 16px`; form inputs `>= 16px` (prevents iOS Safari auto-zoom).
- Use `100dvh` instead of `100vh` for full-height hero and drawers.
- Include `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` and apply `env(safe-area-inset-bottom)` padding to the bottom tab bar and sticky Add to Cart bar.
- Product grid: `2` columns on phones, `3` on tablets (`>= 768px`), `4` on desktop (`>= 1024px`).
- Filters open in a bottom sheet on mobile; product detail uses a sticky bottom Add to Cart bar on mobile.
- Checkout is strictly single-column on mobile; use `inputmode="numeric"` for phone and 6-digit Indian PIN code fields.
- Images delivered as WebP/AVIF via Cloudinary transformations (`f_auto,q_auto`) with `srcset` and `loading="lazy"` (eager + `fetchpriority="high"` only on above-the-fold hero poster).
- Route-level code splitting with `React.lazy`. Target **Lighthouse Mobile >= 85** (Performance, Accessibility, Best Practices, SEO).

## 10. Security, Payments & Reliability

### Auth, Cookies, CSRF & Deployment
- Never commit `.env` files; maintain up-to-date `.env.example` files for both `/client` and `/server`.
- Hash passwords with `bcrypt` (`>= 10` salt rounds). Store JWT in `httpOnly` cookies and verify `user.tokenVersion` on every authenticated request.
- **Preferred deployment**: serve the frontend and API through one origin, proxying the API under `/api`. Use a host-only cookie (omit `domain`), `sameSite: 'lax'`, and `secure: true` in production. Set `COOKIE_DOMAIN` only if separate subdomains require shared cookies. Test cookies, CORS, and CSRF on the real staging domain before launch.
- **CSRF protection (always on)**: for every `POST`, `PUT`, `PATCH`, and `DELETE` request, require header `X-CSRF-Token` matching the `csrf` cookie (`CSRF_COOKIE_NAME`, double-submit token). `POST /api/payment/webhook` is exempt because it verifies its own HMAC signature. `SameSite` is defense-in-depth, not a replacement for CSRF protection.
- Behind a host proxy (Render, Railway, Heroku), set `app.set('trust proxy', 1)` or secure cookies will not be set.
- Client requests must send `withCredentials: true` (axios) or `credentials: 'include'` (fetch), and the server CORS config must have `credentials: true` with an exact allowed origin (`CLIENT_URL`), never `*`.

### Input Validation, Uploads & Hardening
- Enable `helmet` and `express-rate-limit` on `/api/auth/*`, `/api/payment/create-order`, and `/api/payment/verify`.
- Validate and strip unknown fields from every request body with Zod/Joi; never allow user-facing payloads to set `role`, `paymentStatus`, `price`, `discount`, `totalStock`, `refund`, or `status`. Sanitize against NoSQL operator injection (`$gt`, `$ne`, etc.).
- **Upload validation by file signature**: inspect the file's leading magic bytes (not just filename extension or MIME header) to allow only valid JPEG/PNG/WebP images (`<= 5 MB`) and binary glTF `.glb` (`glTF` magic header, `<= 10 MB`, uploaded to Cloudinary with `resource_type: 'raw'`).
- Central Express error handler returning structured JSON; never leak stack traces in production or log passwords, tokens, cookies, signatures, or payment secrets.
- Every page and async widget must implement **loading** (skeleton), **empty**, and **error** (retry) states.

### Pricing, Coupons, Webhooks & Order Finalization
- **Never trust client prices, discounts, or shipping**: always recompute item prices, coupon discounts, shipping, and grand total on the server from DB records.
- **Coupon validation (server only)**: code is case-insensitive, must be active, not expired, `subtotal >= minOrderAmount`, and `usedCount < usageLimit` (if set). Discount is capped at `maxDiscount`. Increment `usedCount` only when payment is verified, inside `finalizeOrder`.
- **Razorpay signature verification**: verify `razorpay_order_id + '|' + razorpay_payment_id` with `crypto.createHmac('sha256', RAZORPAY_KEY_SECRET)` using `crypto.timingSafeEqual`.
- **Razorpay webhook setup**:
  - Mount `POST /api/payment/webhook` with `express.raw({ type: 'application/json' })` **before** `express.json()`. Parsed JSON breaks signature verification.
  - Exclude the webhook from auth, CSRF, and strict rate-limiter middleware.
  - Locally, test with a tunnel (e.g. `ngrok`) and register the webhook URL in the Razorpay dashboard.
- **Finalize order (single function `finalizeOrder(orderId, razorpayPaymentId)`)**, used by both `/api/payment/verify` and `/api/payment/webhook`:
  1. If the order is already `paid`, return it unchanged (idempotent).
  2. Do not reserve stock before payment. Decrement variant stock atomically for every item (`$inc` with a `$gte: qty` filter) inside a MongoDB transaction so all items succeed or none do. (Transactions require a replica set; MongoDB Atlas provides one.)
  3. If any item fails (out of stock): roll back the transaction, initiate an asynchronous full Razorpay refund (`refund.status = 'processing'`, `status = 'cancelled'`), append a `statusHistory` note `"Out of stock after payment"`, and show the customer a clear notice on the order page. **Do not** set `paymentStatus: 'refunded'` until `refund.processed` webhook or reconciliation confirms it.
  4. If all items succeed: set `paymentStatus: 'paid'`, `status: 'confirmed'`, increment coupon `usedCount` (if a coupon was applied), and clear the user's cart.

## 11. Environment Variables

```dotenv
# server/.env (Phases 1–7)
NODE_ENV=development
PORT=5000
MONGO_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
COOKIE_DOMAIN=
CSRF_COOKIE_NAME=csrf
RETURN_WINDOW_DAYS=7
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# server/.env additions (Hardening H1–H7)
RESEND_API_KEY=
EMAIL_FROM=
SENTRY_DSN=
LOG_LEVEL=info

# client/.env (Phases 1–7)
VITE_API_URL=http://localhost:5000/api
VITE_RAZORPAY_KEY_ID=

# client/.env additions (Hardening H7)
VITE_SENTRY_DSN=
```

## 12. Launch Build Phases (Phases 1–7)

Stop at the end of each phase, run both servers/checks, and report: (1) files added/modified, (2) exact commands to run and test, (3) acceptance-test results, and (4) remaining gaps/TODOs.

1. **Phase 1 — Backend Foundation & Security**: Monorepo init (`/client`, `/server`), Express setup (`trust proxy`, CORS, Helmet, CSRF double-submit middleware, rate limiter), MongoDB connection, Mongoose models (including `tokenVersion`, stable variant `_id` + unique `sku`, `Order.refund`), auth (`register`, `login`, `logout`, `me`), `requireAuth` + `requireRole` middleware, Zod validation middleware, `/api/health`, central error handler.
   - *Done when*: An admin and a user can register/log in via `httpOnly` cookies, state-changing routes reject missing/mismatched `X-CSRF-Token`, logout/password change revokes old tokens, and `/api/admin/*` rejects guests (`401`) and regular users (`403`).
2. **Phase 2 — Catalog, Variants, Media & Seed APIs**: Product and category CRUD, stable variant validation (unique SKU, server-computed `totalStock`), Multer + magic-byte signature validation (`<= 5 MB` images, `<= 10 MB` `.glb` uploaded with `resource_type: 'raw'`), Cloudinary integration, search/filter/sort/pagination, and `seed.js` creating 1 admin account, 3 categories (Blouses, Kids' Dresses, Sarees), sample products, and 1 coupon (`WELCOME10` — 10% off, min order ₹999, max discount ₹300).
   - *Done when*: Seed runs cleanly, invalid file signatures/oversized uploads are rejected, public `/api/products` filters/paginates accurately, and admin upload/CRUD works end-to-end.
3. **Phase 3 — Admin Portal**: `AdminLayout` (charcoal sidebar + mobile drawer), `/admin/login`, Dashboard stats & chart, Products list + Add/Edit form (images, variants with SKU/stock, optional `.glb`), Categories, Coupons (`/admin/coupons`), Orders list/detail/status/return/refund controls, and Customers.
   - *Done when*: An admin can log in, create/edit a product with images and variants, and manage coupons on a `360px` phone viewport with zero horizontal scroll.
4. **Phase 4 — Customer Storefront (2D Plain UI)**: `StoreLayout` with mobile bottom tab bar, Shop (2-col mobile grid + filter bottom sheet), Category page, Product Detail (gallery, variant picker, sticky mobile Add to Cart bar, reviews), Guest + Server Cart with login merge and coupon preview, Wishlist, Auth pages, Profile & Addresses.
   - *Done when*: A guest can browse, add to cart, log in (preserving cart), and manage wishlist/profile cleanly on mobile and desktop with WebGL disabled.
5. **Phase 5 — Checkout, Orders, Webhooks, Returns & Razorpay Payment**: Single-column Checkout, server-side coupon and price/shipping calculation, server-side order creation, Razorpay test-mode checkout, `POST /api/payment/verify` and raw-body `POST /api/payment/webhook` both calling transactional `finalizeOrder`, Order Success, My Orders, Order Detail (cancel, return request within `RETURN_WINDOW_DAYS`), and Admin status/return/async refund actions.
   - *Done when*: A full Razorpay test payment completes and verifies on the server; stock decrements exactly once; a payment with the tab closed is still confirmed via webhook; a race for the last unit rolls back and initiates an async auto-refund with zero negative stock; a delivered order can be returned within `RETURN_WINDOW_DAYS` (returning `422` after the window), approved, and refunded (`202` on initiate, `409` on duplicate request, `paymentStatus: 'refunded'` upon `refund.processed` webhook); and a coupon applies, caps correctly, and increments `usedCount`.
6. **Phase 6 — 3D Scroll Animation Layer**: Lazy-loaded R3F + Lenis + GSAP ScrollTrigger landing page hero (floating 3D garment with scroll beats + scalloped SVG transitions + depth-animated collections) and on-demand `/product/:id` 3D `.glb` viewer, with all performance and reduced-motion/WebGL fallbacks from Section 8.
   - *Done when*: Scrolling `/` drives the 3D scene smoothly without React re-render jank, non-3D routes do not load Three.js, and reduced-motion/no-WebGL falls back cleanly to static imagery.
7. **Phase 7 — Mobile Audit & Polish**: Breakpoint audit (`360`, `390`, `768`, `1280px`), Lighthouse mobile audit (`>= 85`), accessibility (keyboard nav, contrast, ARIA labels), SEO meta tags, 404 page, and production build check.
   - *Done when*: `npm run build` succeeds cleanly with bundle splitting verified and Lighthouse mobile meets target scores.

## 13. Post-Launch Hardening Phases (H1–H7)

Do NOT start H1 until Phases 1–7 are complete and verified end-to-end in Razorpay test mode. Hardening closes reliability, audit, and operational gaps without adding new storefront features. Complete H1–H7 sequentially and verify each gate before moving on.

### H1 — Payment & Refund Reliability
- Add `PaymentEvent` collection: `providerEventId` (unique), `type`, `orderId`, `razorpayPaymentId`, `receivedAt`, `processedAt`, `status` (`received` | `processed` | `ignored` | `failed`), `error` (safe text; never store secrets or card data).
- Deduplicate webhook events by `providerEventId` (duplicates return `200` and are ignored). Ensure out-of-order events never repeat stock decrements, coupon increments, status changes, or refunds.
- Add `Idempotency-Key` header support to `POST /api/orders` and `POST /api/payment/create-order` so repeated client submissions return the original result.
- Add a reconciliation job (scheduled every 10 minutes + manual admin trigger) that queries Razorpay for `pending` orders older than 15 minutes and `processing` refunds older than 30 minutes, updates local state via `finalizeOrder` or refund handlers, and logs every change.
- *Gate*: Tests pass for duplicate webhooks, out-of-order webhooks, duplicate checkout clicks, two buyers racing for the last unit, a failed refund, and a repeated refund request.

### H2 — Inventory Audit
- Add `InventoryAdjustment` collection: `actor` (user ID or `'system'`), `reason` (`order_paid`, `admin_edit`, `refund_restock`, `correction`), `productId`, `variantId`, `before`, `after`, `at`.
- Record an adjustment on every stock change; allow admins to choose whether to restock each item when approving a return.
- *Gate*: After a sequence of orders, admin edits, and returns, the sum of adjustments matches current variant stock exactly.

### H3 — Security Hardening
- Verify strict Zod stripping on all routes so user payloads can never set privileged fields (`role`, `paymentStatus`, `price`, `discount`, `totalStock`, `refund`, `status`).
- Enforce login protection: rate limit by IP and by email with a short lockout after repeated failures; ensure short-lived access tokens with rotating refresh tokens OR 7-day sessions revoked via `tokenVersion` on logout/password change.
- Add a Content Security Policy via Helmet tuned for Razorpay checkout scripts and Cloudinary assets.
- Add `npm audit` to CI and fail on high-severity vulnerabilities.
- *Gate*: Automated tests attempting `admin` self-registration, editing another user's order, sending forged prices, and reusing a revoked session all fail.

### H4 — Admin Audit Trail
- Add append-only `AdminAuditLog` collection: `actor`, `action`, `targetType`, `targetId`, `requestId`, `at`, `before`, `after` (safe fields only; never store secrets, tokens, cookies, or passwords).
- Log product/category changes, inventory edits, coupon changes, order status updates, return decisions, refunds, shipment updates, and role changes.
- Expose a read-only `/admin/audit-logs` UI with actor/action/date filters; no API may edit or delete audit records.
- *Gate*: Every sensitive admin action listed above writes exactly one immutable audit record.

### H5 — Shipping, Notifications & Invoices
- **Shipping (manual first)**: Add `shipment` object to `Order` (`carrier`, `trackingId`, `trackingUrl`, `estimatedDelivery`, `shippedAt`, `deliveredAt`, `history[]`). Admin updates it from `/admin/orders/:id`; customers see tracking on `/orders/:id`. Keep shipping calculation server-side (flat rate, free-shipping threshold, PIN-code serviceability) and isolate carrier logic behind a single `shippingAdapter` file.
- **Notifications (MongoDB outbox, no Redis)**: Add `NotificationOutbox` collection (`type`, `to`, `payload`, `status: 'pending' | 'sent' | 'failed'`, `attempts`, `nextAttemptAt`). A lightweight polling worker sends idempotent emails via `resend` for order confirmation, payment failed, shipped, delivered, return decision, and refund updates. Webhooks only write to the outbox and never wait on email delivery.
- **Invoices**: Generate from immutable order/address snapshots (never mutable product/user records). Keep tax rates and GST invoice wording configurable, and have GST fields/wording reviewed by a qualified tax professional before production.
- *Gate*: When the email provider is unavailable, orders and payments still complete and queued emails deliver once the provider recovers.

### H6 — Automated Testing
- Tools: `vitest`, `supertest`, `mongodb-memory-server` (replica set mode for transactions), `@playwright/test`.
- **Unit**: pricing, coupons, shipping rules, stock arithmetic, order/refund state transitions.
- **Integration**: auth/roles, CSRF, Zod validation, magic-byte upload rejection, webhook signature + idempotency, `finalizeOrder` rollback, async refund states.
- **E2E (Playwright, Razorpay mocked)**: guest browsing, cart merge on login, checkout success/failure, order history, return request, admin order management.
- Never use live payment credentials in tests.
- *Gate*: `npm test` passes in CI on every push with payment and stock-concurrency tests included.

### H7 — Monitoring & Operations
- Add structured JSON logging (`pino`) with a request/correlation ID on every line and strict secret redaction.
- Add Sentry error monitoring on client and server, plus uptime monitoring on `GET /api/health`.
- Configure alerts for webhook signature failures, `finalizeOrder` errors, refund failures, reconciliation changes, outbox backlog, and DB connection loss.
- Enable MongoDB Atlas automated backups with retention, perform one real restore into a scratch cluster, and document the restore steps.
- Maintain separate dev, test, staging (Razorpay test keys), and production configs. Write a concise ops runbook covering missed webhook replay, manual reconciliation, manual refund, and deploy rollback.
- *Gate*: Staging smoke test passes, backup restore drill is documented, and a deliberately triggered payment failure surfaces as an alert.

## 14. Working Rules for Coding Agents

- Ask before adding any dependency not listed in Section 2.
- Keep components small and single-purpose; place all API calls in `client/src/services/`.
- Never hardcode secrets, mock payment verification in production code, or skip server-side price/stock checks.
- After each phase, report: (1) files added/modified, (2) exact commands to run and test, (3) acceptance-test results, and (4) remaining gaps/TODOs.
- If a requirement is ambiguous or conflicts with another, ask before guessing.
