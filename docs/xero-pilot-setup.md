# Xero private read-only demo pilot

This is a gated implementation, not a live or approved public Xero integration. Use the official fictional Demo Company (Global) only. The separate Xero accounting trial is not required once the demo is accessible and must be cancelled on time. Do not add a card, upgrade, buy an app subscription or use a real client organization.

## Administrator setup
1. In Xero Developer > My Apps, create a **Web app** (standard authorization code), using the free developer plan. App name: Kunwar Analytics - Demo Pilot. Application URL: https://kunwaranalytics.in/business-solutions/data-workbench. Redirect URI: https://kunwaranalytics.in/api/business-solutions/xero (or the actual isolated HTTPS test origin, same path; no trailing slash). Do not use the public callback until the code is intentionally released. New apps have granular scopes: request only accounting.invoices.read (includes invoices and bills). No profile/email, offline_access, contacts, write, payroll or payment scopes are needed. No marketplace distribution.
2. Server-only settings: XERO_CONNECTOR_CLIENT_ID, XERO_CONNECTOR_CLIENT_SECRET, XERO_CONNECTOR_PILOT_USER_ID (exact invited internal user ID), XERO_CONNECTOR_PILOT_TENANT_NAME=Demo Company (Global), optionally XERO_CONNECTOR_PILOT_TENANT_ID (verified exact canonical organization UUID), existing BUSINESS_CONNECTOR_SECRET (32+ chars), BUSINESS_CONNECTOR_ORIGIN (exact HTTPS origin). Do not disclose secret values. Set the exact tenant UUID once known; before then the OAuth connection is limited to the sole organization of that exact demo name from the latest Xero-authenticated consent event; no browser-supplied tenant ID.
3. Select only Demo Company (Global) in the Xero consent screen. The callback validates the signed-in invited user, encrypted nonce, exact origin, scope and app ID, retrieves the most recent authorized event connection and binds it to an encrypted HttpOnly session cookie for under 30 minutes. No refresh token, no saved credentials, no background import. Reconnect when expired. No real client connection is enabled.
4. Explicitly authorize fictional data import in the Data Workbench. Import receivables and payables separately. Only authorized open balances, exact dates, native currency and pseudonymous document/counterparty IDs are returned; no names/contact details. Bounded snapshot: maximum 500 documents with complete pagination checked at each page; fail closed on missing metadata, mixed status/type, duplicates, date or amount issues, inconsistent paging, expired authorization or rate limit. Empty results add no dataset. Analyze in existing local workspace; Demo datasets cannot be saved to a company workspace. Xero summary invoice responses still may contain provider-side contact names; server drops them before returning any CSV. No provider request for contact details.
5. Disconnect promptly after testing: local grant removed and DELETE /connections/{connectionId} requested only for the exact invited connection (this removes API access, not accounting records). If token expired or revoke failed, remove app from Xero Connected Apps in Xero. Session history shows success/error without credentials or raw data. Preserve Demo Company and developer account when cancelling the separate trial.

## Verification status
Local provider fixtures are fictional and not proof of real API availability. Real Xero consent and demo read verification require the correctly configured app and HTTPS test origin. Do not claim full competitor parity, production capability, or actual client data until verified. No deployments from this branch.

## Official references
- https://developer.xero.com/documentation/guides/oauth2/scopes
- https://developer.xero.com/documentation/guides/oauth2/auth-flow
- https://developer.xero.com/documentation/guides/oauth2/token-types
- https://developer.xero.com/documentation/best-practices/managing-connections/connections
- https://developer.xero.com/documentation/api/accounting/invoices
- https://developer.xero.com/documentation/api/accounting/requests-and-responses/
- https://developer.xero.com/documentation/development-accounts/
