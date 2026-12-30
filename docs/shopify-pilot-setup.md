# Shopify read-only test-store pilot
This code is a private pilot, **not** a verified or approved public Shopify app. No live test, merchant installation, production deployment, protected-data approval, or commercial sales are implied. The native Shopify CSV path remains unchanged.

## Test configuration (no paid subscriptions)
- Create a standalone, non-embedded app for the Kunwar organization in the Shopify Dev Dashboard with the existing **private dev store only**. Do not publish or distribute publicly. For the authorization-code flow, configure legacy installation (not managed embedded-app install), if required.
- App URL: `https://kunwaranalytics.in/business-solutions/data-workbench`; allowed callback URI: `https://kunwaranalytics.in/api/business-solutions/shopify`. Use the exact HTTPS isolated-preview origin instead when testing without production.
- Requested scopes: `read_orders,read_products`. No write permissions, extra scopes, history approval (`read_all_orders`), customer contacts, payments, or automatic data reads. Order access may itself require Shopify's protected-customer-data permission; obtain required approval for the test context before attempting real data.
- Set server-only environment variables `SHOPIFY_CONNECTOR_CLIENT_ID`, `SHOPIFY_CONNECTOR_CLIENT_SECRET`, `SHOPIFY_CONNECTOR_PILOT_SHOP` (canonical lower-case *.myshopify.com dev store), `SHOPIFY_CONNECTOR_PILOT_USER_ID` (exact invited authenticated internal ID), shared existing `BUSINESS_CONNECTOR_SECRET` (32+ chars), and canonical `BUSINESS_CONNECTOR_ORIGIN`. Never share secret values in logs, files, chat, or Git.
- Pilot remains unavailable unless all variables are present. Keep the pilot account/store pair narrowly controlled. Do not reuse the pilot to connect a client or turn on public access. Client onboarding needs appropriate app distribution, verified permissions/approval, tenant review, and a separate release.
- After voluntary consent under the invited account, authorize the test store in the Data Workbench. The OAuth callback requires HMAC, a fresh timestamp, matching exact store and encrypted user-bound nonce. Only online staff-scoped grants are accepted and retained in an encrypted HttpOnly cookie for at most 30 minutes; disconnect clears the local grant.
- Explicitly verify connection, then import orders/products. Snapshots use fixed GraphQL queries against API version 2026-10, bounded completeness checks, native store currency, no PII fields, and no mutations. No empty dataset is added. Orders are recent (30-day UTC window) and limited to 50 orders and 30 lines per order; products to 250. Larger sources or incomplete/restricted results fail closed and instruct use of exports. Reports are order totals, not real sales, recognized revenue, settlement or profit. Test store records are fictional.
- Review field mappings and calculate; pilot snapshots must remain fictional and temporary; clear the workspace before importing real sources or another connector pilot. Disconnect and remove app from test store to revoke provider authorization when done.

## Official references
- https://shopify.dev/docs/apps/build/dev-dashboard/create-apps-using-dev-dashboard
- https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps
- https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens
- https://shopify.dev/docs/api/admin-graphql/latest/objects/Order
- https://shopify.dev/docs/api/admin-graphql/latest/objects/Product
