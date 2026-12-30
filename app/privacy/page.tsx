import { Shield, Lock, Eye, FileText } from 'lucide-react';
import Link from 'next/link';
import { ContentPage } from '@/components/content/ContentLayout';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'Privacy Information | Kunwar Analytics' },
  description: 'What information Kunwar Analytics uses for accounts, public profiles, community features, learning progress, contact requests, payments, private business datasets, read-only Google Sheets imports, and optional AI inference.',
  alternates: { canonical: '/privacy' },
};

const updated = 'December 29, 2026';

export default function PrivacyPage() {
  return (
<main className="min-h-screen bg-gradient-to-b from-background to-surface-muted/50">
      <ContentPage width="reading" className="py-16 md:py-20">
        <div>
          <header className="mb-8 flex items-center gap-4">
            <Shield className="h-12 w-12 text-brand-teal" />
            <div>
              <span className="section-label">Privacy information</span>
              <h1 className="mt-2 text-4xl font-bold text-gray-900">Privacy Policy</h1>
              <p className="mt-2 text-gray-600">Last updated: {updated}</p>
            </div>
          </header>

          <aside className="mb-10 rounded-2xl border border-warning/30 bg-warning-muted p-6 text-sm leading-6 text-content-primary">
            This notice describes current product behavior. It does not claim GDPR, CCPA, DPDP Act,
            ISO 27001, or SOC 2 certification or compliance, and it is not a substitute for
            jurisdiction-specific legal review.
          </aside>

          <div className="mb-10 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <Lock className="mb-3 h-6 w-6 text-brand-teal" />
              <h2 className="font-bold text-gray-900">Account and security</h2>
              <p className="mt-2 text-sm text-gray-600">Account details support sign-in, access control, and service operation.</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <Eye className="mb-3 h-6 w-6 text-brand-teal" />
              <h2 className="font-bold text-gray-900">Public visibility</h2>
              <p className="mt-2 text-sm text-gray-600">Public profiles and visible comments are separated from private account fields.</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <FileText className="mb-3 h-6 w-6 text-brand-teal" />
              <h2 className="font-bold text-gray-900">Payment records</h2>
              <p className="mt-2 text-sm text-gray-600">Manual UPI review stores a transaction reference, not a payment screenshot or card data.</p>
            </div>
          </div>

          <article className="cms-content prose-content rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <h2>1. Information handled by the service</h2>
            <ul>
              <li><strong>Account and profile:</strong> sign-in identifiers and the profile information you choose to provide. Profile details are displayed publicly only when the profile is marked public.</li>
              <li><strong>Community and learning:</strong> comments, reactions, saved items, predictions, enrollments, lesson progress, and related activity needed to provide those features.</li>
              <li><strong>Contact requests:</strong> the name, email address, organization (if supplied), subject, budget range (if supplied), and message you submit. New contact submissions do not persist the IP address used for transient rate limiting.</li>
              <li><strong>Manual UPI payments:</strong> plan, amount, currency, normalized transaction reference, status, submission and approval dates, reviewer, audit events, and an optional rejection reason. The checkout does not request or store card data or payment screenshots.</li>
              <li><strong>Technical and usage data:</strong> page-view and operational events, session identifiers, locale preferences, and rate-limit counters may be processed to operate, secure, and understand use of the site.</li>
            </ul>

            <h2>2. Public content and private fields</h2>
            <p>Only comments with a visible moderation status are returned to public comment views. A private-profile commenter is shown as a private member in public views; staff moderation views may show the information needed to moderate. Public prediction and author pages use a limited public projection and do not publish account email addresses or private profile fields.</p>
            <p>Anything you intentionally publish as a public comment, prediction, or public profile field can be seen by visitors. Avoid posting sensitive personal or financial information.</p>

            <h2>3. Cookies and browser storage</h2>
            <p>The site uses authentication/session cookies and may store a locale preference. Some learning notes, placement-preparation progress, sidebar preferences, and other interface state are stored in your browser using local storage; session analytics may use session storage. Clearing browser storage can remove locally saved state. See <Link href="/cookies">Cookie information</Link>.</p>

            <h2>4. How information is used</h2>
            <p>Information is used to operate accounts and site features, display content according to visibility settings, review manual payments, moderate community content, save learning progress, limit abusive requests, respond to contact requests, and maintain service security and reliability.</p>

            <h2>5. Central AI Intelligence Platform and Third-Party Processing</h2>
            <p>Kunwar Analytics operates a centralized, server-side AI intelligence platform powering Ask Kunwar, Company Intelligence, Placement Day War Room, and Research synthesis. Inferences are dispatched through an administrative multi-provider gateway supporting Google Gemini and Groq with automatic failover and grounded retrieval.</p>
            <p>Questions, relevant grounded site passages, and contextual public page identifiers may be sent to the configured AI provider to synthesize answers. API credentials are encrypted with AES-256-GCM server-side and never exposed to client applications. When external AI providers are unavailable, the system safely degrades to deterministic local extractive knowledge.</p>
            <p>Visitors who voluntarily request institutional advisory or research consultations through Ask Kunwar may submit contact information (such as name, email, and organization). Such submissions are stored securely and used exclusively to respond to the requested engagement. Do not submit sensitive financial credentials, banking passwords, or private personal data in AI inquiries.</p>
            <p>The site also relies on the hosting, database, authentication, and media-storage services configured by its operator. Their processing is governed by the operator's deployment and provider settings; this page does not claim a particular certification or legal status for those providers.</p>

            <h2>6. Email and newsletter status</h2>
            <p>Newsletter sign-up and email delivery are not currently configured. The public newsletter form is disabled, and the subscribe endpoint does not store submitted addresses. Contact replies may create an in-app notification for a registered user; they are not emailed.</p>

            <h2>7. Retention and privacy requests</h2>
            <p>Information is retained as needed to operate the relevant account or feature, maintain payment and moderation records, and meet operational requirements. The service does not currently publish a fixed deletion schedule. To ask for access, correction, or deletion of account information, contact <a href="mailto:kunwaranalytics@gmail.com">kunwaranalytics@gmail.com</a> from the address associated with the account and identify the request. Requests are handled under applicable law and operational constraints; no particular legal status or response time is promised here.</p>

            <h2>8. Security</h2>
            <p>Access checks and data minimization are used in application code, but no service can promise perfect security. No independent security audit, ISO 27001 certification, SOC 2 report, or uptime guarantee is represented by this page. See <Link href="/security">Security information</Link> for the current scope.</p>

            <h2>9. Contact and legal review</h2>
            <p>For privacy questions, contact <a href="mailto:kunwaranalytics@gmail.com">kunwaranalytics@gmail.com</a>. This page does not identify a statutory Data Protection Officer or corporate address. The service operator should obtain legal review for applicable jurisdictions and update this notice before making compliance representations.</p>

            <h2>10. Private business datasets and Google Sheets</h2>
            <p><strong>Business workspace:</strong> ordinary CSV, Excel, TSV and flat tabular JSON analysis runs in the browser by default. When a signed-in company workspace owner or admin explicitly selects Save private dataset and consents, we store the chosen original CSV/XLSX/TSV/flat JSON or prepared CSV representation, its filename, label, version, optional reporting dates and encrypted file bytes. Company profiles may also contain the company name, industry, nature of work and reporting currency. Saved files can be reopened for the company's authorized analysis and period comparisons on another signed-in device. The selected source is not automatically saved or used to train AI models.</p>
            <p><strong>Access and storage:</strong> stored source bytes are encrypted in the database and are retrievable only by current authorized members of that company workspace; owners and admins manage uploads, archives and deletion. There are no public source-file URLs. Save only data you own or that the content owner explicitly permits you to retain and share with the selected company's members. Source-file downloads are available to authorized members without a paid report-export subscription. Storage is capped at 2 MB per file, 8 MB or 24 file versions per company, and a shared 32 MB or 500 file limit. Archived files count toward these limits.</p>
            <p><strong>Retention and controls:</strong> archive keeps an encrypted version for later restoration. Confirmed deletion removes that version's encrypted file and metadata from active storage rather than merely hiding it. Other independently saved versions and aggregate report summaries are not automatically removed; request removal of other records through the privacy contact above. Infrastructure backups may retain encrypted deleted content until ordinary backup retention expires. Copies already downloaded or opened in a browser are not remotely erased; clear local source libraries when finished.</p>
            <p><strong>Optional dashboard layouts:</strong> saving a layout to your browser stores only selected report and metric identifiers on that device. If you explicitly choose to save a private company layout, we store those identifiers, the signed-in member and workspace association, revision and update time so the same authorized account can restore the view on another device. No financial figures, spreadsheet identifiers or AI prompts are stored by this layout feature. Other company members cannot read your personal layout. You can restore, replace or clear the saved selections; workspace and account access rules apply.</p>
            <p><strong>Optional recurring reports:</strong> with explicit company owner or administrator consent, the report worker calculates aggregate summaries from the newest eligible saved CSV version and its recorded coverage dates. Pausing the schedule or losing the relevant workspace permission stops scheduled processing. Summaries are saved in private company report history. If an owner or administrator selects a KPI threshold, its aggregate evaluation is recorded with the private report; deleting the associated report removes that evaluation. No source rows are sent elsewhere. There is no continuous external connector synchronization or AI training from saved files. When report-ready email notices are configured and explicitly enabled by a verified company owner or administrator, the email service processes only that account email address and a generic sign-in notice; no company names, report labels, source rows, figures or attachments are included. The private outbox stores the recipient, related report identifier, consent and delivery status; access is rechecked before sending. Notices can be disabled or the schedule paused at any time. Delivery is unavailable until the mail service is configured and separately enabled.</p>
            <p><strong>Company report review:</strong> company members may explicitly submit aggregate reports; a different owner or administrator can approve or request changes. Review history includes the action, time, authorized actor and any optional note, visible only within that company workspace. Avoid raw rows or credentials in review notes. Approval does not transmit data outside the workspace or certify a financial statement.</p>
            <p><strong>Google Sheets:</strong> the separate optional read-only spreadsheet permission is requested only when you authorize the connector. When you choose a spreadsheet URL or ID and worksheet tab, the service retrieves that worksheet's values via the Google Sheets API and returns them for your requested browser-based analysis. A short-lived encrypted, HttpOnly session cookie holds the access grant for at most 30 minutes; no refresh token, automatic synchronization or continuous Google account access is stored. Disconnect clears the local grant, and you can revoke the app in your <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer">Google Account connections</a>. Imported information is not permanently stored by default; you may separately opt in to save a prepared CSV copy of data you own or have the content owner's express permission to retain and share, as described above. Disconnect does not delete separately saved source copies or summaries; those have separate deletion controls.</p>
            <p><strong>Xero private demo pilot:</strong> access is limited to the invited authenticated account and the official fictional Demo Company, not real customer organizations. The server requests only read-only invoice and bill access on command, excludes names and contact fields from imported data, and uses pseudonymous document and counterparty labels. No AI model training, AI-provider transmission, sale, advertising, screen scraping, automation or background sync. No refresh token is requested. An encrypted session grant expires within 30 minutes, and disconnect attempts to remove the specific Xero connection. Demo data is not offered for private company storage. Users may revoke access in Xero Connected Apps.</p>
            <p><strong>Shopify test-store pilot:</strong> only an explicitly invited account can authorize the configured test store's read-only order and product scopes. When you request an import, the service reads bounded order totals, refunds, dates, status and quantities or a product catalog snapshot, returning a prepared CSV to your browser. We do not request customer names, addresses, emails, payment-card details or customer profiles, make store changes, or synchronize in the background. An encrypted, HttpOnly session cookie holds a staff-scoped access token for at most 30 minutes; disconnect clears that session grant. You may also remove the app from the Shopify test store to revoke its access. Pilot snapshots are fictional and temporary; they cannot be saved to private company storage or mixed with real data, or presented as customer sales. Imported source data is not used for advertising or AI training.</p>
            <p><strong>Limited Use:</strong> information obtained from Google Sheets is used only to provide the authorized import, requested financial analysis, and explicitly approved company dataset functionality. It is not sold or used for advertising, lending decisions, or AI/model training; private dataset and Sheets source files are not sent to third-party AI providers by these features. Our use of Google Sheets information adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use restrictions in the <a href="https://developers.google.com/workspace/workspace-api-user-data-developer-policy" target="_blank" rel="noopener noreferrer">Google Workspace user data and developer policy</a>. This disclosure is not a statement of Google endorsement, app verification, or independent certification.</p>
          </article>

          <nav className="mt-10 flex flex-wrap gap-3" aria-label="Related policies">
            <Link href="/terms" className="btn-secondary">Terms of Use</Link>
            <Link href="/cookies" className="btn-secondary">Cookie information</Link>
            <Link href="/gdpr" className="btn-secondary">Privacy rights</Link>
            <Link href="/security" className="btn-secondary">Security information</Link>
            <Link href="/ethics" className="btn-secondary">Editorial &amp; ethics</Link>
            <Link href="/" className="btn-primary">Return to platform</Link>
          </nav>
        </div>
      </ContentPage>
    </main>
  );
}
