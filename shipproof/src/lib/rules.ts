import type {
  AuditInput,
  CategoryId,
  Difficulty,
  FlowId,
  IssueSeverity,
} from "./types";

/**
 * The ShipProof rule catalog.
 *
 * Each rule describes one launch-readiness defect commonly found in AI-built
 * apps, phrased defensively: what the risk is, why it matters, and how to fix
 * it safely in code the user owns.
 *
 * Firing model:
 *  - `relevant(input)`  — is this rule applicable to the app at all?
 *  - `certain(input)`   — deterministic: the inputs alone prove the gap
 *                         (e.g. checkout selected but no payment provider).
 *  - `likelihood`       — simulated static-checklist detection for things a
 *                         real scanner would find in code. Sampled with a
 *                         seeded RNG so results are stable per audit.
 */
export interface Rule {
  id: string;
  category: CategoryId;
  title: string;
  severity: IssueSeverity;
  difficulty: Difficulty;
  aiPattern?: boolean;
  flow?: FlowId;
  files: string[];
  why: string;
  fix: string;
  problem: string;
  behavior: string;
  acceptance: string[];
  testing: string[];
  constraints?: string[];
  relevant: (input: AuditInput) => boolean;
  certain?: (input: AuditInput) => boolean;
  likelihood?: number;
}

const has = (input: AuditInput, flow: FlowId) => input.flows.includes(flow);
const anyFlow = (input: AuditInput, flows: FlowId[]) =>
  flows.some((f) => input.flows.includes(f));
const usesAuth = (i: AuditInput) =>
  i.risk.usesAuth || anyFlow(i, ["login", "signup", "dashboard", "admin-panel"]);
const takesMoney = (i: AuditInput) =>
  i.risk.processesPayments || anyFlow(i, ["checkout", "payment"]);
const hasForms = (i: AuditInput) =>
  i.risk.hasPublicForms || anyFlow(i, ["signup", "contact-form", "checkout", "booking"]);
const isLive = (i: AuditInput) =>
  i.launchStage === "production" || i.launchStage === "post-launch";
const envMissing = (i: AuditInput, id: string) =>
  !i.stack.envChecklist.includes(id);

export const RULES: Rule[] = [
  // ─────────────────────────────── UX readiness ───────────────────────────────
  {
    id: "missing-loading-states",
    category: "ux",
    title: "Async actions have no loading states",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["components/**/*Button*", "app/**/page.tsx", "hooks/use*.ts"],
    why: "AI tools generate the happy path and skip the 300–3000ms in between. Users double-submit forms, assume the app is frozen, and create duplicate records — the classic first support ticket after launch.",
    fix: "Add a pending state to every async button and data region: disable the trigger, show a spinner or skeleton, and re-enable on settle (success or error).",
    problem:
      "Buttons and data regions that trigger async work give no feedback while the request is in flight, allowing double submission and making the app feel frozen.",
    behavior:
      "Every async trigger shows a visible pending state, is disabled while in flight, and re-enables when the request settles. Data regions show skeletons instead of blank space on first load.",
    acceptance: [
      "No async button can be clicked twice before the first request settles.",
      "Every fetch-backed region renders a skeleton or spinner on initial load.",
      "Pending state clears on both success and failure.",
    ],
    testing: [
      "Throttle the network to Slow 3G and click every primary action once.",
      "Rapid-double-click each submit button and confirm only one request fires.",
      "Reload each data-heavy page and confirm no layout jump from blank to loaded.",
    ],
    relevant: () => true,
    likelihood: 0.65,
  },
  {
    id: "missing-empty-states",
    category: "ux",
    title: "Lists and dashboards have no empty states",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["app/**/page.tsx", "components/**/*List*", "components/**/*Table*"],
    why: "Generated UIs are always previewed with sample data, so the zero-data case is never designed. New users land on a blank screen with no clue what to do first — and churn before their first action.",
    fix: "Design a first-run empty state for every list, table, and dashboard card: what this area is, why it is empty, and one clear call to action.",
    problem:
      "Lists, tables, and dashboard widgets render nothing (or a bare header) when there is no data, which is exactly the state every new user sees first.",
    behavior:
      "Each collection view detects the zero-item case and renders an empty state with a short explanation and a primary call to action that creates the first item.",
    acceptance: [
      "Every list/table/chart has an intentional zero-data rendering.",
      "Each empty state contains one actionable next step, not just text.",
      "Empty states are visually consistent with the design system.",
    ],
    testing: [
      "Create a brand-new account (or clear local data) and visit every screen.",
      "Confirm no screen renders a blank white region or a headerless table.",
    ],
    relevant: (i) => i.appType !== "landing-page",
    likelihood: 0.6,
  },
  {
    id: "no-destructive-confirmations",
    category: "ux",
    title: "Destructive actions run without confirmation",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["components/**/*Delete*", "app/**/actions.ts", "app/api/**/route.ts"],
    why: "Delete buttons wired straight to the mutation are a signature of generated CRUD. One misclick permanently destroys user data, and without soft-delete there is no way to help them recover it.",
    fix: "Put a confirmation dialog in front of every irreversible action, name the object being deleted, and prefer soft-delete so support can undo mistakes.",
    problem:
      "Destructive actions (delete record, remove member, cancel subscription) execute immediately on click with no confirmation step and no undo path.",
    behavior:
      "Every irreversible action opens a confirmation dialog that names the specific object, requires an explicit confirm, and can be cancelled with Escape or a cancel button.",
    acceptance: [
      "No destructive mutation fires from a single click.",
      "The dialog names the exact item being affected.",
      "Escape and the cancel button both abort without side effects.",
    ],
    testing: [
      "Trigger each delete/cancel action and dismiss the dialog — verify nothing changed.",
      "Confirm the action and verify the change plus a success toast.",
    ],
    relevant: (i) => i.appType !== "landing-page",
    likelihood: 0.5,
  },
  {
    id: "inconsistent-design-system",
    category: "ux",
    title: "Design system drifts between screens",
    severity: "warning",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/**/*.tsx", "components/**/*.tsx", "tailwind.config.*"],
    why: "Each AI generation session invents its own spacing, button variants, and greys. Users read the inconsistency as 'unfinished', and clients read it as sloppy work — it quietly caps what you can charge.",
    fix: "Consolidate on one set of primitives (buttons, cards, inputs, headings) and sweep every screen to use them. Delete one-off styles rather than adding more.",
    problem:
      "Screens generated in different sessions use different button styles, spacing scales, border radii, and text colors, so the app reads as stitched together.",
    behavior:
      "All screens compose the same small set of UI primitives; ad-hoc styles are removed in favor of shared components and design tokens.",
    acceptance: [
      "Buttons, inputs, and cards come from shared components everywhere.",
      "No page defines its own one-off color or spacing values for standard elements.",
      "Headings follow one consistent type scale across routes.",
    ],
    testing: [
      "Screenshot every route and compare buttons/cards side by side.",
      "Grep for raw hex colors and arbitrary Tailwind values outside the theme.",
    ],
    relevant: () => true,
    likelihood: 0.45,
  },

  {
    id: "broken-images",
    category: "ux",
    title: "Images fail to load on the page",
    severity: "warning",
    difficulty: "quick",
    files: ["public/**", "components/**/*.tsx", "app/**/*.tsx"],
    why: "Images that 404 leave broken-icon placeholders that instantly read as unfinished — often caused by wrong paths, missing assets, or hotlinks to a source that no longer serves them.",
    fix: "Fix or remove every image that fails to load: correct the path, add the missing asset, or host it yourself instead of hotlinking.",
    problem:
      "One or more images referenced by the page fail to load, rendering as broken placeholders.",
    behavior: "Every referenced image loads successfully or is removed.",
    acceptance: [
      "No image on the page has a natural size of zero after load.",
      "All image paths resolve to a real asset.",
    ],
    testing: [
      "Load the page and check the console/network tab for failed image requests.",
    ],
    relevant: () => true,
  },

  // ────────────────────────────── Mobile readiness ─────────────────────────────
  {
    id: "no-viewport-meta",
    category: "mobile",
    title: "No responsive viewport meta tag",
    severity: "critical",
    difficulty: "quick",
    files: ["app/layout.tsx", "app/head.tsx", "index.html"],
    why: "Without a width=device-width viewport tag, mobile browsers render the page at a desktop width and zoom out, so every element is tiny and the layout looks broken to the majority of traffic that arrives on a phone.",
    fix: "Add a viewport meta tag (width=device-width, initial-scale=1) — in Next.js, export a `viewport` from the root layout.",
    problem:
      "The page ships without a responsive viewport meta tag, so mobile browsers scale the desktop layout down instead of adapting it.",
    behavior:
      "Every page includes a viewport meta tag setting width=device-width and initial-scale=1 so layouts adapt to the device.",
    acceptance: [
      "The document head contains <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">.",
      "The layout reflows to phone width instead of zooming out.",
    ],
    testing: [
      "Load the page on a 375px viewport and confirm content fits without pinch-zoom.",
    ],
    relevant: () => true,
  },
  {
    id: "broken-mobile-nav",
    category: "mobile",
    title: "Mobile navigation is broken or incomplete",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    flow: "mobile-nav",
    files: ["components/**/Nav*", "components/**/Header*", "app/layout.tsx"],
    why: "Half or more of first visits are on phones, and the hamburger menu is the most commonly broken component in AI-built apps — it opens but never closes, blocks scrolling, or hides links entirely. A broken menu is a dead end for every mobile visitor.",
    fix: "Rebuild the mobile menu so it opens, closes, closes on route change and Escape, traps focus while open, and releases page scroll when dismissed.",
    problem:
      "The mobile navigation menu misbehaves: it fails to close after navigation, leaves the page scroll locked, or does not expose all primary links on small screens.",
    behavior:
      "The mobile menu opens and closes reliably, closes on route change and on Escape, traps focus while open, restores scroll when closed, and contains every primary navigation link.",
    acceptance: [
      "Menu closes on link tap, Escape, and outside tap.",
      "Body scroll is restored after the menu closes.",
      "Focus moves into the menu on open and returns to the trigger on close.",
      "All primary links are reachable at 375px width.",
    ],
    testing: [
      "On a 375px viewport, open the menu, navigate, and confirm it closed and the page scrolls.",
      "Keyboard-only: open with Enter, tab through links, close with Escape.",
    ],
    constraints: [
      "Preserve existing design tokens and do not rewrite unrelated layout.",
    ],
    relevant: (i) => has(i, "mobile-nav") || i.risk.isClientFacing,
    likelihood: 0.55,
  },
  {
    id: "mobile-layout-overflow",
    category: "mobile",
    title: "Layout overflows on small screens",
    severity: "warning",
    difficulty: "moderate",
    files: ["app/**/page.tsx", "components/**/*.tsx"],
    why: "AI layouts are generated against a desktop preview. Fixed widths, wide tables, and long unbroken strings cause horizontal scrolling on phones — the single fastest way to look broken on a first visit.",
    fix: "Audit every route at 360–414px: make tables scroll within their container, wrap long strings, and replace fixed pixel widths with fluid constraints.",
    problem:
      "Several routes overflow horizontally on phone-sized viewports because of fixed widths, unwrapped content, or tables without their own scroll container.",
    behavior:
      "No route produces horizontal page scroll at 360px width; wide content scrolls within its own container instead of stretching the page.",
    acceptance: [
      "document.body has no horizontal overflow on any route at 360px.",
      "Tables and code blocks scroll inside their container.",
      "Text wraps instead of forcing the viewport wider.",
    ],
    testing: [
      "Visit every route at 360px and 414px and watch for horizontal scrollbars.",
      "Rotate to landscape and re-check the worst offenders.",
    ],
    relevant: () => true,
    likelihood: 0.5,
  },
  {
    id: "small-touch-targets",
    category: "mobile",
    title: "Touch targets are too small on mobile",
    severity: "warning",
    difficulty: "quick",
    files: ["components/**/*.tsx"],
    why: "Icon buttons and tight link rows generated for mouse pointers are hard to hit with a thumb. Mis-taps on destructive or navigational actions frustrate users and inflate accidental actions.",
    fix: "Give every interactive element at least a 44×44px touch area on mobile, with adequate spacing between adjacent tappable items.",
    problem:
      "Interactive elements (icon buttons, table row actions, footer links) have touch areas well under 44px and sit flush against each other on mobile.",
    behavior:
      "All interactive elements expose a minimum 44×44px hit area on touch devices, with visible spacing between adjacent targets.",
    acceptance: [
      "No tap target is smaller than 44×44px on mobile breakpoints.",
      "Adjacent targets have at least 8px of separation.",
    ],
    testing: [
      "Use browser dev-tools device mode to inspect computed sizes of icon buttons.",
      "Thumb-test the densest screens on a real phone.",
    ],
    relevant: () => true,
    likelihood: 0.4,
  },

  // ───────────────────────────── Core flow readiness ───────────────────────────
  {
    id: "fake-success-states",
    category: "core-flows",
    title: "Fake success messages without backend action",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/**/actions.ts", "components/**/*Form*", "app/api/**/route.ts"],
    why: "This is the most dangerous AI-code pattern: the UI shows “Success!” but no request was made or the response was never checked. Users believe they signed up, paid, or sent a message — and silently fall into a void. You lose the user and never see an error.",
    fix: "Trace every success toast/redirect back to a verified backend response. Show success only after the server confirms, and surface a real error state otherwise.",
    problem:
      "At least one flow shows a success message that is not gated on a confirmed backend result — the handler either never calls the server or ignores the response status.",
    behavior:
      "Success feedback renders only after the server confirms the operation. Failed or skipped operations show an error state with a retry path, never a success message.",
    acceptance: [
      "Every success toast/redirect is preceded by a checked 2xx (or explicit ok) response.",
      "Killing the network mid-submit produces an error state, not success.",
      "Server-side records exist for every operation the UI reported as successful.",
    ],
    testing: [
      "Submit each critical form with the network blocked in dev tools and confirm an error appears.",
      "Submit normally and verify the record actually exists in the database.",
      "Force the API to return 500 and confirm the UI does not claim success.",
    ],
    constraints: [
      "Do not change the success UI design — change when it is allowed to appear.",
    ],
    relevant: (i) => i.appType !== "landing-page" || hasForms(i),
    likelihood: 0.5,
  },
  {
    id: "placeholder-logic",
    category: "ai-risk",
    title: "Placeholder logic still present in core paths",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/**/*.ts", "lib/**/*.ts", "app/api/**/route.ts"],
    why: "Generated code ships with TODOs, stubbed returns, and `console.log('would send email here')` scaffolding. It compiles, demos well, and silently does nothing in production — the app looks finished but core behavior is a stub.",
    fix: "Grep the codebase for TODO/FIXME/placeholder/mock returns in non-test code, then implement or explicitly remove each one before launch.",
    problem:
      "Core code paths still contain placeholder implementations: stubbed returns, TODO comments guarding real logic, and simulated side effects that were never replaced.",
    behavior:
      "Every code path reachable in production performs its real side effect; remaining placeholders are either implemented or removed along with the UI that triggers them.",
    acceptance: [
      "No TODO/FIXME/HACK markers remain on reachable production paths.",
      "No function returns hardcoded sample data outside of tests and demo mode.",
      "Every user-visible action performs its real side effect.",
    ],
    testing: [
      "Search the repo for TODO, FIXME, placeholder, and 'mock' outside tests.",
      "Exercise each core flow and verify the real side effect (record, email, charge) occurred.",
    ],
    relevant: () => true,
    likelihood: 0.55,
  },
  {
    id: "demo-data-in-production",
    category: "ai-risk",
    title: "Demo/sample data visible in production build",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["lib/data.ts", "app/**/page.tsx", "prisma/seed.ts"],
    why: "Seeded users named “Jane Doe”, sample metrics, and lorem-adjacent content shipped to production instantly tell users the product is not real — and can leak into search results and screenshots.",
    fix: "Gate all sample data behind an explicit demo flag, and make the production build start from real, empty, well-designed zero states.",
    problem:
      "Hardcoded sample records and seeded demo content render in the production build, mixed in with (or in place of) real user data.",
    behavior:
      "Sample data appears only when an explicit demo mode is enabled; production starts empty with designed empty states.",
    acceptance: [
      "Production build contains no hardcoded sample records in user-facing views.",
      "Demo content is gated behind a single, discoverable flag.",
    ],
    testing: [
      "Run a production build with a fresh database and browse every screen.",
      "Search the bundle for known sample strings (e.g. names used in dev).",
    ],
    relevant: (i) => isLive(i) || i.launchStage === "client-review",
    likelihood: 0.5,
  },
  {
    id: "dead-routes",
    category: "core-flows",
    title: "Navigation links point to missing routes",
    severity: "warning",
    difficulty: "quick",
    files: ["components/**/Nav*", "components/**/Footer*", "app/**"],
    why: "AI tools scaffold nav links for pages they never generated (Blog, Docs, Terms). Every 404 from your own header erodes trust at exactly the moment a visitor is evaluating you.",
    fix: "Click every link in the header, footer, and empty states. Build the missing pages or remove the links until the pages exist.",
    problem:
      "Header/footer navigation includes links to routes that 404 or render placeholder pages because the target screens were never generated.",
    behavior:
      "Every link in shared navigation resolves to a real, finished page; links for future pages are removed until those pages exist.",
    acceptance: [
      "No internal link produces a 404 or an empty placeholder page.",
      "External links open in a new tab with rel=noopener.",
    ],
    testing: [
      "Crawl every anchor on every route (or click through manually) and log non-200 results.",
    ],
    relevant: () => true,
    likelihood: 0.4,
  },

  // ─────────────────────────── Auth & session readiness ────────────────────────
  {
    id: "unprotected-dashboard",
    category: "auth",
    title: "Dashboard route is not protected",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    flow: "dashboard",
    files: ["middleware.ts", "app/dashboard/layout.tsx", "lib/auth.ts"],
    why: "Generated apps often hide the dashboard link when logged out but leave the route itself open — anyone with the URL sees user data. Hiding a link is not an auth guard.",
    fix: "Enforce authentication on the server for every private route (middleware or server-side session check), redirecting anonymous visitors to login.",
    problem:
      "Private dashboard routes render for unauthenticated visitors who navigate directly to the URL; protection exists only as hidden links in the UI.",
    behavior:
      "Every private route verifies the session on the server before rendering and redirects anonymous users to login with a return path.",
    acceptance: [
      "Opening any private URL in an incognito window redirects to login.",
      "The redirect preserves the intended destination after sign-in.",
      "Server components/API routes re-verify the session; no client-only checks.",
    ],
    testing: [
      "Log out, paste each private URL directly, and confirm redirect to login.",
      "Check API routes with curl and no cookie — expect 401, not data.",
    ],
    relevant: (i) => has(i, "dashboard") && usesAuth(i),
    likelihood: 0.5,
  },
  {
    id: "admin-route-unguarded",
    category: "auth",
    title: "Admin panel is not role-guarded",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    flow: "admin-panel",
    files: ["middleware.ts", "app/admin/**", "lib/auth.ts"],
    why: "An admin area guarded only by an unlinked URL or a client-side role check exposes every user's data and destructive operations to any logged-in user who guesses /admin. This is the most severe finding ShipProof reports.",
    fix: "Add server-side role checks to every admin route and every admin API mutation. Verify the role from the session on each request, never from client state.",
    problem:
      "Admin routes and their API mutations check the user's role on the client only (or not at all), so any authenticated user can reach admin functionality by URL.",
    behavior:
      "Admin pages and admin mutations verify an admin role server-side on every request; non-admins receive a 403/redirect and admin APIs reject them regardless of UI state.",
    acceptance: [
      "A non-admin account visiting /admin gets redirected or 403 — server-side.",
      "Every admin API mutation independently re-checks the role.",
      "Role comes from the server session, never from localStorage or client props.",
    ],
    testing: [
      "Sign in as a regular user and request each admin URL and API route directly.",
      "Attempt an admin mutation with a regular user's session token via curl.",
    ],
    relevant: (i) => has(i, "admin-panel") || i.risk.hasAdminFeatures,
    likelihood: 0.55,
  },
  {
    id: "client-side-only-auth",
    category: "auth",
    title: "Auth is enforced client-side only",
    severity: "critical",
    difficulty: "involved",
    aiPattern: true,
    files: ["middleware.ts", "app/api/**/route.ts", "lib/auth.ts"],
    why: "AI-generated auth frequently checks `isLoggedIn` in React state while the underlying API routes trust every request. The UI looks secure; the data layer is wide open to anyone with dev tools.",
    fix: "Move authorization to the server: validate the session in middleware and inside every API route/server action. Treat all client state as untrusted display logic.",
    problem:
      "Authorization decisions live in client components; the API routes and server actions behind them accept unauthenticated requests and return data.",
    behavior:
      "Every API route and server action validates the session and scopes queries to the authenticated user before touching data; client checks remain as UX only.",
    acceptance: [
      "Every API route returns 401 for requests without a valid session.",
      "Queries are scoped by the server-derived user id, not ids sent by the client.",
      "Removing all client-side checks would not expose any data.",
    ],
    testing: [
      "Call each API endpoint with curl and no credentials — expect 401.",
      "Try accessing another user's record by swapping ids in requests — expect 403/404.",
    ],
    constraints: [
      "Do not break existing logged-in sessions; keep the session cookie format stable.",
    ],
    relevant: (i) => usesAuth(i),
    likelihood: 0.45,
  },
  {
    id: "no-password-reset",
    category: "auth",
    title: "No working password reset path",
    severity: "warning",
    difficulty: "moderate",
    files: ["app/forgot-password/**", "lib/email.ts"],
    why: "Login exists but the reset flow was never generated or never wired to email. Every forgotten password becomes a lost account and a support escalation you cannot resolve without manual database edits.",
    fix: "Implement the full reset loop: request form → tokenized email link with expiry → new-password form → session invalidation on success.",
    problem:
      "Users who forget their password have no self-service recovery: the reset page is missing, stubbed, or its email is never actually sent.",
    behavior:
      "A user can request a reset, receive a single-use time-limited link, set a new password, and sign in — with old sessions invalidated.",
    acceptance: [
      "Reset email arrives with a single-use token that expires.",
      "Used or expired tokens show a clear error with a retry path.",
      "The response never reveals whether an email address has an account.",
    ],
    testing: [
      "Run the full loop against a test inbox (e.g. a dev SMTP catcher).",
      "Reuse a consumed token and confirm it is rejected.",
    ],
    relevant: (i) => usesAuth(i) && has(i, "login") && !has(i, "forgot-password"),
    certain: (i) => usesAuth(i) && has(i, "login") && !has(i, "forgot-password"),
  },
  {
    id: "no-auth-provider-configured",
    category: "auth",
    title: "Auth flows selected but no auth provider configured",
    severity: "critical",
    difficulty: "involved",
    files: ["lib/auth.ts", ".env.example"],
    why: "Signup/login screens exist but no auth provider is set up behind them — a strong signal the auth flow is UI-only. Accounts either do not persist or are stored insecurely.",
    fix: "Adopt a real auth provider (Supabase Auth, Auth.js, Clerk) and wire signup, login, sessions, and sign-out through it end to end.",
    problem:
      "The app presents signup/login flows, but no authentication provider is configured, so credentials are unverified, unpersisted, or handled by improvised code.",
    behavior:
      "Signup creates a real account with securely hashed credentials via an established provider; login issues a server-verifiable session; sign-out invalidates it.",
    acceptance: [
      "Accounts persist across restarts and deploys.",
      "Passwords are never stored in plaintext or logged.",
      "Sessions are httpOnly cookies or provider-managed tokens, verified server-side.",
    ],
    testing: [
      "Sign up, restart the app, and log in again.",
      "Inspect the database/provider dashboard to confirm hashed credentials.",
    ],
    relevant: (i) => usesAuth(i) && !i.stack.authProvider.trim(),
    certain: (i) => usesAuth(i) && !i.stack.authProvider.trim(),
  },

  // ────────────────────────────── Form validation ──────────────────────────────
  {
    id: "missing-input-validation",
    category: "forms",
    title: "Inputs are not validated on the server",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/api/**/route.ts", "app/**/actions.ts", "lib/validations.ts"],
    why: "Generated forms often validate in the browser only — or not at all. Malformed and malicious payloads go straight into your database, corrupting data and opening the door to injection-style abuse.",
    fix: "Define a schema (e.g. Zod) for every mutation and parse the payload server-side before it touches the database. Reject anything that fails with a 400 and a useful message.",
    problem:
      "API routes and server actions insert request payloads into the database without server-side schema validation; any client-side checks are trivially bypassed.",
    behavior:
      "Every mutation validates its payload against an explicit schema on the server, rejects invalid input with 400s, and only well-typed data reaches the data layer.",
    acceptance: [
      "Every mutation endpoint parses input through a schema before use.",
      "Oversized, wrong-typed, and missing-field payloads return 400, not 500.",
      "Validation errors are returned in a consistent, user-displayable shape.",
    ],
    testing: [
      "POST malformed JSON, wrong types, and 1MB strings to each endpoint via curl.",
      "Confirm the database contains no rows created by invalid payloads.",
    ],
    relevant: (i) => hasForms(i) || i.appType !== "landing-page",
    likelihood: 0.55,
  },
  {
    id: "no-inline-form-errors",
    category: "forms",
    title: "Forms fail without inline error feedback",
    severity: "warning",
    difficulty: "quick",
    files: ["components/**/*Form*"],
    why: "When validation fails silently or as a generic alert, users cannot tell which field to fix. Signup and checkout forms bleed conversions on errors that a one-line message would solve.",
    fix: "Show field-level errors adjacent to each input on blur and submit, keep entered values, and move focus to the first invalid field.",
    problem:
      "Form validation failures surface as a generic message (or nothing), values are cleared, and users are left guessing which field is wrong.",
    behavior:
      "Each invalid field shows a specific inline message, user input is preserved, and focus moves to the first error on submit.",
    acceptance: [
      "Every field with a rule has a matching inline error message.",
      "Submitting an invalid form never clears user input.",
      "Errors are announced to screen readers via aria attributes.",
    ],
    testing: [
      "Submit each form empty, then with one bad field at a time.",
      "Tab through with a screen reader and confirm errors are announced.",
    ],
    relevant: (i) => hasForms(i),
    likelihood: 0.5,
  },
  {
    id: "no-spam-protection",
    category: "forms",
    title: "Public forms have no spam or abuse protection",
    severity: "warning",
    difficulty: "quick",
    files: ["app/api/contact/route.ts", "app/**/actions.ts"],
    why: "A public form with no honeypot, rate limit, or verification becomes a spam relay within days of launch — flooding your inbox and burning your email sender reputation.",
    fix: "Add a honeypot field plus per-IP rate limiting to every public form, and consider a lightweight challenge for high-abuse targets.",
    problem:
      "Publicly reachable forms (contact, signup, comments) accept unlimited anonymous submissions with no bot deterrent or rate limit.",
    behavior:
      "Public forms include a honeypot, enforce a per-IP submission rate, and reject obviously automated submissions without harming real users.",
    acceptance: [
      "Honeypot-filled submissions are silently dropped.",
      "More than N submissions/minute from one IP are rejected with 429.",
      "Legitimate users see no added friction.",
    ],
    testing: [
      "Script 20 rapid submissions and confirm throttling kicks in.",
      "Submit normally and confirm delivery still works.",
    ],
    relevant: (i) => i.risk.hasPublicForms || has(i, "contact-form"),
    likelihood: 0.55,
  },

  // ────────────────────────────── Payment readiness ────────────────────────────
  {
    id: "no-payment-provider",
    category: "payments",
    title: "Checkout exists but no payment provider is configured",
    severity: "critical",
    difficulty: "involved",
    files: ["lib/stripe.ts", "app/checkout/**", ".env.example"],
    why: "A checkout flow with no configured provider means the payment step is simulated — the single worst fake-success an app can ship. Users believe they paid; no money moves; fulfillment never happens.",
    fix: "Integrate a real provider (Stripe Checkout is the fastest safe path), verify payment server-side via webhooks, and gate fulfillment on verified events only.",
    problem:
      "The checkout/payment flow completes in the UI, but no payment provider is configured, so no real charge is created or verified.",
    behavior:
      "Checkout redirects to a real provider session; fulfillment happens only after a server-verified payment event; failures return the user to a recoverable state.",
    acceptance: [
      "A test-mode charge appears in the provider dashboard for each checkout.",
      "Fulfillment is triggered by a verified webhook, not the client redirect.",
      "Declined cards surface a clear, recoverable error in the UI.",
    ],
    testing: [
      "Run a test-card purchase end to end and verify the provider event log.",
      "Use a decline test card and confirm graceful failure with no fulfillment.",
    ],
    relevant: (i) => takesMoney(i) && !i.stack.paymentProvider.trim(),
    certain: (i) => takesMoney(i) && !i.stack.paymentProvider.trim(),
  },
  {
    id: "unverified-webhooks",
    category: "payments",
    title: "Payment webhooks are not signature-verified",
    severity: "critical",
    difficulty: "moderate",
    files: ["app/api/webhooks/**/route.ts"],
    why: "A webhook endpoint that trusts any POST lets anyone mark orders as paid by sending a forged event. Signature verification is the one line that makes the payment loop trustworthy.",
    fix: "Verify the provider's webhook signature (e.g. Stripe's constructEvent with the raw body) before processing, and make handlers idempotent per event id.",
    problem:
      "The payment webhook endpoint processes events without verifying the provider signature, so forged requests can trigger fulfillment.",
    behavior:
      "The webhook handler verifies the signature against the raw request body, rejects unverifiable events with 400, and processes each event id at most once.",
    acceptance: [
      "Unsigned or tampered events are rejected before any state change.",
      "Replayed events do not double-fulfill (idempotency by event id).",
      "The webhook secret comes from the environment, never the codebase.",
    ],
    testing: [
      "Send a forged event with curl — expect 400 and no fulfillment.",
      "Use the provider CLI to replay a real test event twice; confirm single fulfillment.",
    ],
    relevant: (i) => takesMoney(i) && !!i.stack.paymentProvider.trim(),
    likelihood: 0.5,
  },
  {
    id: "no-test-live-separation",
    category: "payments",
    title: "Test and live payment modes are not separated",
    severity: "warning",
    difficulty: "quick",
    files: [".env.example", "lib/stripe.ts"],
    why: "Mixing test keys into production (or live keys into dev) either silently takes zero real revenue at launch or creates real charges from your dev machine. Both have happened to many AI-built launches.",
    fix: "Keep test and live keys in separate environment configs, assert the expected mode at boot, and make the active mode visible in admin/dev UI.",
    problem:
      "Payment keys are not clearly separated per environment, making it easy to launch on test keys or run real charges from development.",
    behavior:
      "Each environment loads its own keys; production refuses to boot with test keys; the current mode is visible to operators.",
    acceptance: [
      "Production deploy fails fast if a test-mode key is detected.",
      "Development can never see live keys.",
    ],
    testing: [
      "Deploy with a test key to a staging env and confirm the boot-time assertion fires.",
    ],
    relevant: (i) => takesMoney(i) && !!i.stack.paymentProvider.trim(),
    likelihood: 0.45,
  },
  {
    id: "checkout-failure-recovery",
    category: "payments",
    title: "Checkout has no failure recovery path",
    severity: "warning",
    difficulty: "moderate",
    flow: "checkout",
    files: ["app/checkout/**", "app/api/checkout/route.ts"],
    why: "Declines, timeouts, and abandoned provider sessions are normal — several percent of all attempts. Without a recovery path each one is a lost sale and a confused customer who may have been charged.",
    fix: "Handle decline, cancel, and timeout outcomes explicitly: return the user to checkout with state intact, a clear message, and a retry action.",
    problem:
      "Failed or cancelled payment attempts strand the user on an error page (or a silent dead end) with cart/session state lost.",
    behavior:
      "Every failure outcome returns the user to a recoverable checkout state with their selection preserved and a clear retry path.",
    acceptance: [
      "Cancelled provider sessions return to checkout with the cart intact.",
      "Declines show a human-readable message and a retry button.",
      "No failure path can double-charge on retry.",
    ],
    testing: [
      "Use provider test cards for decline/insufficient-funds and walk each path.",
      "Abandon the provider page and confirm returning to the app is graceful.",
    ],
    relevant: (i) => has(i, "checkout"),
    likelihood: 0.5,
  },

  // ─────────────────────────────── API readiness ───────────────────────────────
  {
    id: "no-rate-limiting",
    category: "api",
    title: "No rate limiting on API endpoints",
    severity: "warning",
    difficulty: "moderate",
    aiPattern: true,
    files: ["middleware.ts", "app/api/**/route.ts"],
    why: "AI scaffolds never include rate limits. One misbehaving script or scraper can hammer expensive endpoints (especially ones that call paid AI APIs), running up your bill and degrading the app for everyone.",
    fix: "Add per-user/per-IP rate limits on mutation and expensive endpoints (middleware or an edge limiter), returning 429 with a Retry-After header.",
    problem:
      "API endpoints accept unlimited request volume per client, leaving expensive operations and abuse-prone mutations unthrottled.",
    behavior:
      "Mutations and costly endpoints enforce sensible per-client limits and respond 429 with Retry-After when exceeded; normal usage is unaffected.",
    acceptance: [
      "Exceeding the limit returns 429 with Retry-After, not 500.",
      "Limits are keyed per user when authenticated, per IP otherwise.",
      "AI-API-backed endpoints have stricter limits than plain reads.",
    ],
    testing: [
      "Fire 100 rapid requests at a limited endpoint and verify throttling.",
      "Confirm normal interactive usage never hits the limit.",
    ],
    relevant: (i) => has(i, "api-endpoints") || i.risk.usesAiApis,
    likelihood: 0.65,
  },
  {
    id: "api-endpoints-unauthenticated",
    category: "api",
    title: "API endpoints skip authentication checks",
    severity: "critical",
    difficulty: "moderate",
    flow: "api-endpoints",
    files: ["app/api/**/route.ts", "lib/auth.ts"],
    why: "Generated API routes frequently omit the session check the pages have — the UI is guarded but curl is not. All user data behind those endpoints is effectively public.",
    fix: "Add a session/authorization check at the top of every non-public API route and scope all queries to the authenticated user.",
    problem:
      "Some API routes return user-scoped data without validating a session, so direct HTTP requests bypass all UI-level protection.",
    behavior:
      "Every non-public API route rejects unauthenticated requests with 401 and scopes data access to the verified caller.",
    acceptance: [
      "curl without credentials gets 401 from every private endpoint.",
      "No endpoint returns another user's records when ids are swapped.",
    ],
    testing: [
      "Enumerate /api routes and hit each one unauthenticated.",
      "Test cross-user id access with two test accounts.",
    ],
    relevant: (i) => has(i, "api-endpoints") && usesAuth(i),
    likelihood: 0.5,
  },
  {
    id: "inconsistent-api-errors",
    category: "api",
    title: "API errors have no consistent contract",
    severity: "warning",
    difficulty: "quick",
    flow: "api-endpoints",
    files: ["app/api/**/route.ts", "lib/api.ts"],
    why: "Each generated endpoint invents its own failure shape — a 200 with `{error}`, a bare 500, an HTML page. Clients cannot handle errors they cannot predict, so failures surface as blank screens.",
    fix: "Standardize on one error envelope (status code + machine code + message), return correct HTTP statuses, and update the client fetch layer to parse it.",
    problem:
      "Endpoints return failures inconsistently (mixed shapes and wrong status codes), so the frontend cannot reliably detect or display errors.",
    behavior:
      "All endpoints return a single documented error shape with accurate status codes, and the client renders those errors uniformly.",
    acceptance: [
      "Every failure response follows one envelope with a stable code field.",
      "4xx/5xx statuses are used correctly (no 200-with-error bodies).",
    ],
    testing: [
      "Trigger validation, auth, and server errors on each endpoint and diff the shapes.",
    ],
    relevant: (i) => has(i, "api-endpoints"),
    likelihood: 0.5,
  },

  // ─────────────────────────────── Error handling ──────────────────────────────
  {
    id: "missing-error-states",
    category: "error-handling",
    title: "Failed requests show no error state in the UI",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["app/**/error.tsx", "components/**/*.tsx", "hooks/use*.ts"],
    why: "Generated UIs assume every fetch succeeds. When one fails, users get a blank section or an infinite spinner with no explanation and no retry — indistinguishable from a broken app.",
    fix: "Add an error state with a retry action to every data region, and route unexpected render errors to a designed error boundary.",
    problem:
      "Data regions have loading and success states but no failure state, so network or server errors leave blank areas or eternal spinners.",
    behavior:
      "Every fetch-backed region renders a designed error state with a human message and a retry action when the request fails.",
    acceptance: [
      "Blocking each API call in dev tools produces a visible error state, never a blank region.",
      "Each error state offers retry and does not require a full reload.",
    ],
    testing: [
      "Block each endpoint in dev tools and visit the dependent screens.",
      "Confirm retry succeeds once the endpoint is unblocked.",
    ],
    relevant: (i) => i.appType !== "landing-page",
    likelihood: 0.6,
  },
  {
    id: "no-db-error-handling",
    category: "error-handling",
    title: "Database operations have no error handling",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/api/**/route.ts", "lib/db.ts", "app/**/actions.ts"],
    why: "Generated data access assumes the database always answers. A constraint violation or timeout becomes an unhandled 500 with a stack trace — users lose work, and error pages can leak schema details.",
    fix: "Wrap data access in error handling that maps failures to safe user-facing messages, logs details server-side, and never leaks stack traces or query text.",
    problem:
      "Database calls are unwrapped: connection failures, timeouts, and constraint violations bubble up as raw 500s, sometimes exposing internal details.",
    behavior:
      "Data-layer failures are caught, logged with context server-side, and returned as safe, consistent errors; unique-constraint conflicts get specific friendly messages.",
    acceptance: [
      "No endpoint returns a stack trace or SQL/ORM detail to the client.",
      "Duplicate-key conflicts show a specific message (e.g. 'email already registered').",
      "All database errors are logged with enough context to debug.",
    ],
    testing: [
      "Stop the database in dev and exercise each flow — expect graceful errors.",
      "Insert a duplicate unique value and confirm the friendly conflict message.",
    ],
    relevant: (i) => !!i.stack.database.trim() || i.appType !== "landing-page",
    likelihood: 0.5,
  },
  {
    id: "no-error-boundary",
    category: "error-handling",
    title: "No global error boundary or 404 page",
    severity: "warning",
    difficulty: "quick",
    files: ["app/error.tsx", "app/not-found.tsx", "app/global-error.tsx"],
    why: "Without designed error and not-found pages, a single render bug shows users a white screen or a framework stack trace — the difference between 'small glitch' and 'this product is broken'.",
    fix: "Ship designed error.tsx, global-error.tsx, and not-found.tsx pages with a way back home, and report caught errors to your logging tool.",
    problem:
      "Unhandled render errors and unknown URLs fall through to default framework screens instead of designed error and 404 pages.",
    behavior:
      "Render errors show a branded recovery page that reports the error; unknown routes show a designed 404 with navigation back into the app.",
    acceptance: [
      "Throwing inside any page renders the branded error boundary.",
      "Unknown URLs render a designed 404 with a home link.",
      "Boundary-caught errors are reported to logging.",
    ],
    testing: [
      "Temporarily throw in a page component and verify the boundary.",
      "Visit a garbage URL and confirm the designed 404.",
    ],
    relevant: () => true,
    likelihood: 0.5,
  },
  {
    id: "silent-catch-blocks",
    category: "error-handling",
    title: "Errors are swallowed by empty catch blocks",
    severity: "warning",
    difficulty: "quick",
    files: ["lib/**/*.ts", "app/**/*.tsx"],
    why: "`catch (e) { console.log(e) }` — or worse, `catch {}` — is everywhere in generated code. Failures vanish without user feedback or logging, producing bugs that are unreproducible by design.",
    fix: "Sweep every catch block: surface user-relevant failures to the UI, report unexpected ones to logging, and delete catches that exist only to silence errors.",
    problem:
      "Catch blocks across the codebase swallow exceptions without surfacing them to the user or reporting them to any log, hiding real failures.",
    behavior:
      "Every catch either handles the error meaningfully (user feedback and/or logging) or is removed so the error propagates to the boundary.",
    acceptance: [
      "No empty catch blocks remain outside tests.",
      "User-triggered failures always produce visible feedback.",
      "Unexpected errors reach the logging/reporting layer.",
    ],
    testing: [
      "Grep for `catch` and review each block's behavior.",
      "Force a failure in previously-silent paths and confirm feedback appears.",
    ],
    relevant: () => true,
    likelihood: 0.45,
  },

  // ────────────────────────────── Security hygiene ─────────────────────────────
  {
    id: "insecure-transport",
    category: "security",
    title: "Site is served over insecure HTTP",
    severity: "critical",
    difficulty: "moderate",
    files: ["next.config.ts", "hosting/redirects", "middleware.ts"],
    why: "Serving over plain HTTP means every request — including passwords, session cookies, and form data — travels unencrypted and can be read or modified on the network. Modern browsers also block secure features and flag the site as 'Not secure'.",
    fix: "Serve the whole app over HTTPS, redirect HTTP to HTTPS at the host, and add an HSTS header so browsers refuse to downgrade.",
    problem:
      "The application is reachable over plain HTTP without forcing HTTPS, exposing all traffic to interception and tampering.",
    behavior:
      "All traffic is served over HTTPS; HTTP requests redirect to HTTPS; an HSTS header prevents downgrade.",
    acceptance: [
      "Visiting the http:// URL redirects to https://.",
      "Responses include a Strict-Transport-Security header.",
    ],
    testing: [
      "curl -I the http:// URL and confirm a 301/308 to https://.",
      "Confirm the HSTS header is present on the https response.",
    ],
    relevant: () => true,
  },
  {
    id: "insecure-cookies",
    category: "security",
    title: "Session cookies missing Secure/HttpOnly flags",
    severity: "warning",
    difficulty: "quick",
    files: ["lib/auth.ts", "middleware.ts", "app/api/**/route.ts"],
    why: "A session cookie without HttpOnly can be stolen by any injected script (XSS → account takeover), and without Secure it can leak over plaintext. These flags are the cheapest hardening a session can have.",
    fix: "Set Secure, HttpOnly, and SameSite on every session/auth cookie. Most auth libraries do this with one config flag.",
    problem:
      "Session-like cookies are set without both the Secure and HttpOnly flags, leaving them exposed to script access and plaintext transmission.",
    behavior:
      "All authentication/session cookies carry HttpOnly, Secure, and an appropriate SameSite value.",
    acceptance: [
      "Every session cookie's Set-Cookie includes HttpOnly and Secure.",
      "SameSite is set (Lax or Strict unless a cross-site flow requires None).",
    ],
    testing: [
      "Inspect Set-Cookie headers on login and confirm the flags.",
    ],
    relevant: (i) => usesAuth(i),
  },
  {
    id: "hardcoded-api-keys",
    category: "security",
    title: "API keys or secrets hardcoded in the codebase",
    severity: "critical",
    difficulty: "quick",
    aiPattern: true,
    files: ["lib/**/*.ts", "app/api/**/route.ts", ".env.example"],
    why: "AI tools paste keys inline to make demos work, and those keys ship to the repo and sometimes the client bundle. A leaked key means anyone can spend your API budget or read your data. This is the most common critical finding in AI-built apps.",
    fix: "Move every secret to environment variables, rotate any key that was ever committed (treat it as leaked), and add a secret scanner to CI. Never expose secrets via NEXT_PUBLIC_*.",
    problem:
      "Secret keys (AI providers, database, payment) appear as string literals in source files or public env vars, exposing them via the repo and/or the client bundle.",
    behavior:
      "All secrets load from server-side environment variables; previously committed keys are rotated; the client bundle contains no secret material.",
    acceptance: [
      "No secret-shaped literals (sk-, key=, tokens) exist in the repo.",
      "Every previously committed key has been rotated at the provider.",
      "The built client bundle contains no secret values (verified by search).",
      "A .env.example documents each required variable without real values.",
    ],
    testing: [
      "Run a secret scanner (or grep for sk-/api_key/token) over the repo and git history.",
      "Build for production and search the output bundle for secret fragments.",
    ],
    constraints: [
      "Rotate keys at the provider before removing them from code, so nothing breaks mid-fix.",
    ],
    relevant: (i) =>
      i.risk.usesAiApis || envMissing(i, "secrets-in-env") || !!i.repoUrl,
    certain: (i) => envMissing(i, "secrets-in-env") && i.risk.usesAiApis,
    likelihood: 0.5,
  },
  {
    id: "ai-key-in-client",
    category: "security",
    title: "AI API calls made directly from the browser",
    severity: "critical",
    difficulty: "moderate",
    files: ["components/**/*.tsx", "app/api/ai/route.ts"],
    why: "Calling OpenAI/Anthropic-style APIs from client code necessarily ships the key to every visitor. Anyone can extract it from the network tab and drain your account within hours of launch.",
    fix: "Proxy all AI calls through a server route that holds the key, adds per-user rate limits, and validates inputs before forwarding.",
    problem:
      "The frontend calls AI provider APIs directly, which requires embedding the provider key in client-visible code or requests.",
    behavior:
      "All AI provider traffic flows through an authenticated server endpoint; the key exists only server-side; per-user limits protect the budget.",
    acceptance: [
      "No AI provider hostname appears in client-side network requests.",
      "The provider key is absent from the client bundle.",
      "The proxy endpoint enforces auth and rate limits.",
    ],
    testing: [
      "Open the network tab, use every AI feature, and inspect request targets.",
      "Search the production bundle for the provider key prefix.",
    ],
    relevant: (i) => i.risk.usesAiApis,
    likelihood: 0.5,
  },
  {
    id: "unrestricted-file-upload",
    category: "security",
    title: "File uploads lack type and size restrictions",
    severity: "critical",
    difficulty: "moderate",
    aiPattern: true,
    flow: "file-upload",
    files: ["app/api/upload/route.ts", "components/**/*Upload*"],
    why: "Generated upload handlers accept anything. Unbounded uploads fill your storage and budget; unvalidated types let attackers host malware or executable content under your domain.",
    fix: "Enforce an allowlist of MIME types (verified server-side, not by extension), a hard size cap, randomized storage names, and private-by-default storage access.",
    problem:
      "The upload endpoint accepts any file type and size, trusts the client-declared MIME type, and stores files under predictable names.",
    behavior:
      "Uploads are validated server-side against an allowlist and size cap, stored under random names outside the web root (or in object storage), and served with safe content types.",
    acceptance: [
      "Disallowed types and oversized files are rejected with clear errors.",
      "Validation inspects file content server-side, not just the extension.",
      "Stored files are not directly executable and use unguessable names.",
    ],
    testing: [
      "Upload an oversized file, a renamed executable, and an SVG with a script tag — all should be rejected or neutralized.",
      "Confirm legitimate types still upload and render.",
    ],
    relevant: (i) => i.risk.uploadsFiles || has(i, "file-upload"),
    likelihood: 0.6,
  },
  {
    id: "missing-security-headers",
    category: "security",
    title: "Standard security headers are missing",
    severity: "warning",
    difficulty: "quick",
    files: ["next.config.ts", "middleware.ts"],
    why: "Default deploys ship without CSP, frame, or content-type protections. Each missing header is a hardening layer you get almost for free — and their absence shows up in any client's security scan.",
    fix: "Add a baseline header set (Content-Security-Policy, X-Frame-Options/frame-ancestors, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) via framework config.",
    problem:
      "Responses lack baseline security headers, leaving the app easier to frame, sniff, or script-inject than it needs to be.",
    behavior:
      "All responses carry a sensible baseline header set, with a CSP that fits the app's actual asset sources.",
    acceptance: [
      "Responses include CSP, X-Content-Type-Options, Referrer-Policy, and frame protections.",
      "The CSP does not break existing pages (verified page by page).",
    ],
    testing: [
      "Check response headers with curl -I on key routes.",
      "Run the site through a headers scanner (e.g. securityheaders.com) after deploy.",
    ],
    relevant: (i) => isLive(i) || i.risk.isClientFacing,
    likelihood: 0.6,
  },

  // ─────────────────────────── Privacy & data handling ─────────────────────────
  {
    id: "no-privacy-policy",
    category: "privacy",
    title: "Collects personal data with no privacy policy",
    severity: "critical",
    difficulty: "quick",
    aiPattern: true,
    files: ["app/privacy/page.tsx", "components/**/Footer*"],
    why: "Collecting emails or personal data without a privacy policy violates GDPR/CCPA-style rules and most API providers' terms — and payment/auth providers can suspend accounts over it. It is also the first thing a diligent client checks.",
    fix: "Publish a privacy policy that truthfully describes what you collect, why, where it is stored, and how users can request deletion. Link it from the footer and signup.",
    problem:
      "The app collects personal data (accounts, emails, analytics) but has no published privacy policy describing collection, storage, and deletion.",
    behavior:
      "A truthful privacy policy page exists, is linked from the footer and data-collection points, and matches what the app actually does with data.",
    acceptance: [
      "A /privacy route exists with real, app-specific content (no template filler).",
      "The footer and signup flow link to it.",
      "The policy names actual data categories, storage providers, and a deletion contact.",
    ],
    testing: [
      "Read the policy against the app's real data flows and remove any mismatch.",
    ],
    relevant: (i) => i.risk.collectsUserData || i.risk.storesCustomerData,
    likelihood: 0.55,
  },
  {
    id: "no-data-deletion-path",
    category: "privacy",
    title: "No way for users to delete their data",
    severity: "warning",
    difficulty: "moderate",
    files: ["app/settings/**", "app/api/account/route.ts"],
    why: "Stored customer data without a deletion path breaks privacy-law expectations and turns every deletion request into manual database surgery. Deletion requests will arrive — the only question is whether handling them is a button or an incident.",
    fix: "Add an account-deletion action that removes or anonymizes the user's data across all tables and third-party services, with a confirmation step.",
    problem:
      "There is no self-service or documented path for a user to have their account and stored data deleted.",
    behavior:
      "Users can request account deletion from settings; the operation removes or anonymizes their data everywhere it lives and confirms completion.",
    acceptance: [
      "A deletion action exists behind a confirmation dialog.",
      "Deletion covers all user-linked tables and third-party stores.",
      "The user receives confirmation when deletion completes.",
    ],
    testing: [
      "Delete a test account and query every table for orphaned personal data.",
    ],
    relevant: (i) => i.risk.storesCustomerData,
    likelihood: 0.6,
  },
  {
    id: "no-email-consent",
    category: "privacy",
    title: "Emails sent without consent or unsubscribe",
    severity: "warning",
    difficulty: "quick",
    files: ["lib/email.ts", "emails/**"],
    why: "Sending marketing-adjacent email without consent records or an unsubscribe link violates CAN-SPAM/GDPR norms and gets your domain blacklisted — which then breaks your transactional email too.",
    fix: "Separate transactional from marketing mail, add a working unsubscribe link and suppression list, and record consent at collection time.",
    problem:
      "Outbound email lacks unsubscribe handling and consent records, mixing marketing content into transactional sends.",
    behavior:
      "Marketing email requires recorded consent and honors a working unsubscribe; transactional email is limited to genuinely transactional content.",
    acceptance: [
      "Every non-transactional email contains a working unsubscribe link.",
      "Unsubscribed addresses are suppressed automatically.",
    ],
    testing: [
      "Trigger each email type to a test inbox and use the unsubscribe link.",
    ],
    relevant: (i) => i.risk.sendsEmails,
    likelihood: 0.5,
  },

  // ─────────────────────────────────── SEO ────────────────────────────────────
  {
    id: "broken-metadata",
    category: "seo",
    title: "Broken canonical URLs and page metadata",
    severity: "warning",
    difficulty: "quick",
    aiPattern: true,
    files: ["app/layout.tsx", "app/**/page.tsx"],
    why: "Generated apps ship with 'Create Next App' titles, localhost canonicals, and duplicated descriptions. Search engines index the mistake, and every shared link previews as an unfinished template.",
    fix: "Set real titles and descriptions per route, a correct canonical pointing at the production domain, and remove any localhost or template references.",
    problem:
      "Pages carry template-default titles/descriptions and canonical tags pointing at localhost or the wrong domain, hurting indexing and link previews.",
    behavior:
      "Every indexable page has a unique, accurate title and description and a canonical URL on the production domain.",
    acceptance: [
      "No page shows framework-template metadata.",
      "Canonicals resolve to the production domain on every route.",
      "Titles are unique per route and under ~60 characters.",
    ],
    testing: [
      "View source on each route and inspect title, description, and canonical.",
      "Paste key URLs into a link-preview debugger.",
    ],
    relevant: (i) => i.risk.isClientFacing || i.appType !== "internal-tool",
    likelihood: 0.55,
  },
  {
    id: "missing-social-cards",
    category: "seo",
    title: "Missing Open Graph and social cards",
    severity: "warning",
    difficulty: "quick",
    files: ["app/layout.tsx", "public/og-image.png"],
    why: "Launch day is share day. Without OG tags, every tweet, DM, and Product Hunt link renders as a bare URL — you pay the reach cost precisely when reach matters most.",
    fix: "Add Open Graph and Twitter card metadata with a designed 1200×630 share image, and verify with the platform preview debuggers.",
    problem:
      "Pages lack Open Graph/Twitter metadata and a share image, so shared links render without preview cards.",
    behavior:
      "Key pages emit complete OG/Twitter tags with a branded share image and correct absolute URLs.",
    acceptance: [
      "Link previews render title, description, and image on major platforms.",
      "The OG image is 1200×630 and loads over the production domain.",
    ],
    testing: [
      "Run the homepage and key pages through platform card validators.",
    ],
    relevant: (i) => i.risk.isClientFacing && i.appType !== "internal-tool",
    likelihood: 0.5,
  },
  {
    id: "no-sitemap-robots",
    category: "seo",
    title: "No sitemap or robots.txt",
    severity: "warning",
    difficulty: "quick",
    files: ["app/sitemap.ts", "app/robots.ts"],
    why: "Without a sitemap and robots file, indexing is slower and staging environments risk getting indexed instead of production. Two tiny files close both gaps.",
    fix: "Generate sitemap.xml and robots.txt from the framework's built-in conventions, and disallow indexing on non-production deployments.",
    problem:
      "The site exposes no sitemap.xml or robots.txt, slowing discovery and leaving preview deployments indexable.",
    behavior:
      "Production serves an accurate sitemap and permissive robots.txt; preview/staging deploys send noindex.",
    acceptance: [
      "/sitemap.xml lists all public routes; /robots.txt references it.",
      "Preview deployments respond with noindex headers or robots disallow.",
    ],
    testing: [
      "Fetch both files on production and on a preview deploy and compare.",
    ],
    relevant: (i) =>
      (i.appType === "landing-page" || i.appType === "client-website" || i.risk.isClientFacing),
    likelihood: 0.5,
  },

  // ───────────────────────────── Performance basics ────────────────────────────
  {
    id: "unoptimized-images",
    category: "performance",
    title: "Images are unoptimized and oversized",
    severity: "warning",
    difficulty: "quick",
    files: ["app/**/page.tsx", "components/**/*.tsx", "public/**"],
    why: "Raw multi-megabyte hero images are the most common cause of slow AI-built landing pages. Load time is conversion: every extra second of LCP measurably costs signups.",
    fix: "Route images through the framework's image component with explicit dimensions, modern formats, and priority hints for above-the-fold media.",
    problem:
      "Large raw images ship without resizing, modern formats, or lazy loading, inflating page weight and LCP.",
    behavior:
      "All significant images are served responsive, compressed, and correctly sized, with above-the-fold images prioritized and the rest lazy-loaded.",
    acceptance: [
      "No image transfers at more than ~2x its rendered size.",
      "LCP on the homepage is under 2.5s on a mid-tier connection.",
    ],
    testing: [
      "Run Lighthouse on the homepage and heaviest routes.",
      "Check the network tab for image transfer sizes on first load.",
    ],
    relevant: () => true,
    likelihood: 0.5,
  },
  {
    id: "heavy-client-bundle",
    category: "performance",
    title: "Client bundle is heavier than it needs to be",
    severity: "warning",
    difficulty: "moderate",
    files: ["app/**/page.tsx", "package.json"],
    why: "AI assistants import entire libraries for single functions and mark whole pages as client components. The result is a slow first load that undermines the 'polished product' impression the UI is trying to make.",
    fix: "Analyze the bundle, replace heavyweight single-use dependencies, keep server components server-side, and dynamically import rarely-used heavy widgets.",
    problem:
      "The client JavaScript bundle includes whole libraries used once and components that never needed to run client-side, slowing first load.",
    behavior:
      "First-load JS drops to a reasonable budget; heavy widgets load on demand; server-renderable components stay on the server.",
    acceptance: [
      "First-load JS is within the framework's recommended budget for key routes.",
      "No dependency is imported wholesale for one utility function.",
    ],
    testing: [
      "Run the bundle analyzer before and after and compare route sizes.",
    ],
    relevant: (i) => i.appType !== "landing-page",
    likelihood: 0.45,
  },
  {
    id: "no-caching-strategy",
    category: "performance",
    title: "No caching strategy for data or assets",
    severity: "warning",
    difficulty: "moderate",
    files: ["next.config.ts", "app/api/**/route.ts"],
    why: "Every page view refetching everything makes the app feel sluggish and multiplies database load. Sensible cache headers and revalidation are cheap wins generated code never includes.",
    fix: "Set cache lifetimes for static assets, add revalidation for rarely-changing data, and cache expensive queries with explicit invalidation on writes.",
    problem:
      "All data is refetched on every request and static assets lack long-lived cache headers, adding avoidable latency and load.",
    behavior:
      "Static assets cache immutably; slow-changing data uses revalidation; hot queries are cached with invalidation tied to writes.",
    acceptance: [
      "Static assets return long-lived cache headers.",
      "Repeat page views issue measurably fewer duplicate queries.",
    ],
    testing: [
      "Inspect cache headers in the network tab across two visits.",
    ],
    relevant: (i) => isLive(i),
    likelihood: 0.4,
  },

  // ──────────────────────────── Accessibility basics ───────────────────────────
  {
    id: "missing-html-lang",
    category: "accessibility",
    title: "Document is missing a lang attribute",
    severity: "warning",
    difficulty: "quick",
    files: ["app/layout.tsx", "index.html"],
    why: "Without a lang attribute on <html>, screen readers can't choose the correct pronunciation rules and browser translation is less reliable. It's a one-line fix that automated accessibility checks always flag.",
    fix: "Set the language on the root element (e.g. <html lang=\"en\">).",
    problem:
      "The root <html> element has no lang attribute, degrading screen-reader pronunciation and translation.",
    behavior: "The <html> element declares the page's primary language.",
    acceptance: ["The <html> element has a valid lang attribute."],
    testing: ["Run an automated a11y check and confirm the lang rule passes."],
    relevant: () => true,
  },
  {
    id: "images-missing-alt",
    category: "accessibility",
    title: "Images are missing alt text",
    severity: "warning",
    difficulty: "quick",
    files: ["components/**/*.tsx", "app/**/*.tsx"],
    why: "Content images without alt attributes are invisible to screen-reader users and show nothing when they fail to load. It's a core accessibility requirement and a common gap in generated markup.",
    fix: "Give every content image a descriptive alt attribute; mark purely decorative images with an empty alt (alt=\"\").",
    problem:
      "One or more content images render without an alt attribute, making them inaccessible to assistive technology.",
    behavior:
      "Every content image has descriptive alt text; decorative images use empty alt.",
    acceptance: [
      "No content <img> is missing an alt attribute.",
      "Decorative images use alt=\"\" so they're skipped by screen readers.",
    ],
    testing: ["Run an automated a11y check for image-alt violations."],
    relevant: () => true,
  },
  {
    id: "missing-form-labels",
    category: "accessibility",
    title: "Form fields are missing accessible labels",
    severity: "warning",
    difficulty: "quick",
    files: ["components/**/*Form*", "components/ui/input.tsx"],
    why: "Placeholder-only inputs are invisible to screen readers and disappear the moment users type. This locks out assistive-tech users and fails the accessibility bar many client contracts require.",
    fix: "Give every input a programmatically associated label, keep placeholders as hints only, and link error text with aria-describedby.",
    problem:
      "Inputs rely on placeholders instead of labels, so assistive technology cannot announce fields and sighted users lose context while typing.",
    behavior:
      "Every form control has a visible associated label; errors are linked via aria-describedby; placeholders carry only supplemental hints.",
    acceptance: [
      "Every input has a label linked by for/id or wrapping.",
      "Automated a11y checks report zero label violations.",
    ],
    testing: [
      "Run axe (or Lighthouse a11y) on every form screen.",
      "Navigate each form with a screen reader.",
    ],
    relevant: (i) => hasForms(i) || i.appType !== "landing-page",
    likelihood: 0.55,
  },
  {
    id: "low-contrast-text",
    category: "accessibility",
    title: "Text contrast falls below WCAG AA",
    severity: "warning",
    difficulty: "quick",
    files: ["app/globals.css", "tailwind.config.*"],
    why: "AI-picked palettes love light grey on white. Sub-AA contrast makes secondary text unreadable for a meaningful share of users — and it is one of the first automated checks clients run.",
    fix: "Audit text/background pairs against WCAG AA (4.5:1 body, 3:1 large text) and adjust the offending tokens once, at the theme level.",
    problem:
      "Several text styles (muted copy, placeholders, badges) render below WCAG AA contrast against their backgrounds.",
    behavior:
      "All text meets AA contrast in both themes; fixes are made in shared tokens so the change applies everywhere.",
    acceptance: [
      "Automated contrast checks pass AA on every route.",
      "Fixes were applied at token level, not per-component overrides.",
    ],
    testing: [
      "Run Lighthouse/axe contrast audits across routes in both color modes.",
    ],
    relevant: () => true,
    likelihood: 0.45,
  },
  {
    id: "keyboard-navigation-gaps",
    category: "accessibility",
    title: "Interactive elements unreachable by keyboard",
    severity: "warning",
    difficulty: "moderate",
    files: ["components/**/*.tsx"],
    why: "Clickable divs and focus-trapping modals generated by AI break keyboard operation entirely. Users who cannot use a mouse simply cannot use the product.",
    fix: "Replace clickable non-semantic elements with buttons/links, ensure a visible focus ring, and make dialogs trap and restore focus correctly.",
    problem:
      "Some interactive elements are non-focusable divs, focus indicators are suppressed, and modals do not manage focus, breaking keyboard-only use.",
    behavior:
      "Every action is reachable and operable by keyboard in a logical order with a visible focus indicator; dialogs trap focus and restore it on close.",
    acceptance: [
      "Full keyboard traversal reaches every interactive element.",
      "Focus is always visible and never trapped outside dialogs.",
    ],
    testing: [
      "Unplug the mouse and complete each core flow with the keyboard alone.",
    ],
    relevant: () => true,
    likelihood: 0.45,
  },

  // ──────────────────────────── Deployment & config ────────────────────────────
  {
    id: "env-vars-incomplete",
    category: "deployment",
    title: "Environment configuration is incomplete",
    severity: "critical",
    difficulty: "quick",
    files: [".env.example", "next.config.ts"],
    why: "Unchecked items on the environment checklist are the classic launch-day failure: the app works locally, then crashes in production because a variable was never set on the host, or a committed .env leaks secrets.",
    fix: "Work through the environment checklist: document every variable in .env.example, set them on the host, keep .env gitignored, and separate prod keys from dev.",
    problem:
      "Multiple environment fundamentals are unconfirmed (documented variables, host configuration, gitignored .env files, prod/dev key separation), risking launch-day config failures.",
    behavior:
      "Every required variable is documented, set per environment on the hosting provider, absent from git, and validated at boot with a clear failure message.",
    acceptance: [
      ".env.example lists every variable the app reads.",
      "Boot fails fast with a named-variable error when one is missing.",
      "git history contains no committed .env files.",
    ],
    testing: [
      "Deploy to a clean environment using only .env.example as a guide.",
      "Remove one variable and confirm the boot-time error names it.",
    ],
    relevant: (i) => i.stack.envChecklist.length < 4,
    certain: (i) => i.stack.envChecklist.length < 3,
    likelihood: 0.6,
  },
  {
    id: "no-monitoring",
    category: "deployment",
    title: "No error tracking or uptime monitoring",
    severity: "warning",
    difficulty: "quick",
    files: ["app/layout.tsx", "next.config.ts"],
    why: "Without monitoring, your users are your alerting system. The first you hear of a production crash is an angry email — hours or days after the revenue stopped.",
    fix: "Wire an error tracker (e.g. Sentry) into client and server, add an uptime check on the key routes, and route alerts somewhere you actually look.",
    problem:
      "Production has no error tracking or uptime monitoring, so failures are invisible until users report them.",
    behavior:
      "Client and server errors report to a tracker with release tagging; an uptime monitor alerts on downtime of key routes.",
    acceptance: [
      "A thrown test error appears in the tracker within a minute.",
      "Uptime alerts reach a channel someone reads.",
    ],
    testing: [
      "Throw a deliberate error in staging and watch it arrive in the tracker.",
    ],
    relevant: (i) => isLive(i),
    certain: (i) => isLive(i) && envMissing(i, "error-tracking"),
    likelihood: 0.5,
  },
  {
    id: "no-rollback-plan",
    category: "deployment",
    title: "No rollback plan or database backups",
    severity: "warning",
    difficulty: "moderate",
    aiPattern: true,
    files: ["README.md", "package.json"],
    why: "AI-assisted teams ship fast and forward-only. When a bad deploy or migration lands, having no tested rollback or backups turns a five-minute incident into a lost-data event.",
    fix: "Enable automated database backups, document the deploy-rollback procedure for your host, and rehearse restoring a backup once before launch.",
    problem:
      "There is no documented way to roll back a bad deploy and no verified database backup/restore path.",
    behavior:
      "Deploys can be reverted to the previous version in minutes; backups run automatically and a restore has been rehearsed.",
    acceptance: [
      "A rollback procedure is documented and has been executed once.",
      "Backups run on schedule and a test restore succeeded.",
    ],
    testing: [
      "Perform a rollback on staging; restore yesterday's backup into a scratch database.",
    ],
    relevant: (i) => isLive(i) || i.launchStage === "client-review",
    certain: (i) => isLive(i) && envMissing(i, "backups"),
    likelihood: 0.55,
  },

  // ────────────────────────────── Maintainability ──────────────────────────────
  {
    id: "no-test-coverage",
    category: "maintainability",
    title: "No automated tests on critical paths",
    severity: "warning",
    difficulty: "involved",
    aiPattern: true,
    files: ["package.json", "tests/**", "e2e/**"],
    why: "With zero tests, every future AI editing session can silently break signup or checkout, and you will find out from users. A handful of end-to-end tests on the money paths is the cheapest insurance an AI-built app can buy.",
    fix: "Add a small end-to-end suite (e.g. Playwright) covering signup, login, and the primary paid/core action, and run it on every push in CI.",
    problem:
      "The repository has no automated tests, so regressions in core flows ship undetected — especially risky when changes are AI-generated.",
    behavior:
      "A minimal e2e suite exercises the critical flows on every push, failing CI before a broken build can deploy.",
    acceptance: [
      "E2e tests cover signup/login and the core value action.",
      "CI runs the suite on every push and blocks failing deploys.",
    ],
    testing: [
      "Intentionally break the login handler on a branch and confirm CI fails.",
    ],
    relevant: () => true,
    likelihood: 0.7,
  },
  {
    id: "hallucinated-references",
    category: "ai-risk",
    title: "Code references components or APIs that don't exist",
    severity: "warning",
    difficulty: "moderate",
    aiPattern: true,
    files: ["app/**/*.tsx", "lib/**/*.ts"],
    why: "AI models hallucinate imports, props, and endpoints that were never created. Some fail at build time; the sneaky ones fail only at runtime on the routes you didn't click during the demo.",
    fix: "Enable strict TypeScript and full builds in CI, click through every route, and remove or implement each dangling reference.",
    problem:
      "Some modules import components, call endpoints, or use props that were never implemented — surviving until a user hits the affected route at runtime.",
    behavior:
      "Every import, route call, and prop contract resolves to real implementations; strict type checking and CI builds prevent recurrence.",
    acceptance: [
      "The production build passes with strict TypeScript settings.",
      "Every route renders without console errors about missing modules or 404 API calls.",
    ],
    testing: [
      "Run a strict typecheck and production build in CI.",
      "Visit every route with the console open and log 404s from the network tab.",
    ],
    relevant: () => true,
    likelihood: 0.4,
  },
  {
    id: "known-issues-untriaged",
    category: "maintainability",
    title: "Known issues are documented but untriaged",
    severity: "warning",
    difficulty: "quick",
    files: ["README.md"],
    why: "You already know about these problems — which means a launch decision is being made with acknowledged defects that have no owner, severity, or fix date attached.",
    fix: "Triage each known issue: assign a severity, decide fix-before-launch vs. accept-and-monitor, and record the decision where the team can see it.",
    problem:
      "The team has a list of known issues with no severity triage or explicit launch decision attached to each item.",
    behavior:
      "Every known issue is classified (blocker / post-launch / accepted) with an owner, and blockers are resolved before launch.",
    acceptance: [
      "Each known issue has a recorded severity and decision.",
      "No item classified as a blocker remains open at launch.",
    ],
    testing: [
      "Review the triage list against this audit's blocker list for conflicts.",
    ],
    relevant: (i) => i.stack.knownIssues.trim().length > 0,
    certain: (i) => i.stack.knownIssues.trim().length > 0,
  },
];

export const RULES_BY_ID: Record<string, Rule> = Object.fromEntries(
  RULES.map((r) => [r.id, r])
);

/** The 21 canonical AI-built-app patterns ShipProof screens for. */
export const AI_PATTERN_RULES = RULES.filter((r) => r.aiPattern);
