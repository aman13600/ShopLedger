# ShopLedger

## What the app does

- **I am sure:** ShopLedger is a browser based point of sale for a small retail and wholesale shop.
- **I am sure:** It keeps products, stock, orders, GST totals, invoices, and customer Khata balances in a JSON file.
- **I am sure:** The browser screens are served from `public/`, while API and invoice routes run through Express.
- **I am sure:** GST is selected by HSN and coupons are applied to order totals.
- **I suspect:** The checked in data is sample or demonstration data; confirm before treating it as disposable.

## Screenshots and architecture

**I am sure:** The static project overview is in `docs/index.html` and is intended for [ShopLedger on GitHub Pages](https://aman13600.github.io/ShopLedger/) after Pages is enabled to publish `main` from `/docs`; this site will not execute the Node/Express API.

![GST audit screenshot supplied with the reported issue](docs/screenshots/01-gst-audit-reported-before-fix.png)

**I am sure:** This supplied screenshot shows the GST mismatch report before the invoice fix; it is retained as a reproduction artifact, not as evidence of the corrected screen. Only this supplied screenshot is included as an image asset; the Order History and stock fixes are evidenced by regression tests below.

![ShopLedger architecture diagram](docs/architecture.svg)

## Project map

- **I am sure:** `server.js` creates the Express app, serves `public/`, mounts the routers, and exposes `/orders/:id/invoice`.
- **I am sure:** `config.js` defines the port, shop and tax settings, inventory defaults, coupons, and an admin export key.
- **I am sure:** `routes/` contains the products, orders, customers, and reports HTTP routers.
- **I am sure:** `lib/` contains coupon, date, inventory, invoice, ledger, order, pricing, report, storage, and tax logic.
- **I am sure:** `public/` contains `index.html`, `js/app.js`, and `css/style.css` for the browser UI.
- **I am sure:** `data/db.json` is the persisted store, with product, customer, order, settlement, and audit data.
- **I am sure:** `docs/architecture.svg` diagrams the app and the main order flow.
- **I am sure:** `test/` contains built-in `node:test` tests for the three resolved issue groups.

## Placing an order: request to storage

1. **I am sure:** The browser submits item IDs and quantities to `POST /api/orders`, handled in `routes/orders.js`.
2. **I am sure:** That route resolves products with `inventory.find`, parses each quantity with `parseInt`, and constructs line items with exactly `id`, `sku`, `name`, `hsn`, `price`, and `qty`.
3. **I am sure:** `inventory.check` in `lib/inventory.js` finds each product by `id` and checks the total requested quantity per product against sellable stock (`stock - reserved`). It permits an exact match and rejects a request above the remaining sellable quantity.
4. **I am sure:** `pricing.subtotal`, `coupons.normalizeCode`, `coupons.validate`, and `pricing.computeTotals` calculate the subtotal, coupon discount, per-line HSN GST, and final totals.
5. **I am sure:** For `paymentMode === 'khata'`, `ledger.findCustomer` and `ledger.chargeOrderToKhata` verify and update the customer's credit balance before stock is reserved.
6. **I am sure:** `inventory.reserve` subtracts each line's `qty` from the product's physical `stock`; it leaves `reserved` unchanged.
7. **I am sure:** `orders.add` assigns an ID and stores the order fields and line items in `db.orders`; the route appends an audit entry and calls `store.write` in `lib/store.js` to serialize the full database to `data/db.json`.

### Real inventory and line item fields

- **I am sure:** Product records use `id`, `sku`, `name`, `hsn`, `price`, `stock`, and `reserved`; sellable stock is `max(0, stock - reserved)`.
- **I am sure:** Order line items use `id` for their product reference and `qty` for quantity; they do not use `productId` or `quantity`.
- **I am sure:** `inventory.reserve` decrements `stock` and does not change `reserved`; `inventory.release` adds the cancelled line quantities back to `stock` and also leaves `reserved` unchanged.
- **I am sure:** `orders.cancel` in `lib/orders.js` returns an error if the order is missing or already cancelled. Otherwise it marks it cancelled, records the cancellation date and reason, calls `inventory.release`, and reverses a Khata debit when applicable.
- **I suspect:** Stock reservation and order persistence are not atomic across concurrent requests because the store reads and rewrites one JSON file synchronously without a transaction or lock.

## Resolved issues and regression tests

### 1. GST invoice reconciliation

- **I am sure:** `lib/invoice.js` now delegates invoice calculations to `pricing.computeTotals`, so invoice GST uses the same HSN slabs and coupon discount allocation as the order ledger.
- **I am sure:** `test/invoice.test.js` checks a mixed 5%/12% HSN order with a coupon, verifies the GST split and ledger total, and checks that no reconciliation warning is rendered for matching totals.
- **I suspect:** Broader integration coverage with real stored orders would provide additional protection beyond the synthetic invoice fixture.

### 2. Order History dates and Khata settlements

- **I am sure:** `orders.list` in `lib/orders.js` sorts newest first using `dates.toSortableDateKey` and applies inclusive `from` / `to` date filters.
- **I am sure:** `test/orders-ledger.test.js` checks that #1008 (15/03/2022) precedes #1004 and #1001, and checks an inclusive date range spanning month boundaries.
- **I am sure:** `ledger.recordSettlement` converts the incoming amount to a number before adding it to `totalSettled`; the Meera fixture checks ₹1,200 + ₹500 = ₹1,700 settled and ₹732.01 due.
- **I am sure:** The same test checks that the recorded settlement entry stores a numeric ₹500 amount.

### 3. Sellable stock and cancellation release

- **I am sure:** `test/inventory.test.js` checks exact remaining stock, over-stock rejection, duplicate product lines, the DRY-001 last unit, SPC-001 stock 4 / reserved 3, and cancellation of pending order #1007.
- **I am sure:** The #1007 test checks product stock before reserve, after reserve, after cancellation, and after a repeated cancellation attempt; the restored quantities are not added twice.
- **I am sure:** These tests use in-memory objects and do not call `lib/store.js` or write `data/db.json`.

## Setup and tests

- **I am sure:** The package manifest declares Node.js entry point `server.js`, `npm start`, Express `^4.17.1`, and body-parser `^1.19.0`.
- **I am sure:** Install the declared dependencies with `npm install`, then start the app with `npm start`.
- **I am sure:** The default port is 3000; in PowerShell use `$env:PORT=3001; npm start` to select another port.
- **I am sure:** Run the regression suite with `node --test`; `npm test` is still a placeholder that exits with an error.
- **I am sure:** The latest `node --test` run passed all 16 tests with no failures.
- **I suspect:** The dependency versions are old for a new deployment; review compatibility and security updates before exposing the app to a network.

## Risks and maintenance notes

- **I am sure:** `lib/store.js` reads and writes the entire JSON database synchronously; there is no database engine, migration layer, or transactional write path.
- **I am sure:** `config.js` contains an admin key used by `/api/admin/export` in `routes/reports.js`, and the export accepts that key in a query parameter.
- **I suspect:** Treat that key as exposed if it has ever been used outside a local demo; move it to environment configuration and rotate it before deployment.
- **I am sure:** The public repository includes `data/db.json`, which contains customer contact and tax identity data; do not use this sample file as a production database backup.
- **I am sure:** `routes/orders.js` uses `parseInt` and changes a missing, zero, or invalid quantity to 1, so malformed input is coerced instead of being rejected consistently.
- **I am sure:** Money rounding helpers appear in multiple modules, including `lib/coupons.js`, `lib/pricing.js`, `lib/tax.js`, `lib/invoice.js`, and `lib/ledger.js`.
- **I am sure:** The POS preview path in `routes/reports.js` resolves products with its own loop, while order creation uses `inventory.find`.
- **I suspect:** Consolidating validation and money rounding would reduce the chance that preview, checkout, invoice, and ledger totals drift again.

## Questions for the team

1. **I suspect:** Is `data/db.json` intended to be public, fictional seed data, or real customer data that should be removed from Git history?
2. **I suspect:** What backup, recovery, and concurrency guarantees are expected while the JSON file is the production store?
3. **I suspect:** Should zero or malformed order quantities be rejected at the API boundary instead of defaulting to one?
