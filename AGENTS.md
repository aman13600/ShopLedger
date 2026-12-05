# Repository Guidelines

## Project Structure & Module Organization

`server.js` creates the Express app and serves `public/` (`index.html`, `js/`, and `css/`). API endpoints live in `routes/` (`orders.js`, `products.js`, `customers.js`, `reports.js`); business logic belongs in `lib/` (inventory, pricing, tax, ledger, invoices, reports, dates, coupons, orders, and JSON storage). `config.js` holds shop, tax, coupon, and port settings. `data/db.json` is the local data store and seed data. `docs/` contains project documentation and diagrams. There is no separate test directory in this checkout.

## Build, Test, and Development Commands

- `npm install` installs dependencies; use `npm ci` for a clean install from the lockfile.
- `npm start` runs `node server.js` at `http://localhost:3000` (or `PORT` if set).
- `npm test` is currently a placeholder that exits with “no test specified”; do not treat it as a passing test suite.

## Coding Style & Naming Conventions

Match the existing CommonJS JavaScript style: two-space indentation, single quotes, semicolons, and `var` declarations. Use lower camel case for functions and variables, and descriptive lower-case filenames such as `inventory.js`. Keep HTTP parsing and response handling in routers; put reusable business rules in `lib/`. No formatter or linter is configured.

## Testing Guidelines

No test framework or coverage target is configured. For behavior changes, add focused tests when establishing a test framework or document manual verification steps in the pull request. Cover order creation/cancellation, stock boundaries, Khata balance changes, and GST calculations when changing those areas. Avoid using the live `data/db.json` for destructive checks.

## Commits & Pull Requests

This checkout has no Git metadata, so existing commit-message conventions could not be determined. Use concise imperative commit subjects (for example, `Fix stock release on cancellation`). Pull requests should explain the user-visible change, list verification performed, link related issues, and include screenshots for UI changes.

## Security & Data Handling

Do not commit secrets or credentials. Treat `data/db.json` as application data: preserve its schema and avoid overwriting real records during local verification. Keep configuration changes explicit and review access checks on admin endpoints.
