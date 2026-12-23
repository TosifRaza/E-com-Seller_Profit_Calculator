# E-com Seller Profit Calculator

SellerProfit is a marketplace pricing, inventory, buying-plan and cash-flow dashboard for Indian sellers.

## Project layout

- `Frontend/src/components` contains the React UI.
- `Frontend/src/models` contains form defaults and product models.
- `Frontend/src/engines` contains client-side pricing, market, inventory and cash-book calculations.
- `Frontend/src/styles` contains the dashboard styles.
- `Frontend/offline` contains generated standalone dashboards.
- `Backend/cloud/src/routes` contains the Cloudflare Worker API routes.
- `Backend/cloud/src/middleware` contains shared response and request handling.
- `Backend/cloud/src/models` contains saved-record validation.
- `Backend/cloud/src/server` contains the build and local preview entry points.
- `Backend/cloud/src/db` contains the temporary SQLite preview adapter; migrations live in `Backend/cloud/db/migrations`.
- `Backend/cloud/tests` contains the cloud edition checks.
- `Backend/legacy-postgres/src` groups the earlier Node.js and PostgreSQL API into `models`, `services`, `routes`, `server` and `db`.
- `Shared/domain` contains calculation and validation code used by the UI and cloud API.

## Run the cloud preview

Use Node.js 24 from the project root:

```powershell
npm run install:cloud
npm run build
npm run dev
```

The preview runs at `http://localhost:3000` and uses temporary in-memory SQLite data. Run `npm test` from the project root for the automated checks.

Open `Frontend/offline/SellerProfit_Dashboard.html` to use the standalone dashboard.
