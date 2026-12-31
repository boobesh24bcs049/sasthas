# Sasthas

Run commands from the repository root. Node 24 and npm 11 were used for the local launch checks.

## Demo store

Set `DEMO_MODE=true` in `server/.env` and restart the server. The sample environment enables this mode. If the setting is absent or false, the server uses the regular provider flow. Use a dedicated MongoDB replica set or Atlas demo database. Demo orders change stock and coupon usage in that database.

1. Add an item to the bag. Sign in or register if prompted. The bag shows the server-calculated total, including any shipping and discounts.
2. Select **Complete demo checkout**. The server saves a confirmed order, deducts the stock, records any coupon use and clears the bag in one transaction. The **Payment successful** screen identifies this as a demo. No delivery address, payment credentials or real charge are involved.
3. Open **My orders** to see the saved order. Demo orders have a `DEMO-` prefix and `paymentStatus: demo`. In **Admin → Orders**, use a test courier and tracking ID to simulate shipping and delivery. Demo orders contribute no paid revenue and are ineligible for gateway refunds, returns, and verified-buyer reviews.

New JPEG, PNG and WebP photos up to 5 MB uploaded from Products or Collections are stored as binary data in MongoDB's `catalogimages` collection. Repeated uploads of the same bytes share a single file. The browser loads each file through `/api/images/<sha256>`. Optional GLB models up to 10 MB are stored in `catalogmodels` and served through `/api/models/<sha256>`. Historical file URLs stay available after catalog edits and mode changes.

Run `npm run check` and `npm run test:browser` for [demo API checks](server/test/demo.test.js) and [the mobile checkout flow](server/test/demo.browser.js) alongside the regular provider tests. The demo uses [the bag](client/src/pages/store/Cart.jsx), [transactional order completion](server/src/services/finalizeOrder.js), [order confirmation](client/src/pages/store/Orders.jsx) and [MongoDB photo storage](server/src/controllers/uploadController.js).

## Local development

1. Run `npm ci`. For a new checkout, copy `server/.env.example` to `server/.env` without overwriting an existing file. Set `MONGO_URI` to a development replica set and set a private random `JWT_SECRET` of at least 32 characters.
2. Run `npm run dev:server` and `npm run dev:client` in separate terminals. Open http://localhost:5173. Vite proxies `/api` to port 5000.
3. Run `npm test` for the isolated API and Vite checks or `npm run check` to also build and exercise the production client. These tests start short-lived local MongoDB replica sets and generate their own accounts. The first run may download MongoDB. They do not use the configured store database.

## Single-origin deployment

Run `npm ci` and `npm run check` in the build environment with development dependencies installed. Include `client/dist`, the server workspace, and the runtime dependencies in the release. Start it with `npm start` from the root. This serves React routes and `/api` on `PORT` (5000 by default). Keep the server behind one trusted HTTPS reverse proxy. Verify `GET /api/health` reports a connected database and a signed-out visit to `/admin` opens the shared `/login` page.

- Configure `NODE_ENV=production`, the exact HTTPS storefront origin in `CLIENT_URL`, a deployment-specific `JWT_SECRET`, and the MongoDB replica set URI at runtime. Leave `COOKIE_DOMAIN` empty for host-only cookies.
- Route production traffic through the trusted proxy and have it replace incoming forwarding headers. The API checks browser request origins on writes alongside the CSRF token. Keep `CLIENT_URL` aligned with the address shoppers use. [Express proxy guide](https://expressjs.com/en/guide/behind-proxies/)
- Build with `VITE_API_URL=/api` (the default). If changing `CSRF_COOKIE_NAME`, match it in the build with `VITE_CSRF_COOKIE_NAME`. Only public configuration belongs in `VITE_*`.
- [Vercel](client/vercel.json) and [Express](server/src/serveClient.js) set the storefront security headers. Their standard policies allow the Razorpay checkout script, Cloudinary media and local 3D decoding. Express removes the gateway permissions in demo mode. Vercel serves a static policy independent of Render's `DEMO_MODE`. Keep the policies aligned with `npm run check` and verify checkout on staging before enabling real payments.
- Sign-in allows five failed attempts per normalized phone number in a five-minute window. Password and phone changes share a separate five-attempt window per signed-in account. The existing IP limits also apply to sign-in, registration and password changes. Counters live in each server process and reset on restart. Use a shared counter store if scaling to multiple processes.
- The [dependency audit workflow](.github/workflows/dependency-audit.yml) runs `npm audit --audit-level=high` on pull requests and pushes to `main`. Run the same command from the repository root to check the lockfile locally.
- For separate hosting, `npm start --workspace server` runs the API alone. The serverless Express export remains in `server/src/app.js`. Route `/api/*` to it and direct other browser routes to the built index page.
- The production demo service on Render requests its public `/api/health` endpoint every 10 minutes using Render's default service URL. The timer runs while the service is up. A stopped service needs an inbound request to start again. [Render idle behavior and free instance hours](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts)
- The local checks do not establish staging browser cookie behavior, live provider connectivity, payment settlement, or mobile performance. Complete the launch gates in [AGENTS.md](AGENTS.md) before accepting customer payments.

## Customer signup by text message

New customers verify an Indian mobile number before creating an account. The server generates a six-digit code and stores its protected digest in MongoDB. Codes expire after five minutes, allow five verification attempts, and can be resent after one minute. Requesting a new code invalidates the previous one.

- For local development, set `SIGNUP_OTP_PREVIEW=true` in `server/.env`. The signup screen shows the test code and sends no text message.
- On Render, set `NODE_ENV=production` and `SIGNUP_OTP_PREVIEW=false`. Set `MSG91_AUTH_KEY` and `MSG91_SIGNUP_TEMPLATE_ID` in the backend environment. Use an [MSG91 SMS template](https://msg91.com/en/help/template/how-to-create-flow-id-to-send-sms-via-api) with an `OTP` variable. After deploying, confirm delivery and finish signup with a phone you own. Signup will return a temporary error until SMS credentials are configured.

Existing customers and admins continue to sign in with their phone number and password.

Customers can change their sign-in number under **My account → Edit → Change phone number**. They verify the current password, then a code sent to the new number using the same MSG91 template. The updating device stays signed in and older sessions are revoked. Local OTP preview also covers number changes.

## Catalog setup

Set `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` for the initial administrator. Run `npm run seed --workspace server -- --admin-only` to create the administrator without sample data. To attach the phone number to an existing administrator, set `SEED_ADMIN_EMAIL` to that account's stored email as well. The script preserves existing passwords and refuses to promote customers. Both roles sign in with a phone number and password.

For a development database, `npm run seed --workspace server` adds three collections, 13 sample products with collection preview photos, and the WELCOME10 coupon. Use `npm run seed --workspace server -- --with-drafts` to include the additional draft range. Replace preview photos with the actual products before publishing. Repeating the seed preserves records with existing slugs and coupon codes.

Configure the three Cloudinary variables on the server. Upload a WebP and a binary glTF model in a dedicated test environment and verify their delivery URLs. The local catalog checks use a loopback endpoint behind the real SDK. They never send media to the provider.

Automatic image cleanup defaults to off. Only set `CLOUDINARY_CLEANUP_ENABLED=true` on a long-running server with a dedicated Cloudinary account for this database. It checks tagged product uploads older than a day against products, categories and historical order images every six hours.

## Browser checks

Run `npm run test:browser` with Google Chrome installed. To use Microsoft Edge in PowerShell, set `$env:BROWSER_CHANNEL='msedge'` first. Keep `VITE_API_URL=/api` for local tests. The harness starts an isolated database and serves the compiled client and API together. It blocks external browser requests. The regular journeys disable WebGL, and `studio.browser.js` uses software WebGL to exercise rendering and the bundled Draco decoder.

- The admin test creates a two-size product with a photo and model, edits it, checks stock, creates and disables a coupon, and checks the mobile navigation.
- The customer test covers search, size selection, guest bag persistence and login merge, a capped coupon, wishlist transfer, address and profile changes, a verified review using a delivered-order fixture, and password changes.
- The checkout test dismisses a local payment window, retries, then checks the confirmation and payment status on the order detail page.
- The tests use temporary accounts. No test requires the real seed password or a customer database.

## 3D storefront

The homepage hero has an empty decorative arch. The collection cards animate on scroll when reduced motion is off.

In Admin, open **Products**, edit a product and attach a GLB under **3D model**. Save the product. Its customer page then offers **View in 3D**, with drag, pinch, scroll and arrow-key controls. Draco decoding assets are included in the build. The viewer loads when opened.

Reduced motion, low device resources, unavailable WebGL and lost rendering contexts use the product photo fallback. Route changes release scroll listeners and graphics resources. Run `node server/test/build-browser.js` followed by `node --test server/test/studio.browser.js` for the focused upload, rendering, fallback and lazy-loading checks. Mobile hardware performance and the staging deployment still need verification.

## Launch verification

Run `npm run check` and `npm run test:browser` from the root to reproduce the local results. The first command builds the client and runs the API and hosting checks. The second builds a separate browser test bundle. The test files below are under [server/test](server/test).

| Phase | Main changes | Local result | Remaining checks |
| --- | --- | --- | --- |
| 1. Foundation | [App setup](server/src/configureApp.js), [hosting](server/src/serveClient.js), [middleware](server/src/middleware), [client requests](client/src/services/api.js) | `foundation.test.js` and `check-build.js` passed for session revocation, role checks, CSRF, proxying and deep links | Confirm cookies and requests on the staging HTTPS origin |
| 2. Catalog | [Seeding](server/src/seeds/seed.js), [products](server/src/controllers/productController.js), [uploads](server/src/controllers/uploadController.js), [file validation](server/src/utils/fileSignature.js) | `catalog.test.js` passed for repeatable seeding, search, variant stock, CRUD and local SDK uploads | Verify delivery from the test Cloudinary account |
| 3. Admin | [Admin navigation](client/src/layouts/AdminLayout.jsx), [admin pages](client/src/pages/admin), [coupon and model controls](client/src/components/admin) | `admin.browser.js` passed for the 360px product and coupon flows without horizontal overflow | Repeat media steps with Cloudinary |
| 4. Storefront | [Routing](client/src/App.jsx), [store navigation](client/src/layouts/StoreLayout.jsx), [customer pages](client/src/pages/store), [styles](client/src/styles.css) | `store.browser.js` passed at 360px and 1280px with WebGL disabled. Grid checks also passed at 390px, 768px and 1024px | Full accessibility and performance audit belongs to Phase 7 |
| 5. Orders and payment | [Checkout](client/src/pages/store/Checkout.jsx), [payment UI](client/src/pages/store/Payment.jsx), [pricing](server/src/services/orderPricing.js), [payments](server/src/controllers/paymentController.js), [finalization](server/src/services/finalizeOrder.js), [orders](server/src/controllers/orderController.js) | `checkout.test.js` and `checkout.browser.js` passed locally, including the last-unit race, return window and asynchronous refunds | Phase 5 remains open until Razorpay test-mode verification below succeeds |

## Payment and release checks

In **Admin → Shipping**, save the flat fee and the free-shipping threshold in rupees. Checkout applies the threshold to the subtotal after discounts. New quotes and orders use the saved settings. Until the first save, `SHIPPING_FLAT_RATE` and `FREE_SHIPPING_THRESHOLD` supply the defaults.

Paid orders wait at **Placed** until an admin confirms them. In **Admin → Orders**, move each order through **Confirmed**, **Packed**, **Shipped**, **Out for delivery**, and **Delivered**. Shipping requires a courier and tracking ID. If an attempt fails, mark it **Delivery failed** and either retry or cancel once the parcel is back at the store. Cancelling a returned parcel restores stock. Customers can follow updates under **My orders**.

Before using real providers, set `DEMO_MODE=false` on the server, restart it, and use a separate staging database. Run `npm run check:providers` with the staging environment. In demo mode this command reports that provider checks are skipped. In regular mode it lists missing settings and checks for the Razorpay test key prefix without printing values or contacting either provider. Keep all secrets in server configuration. The checkout reads the public ID from the server. If `VITE_RAZORPAY_KEY_ID` is set at build time, it must match. Regular checkout stays unavailable if the server lacks the ID, API secret or webhook secret.

1. Configure a separate Cloudinary test account and Razorpay test-mode settings from [server/.env.example](server/.env.example). Verify a real admin upload and load both the image and model from the returned URLs.
2. Use the [Razorpay integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) to test payment capture. Configure the HTTPS webhook at `/api/payment/webhook` for `payment.captured`, `payment.failed`, `refund.created`, `refund.processed` and `refund.failed`. Match the webhook secret to the test endpoint and preserve the [raw request body](https://razorpay.com/docs/webhooks/validate-test/).
3. Test a normal capture and a second one with the tab closed before confirmation. Check stock and coupon usage once per successful order. Race two purchases for a single remaining item and verify the cancelled order receives a full refund. Verify a delivered return inside and outside the configured window and confirm the completed refund with the provider.
4. Verify login, cookies, CSRF, customer and admin routes on the actual staging origin. Keep checkout in test mode until the remaining launch and operational checks in AGENTS.md are complete.

The checkout tests use synthetic order and payment identifiers and local gateway responses. The server verifies real HMAC digests over the test payloads. No real payment, provider refund, public webhook delivery or restore drill is implied by these results.
