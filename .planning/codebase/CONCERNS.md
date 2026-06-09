# Codebase Concerns

**Analysis Date:** 2026-06-08

## Tech Debt

**Excessive Inline Styles (Critical):**
- Issue: Nearly all components use inline `style={{...}}` objects instead of CSS classes, CSS modules, or styled-components. This creates massive style duplication, makes maintenance extremely difficult, and prevents proper caching/minification of styles.
- Files: `src/pages/DistributionHistory.tsx` (1426 lines), `src/pages/FieldMode.tsx` (982 lines), `src/pages/Pastures.tsx` (889 lines), `src/pages/Herd.tsx` (743 lines), `src/components/transfers/AllocationModal.tsx` (474 lines), `src/components/transfers/TransferApprovals.tsx` (596 lines), and virtually every component
- Impact: The codebase has grown to 17,000+ lines of TypeScript/React with no separation of styles. Style objects are recreated on every render, degrading performance. DRY violations are severe — identical patterns (card styles, button styles, header styles) are duplicated hundreds of times.
- Fix approach: Create a shared `src/styles/` directory with CSS custom property definitions or adopt CSS modules. Extract common style patterns into reusable style objects or a utility like `styled-components` or `tailwindcss`.

**Over-Sized Page Components (High):**
- Issue: Page components have grown monolithic, handling too many concerns in single files. `DistributionHistory.tsx` at 1426 lines handles data fetching, filtering, PDF generation, Excel export, and rendering. `FieldMode.tsx` at 982 lines manages offline caching, GPS, fulfillment forms, and route logic.
- Files: `src/pages/DistributionHistory.tsx`, `src/pages/FieldMode.tsx`, `src/pages/Pastures.tsx`, `src/pages/Herd.tsx`, `src/pages/Dashboard.tsx`
- Impact: These files are extremely difficult to understand, test, and modify. Cognitive load is high, and bug risk increases with file size. The TransferHistory page at 614 lines and PastureImportacaoPage at 607 lines follow the same pattern.
- Fix approach: Extract PDF generation into `src/utils/pdfReport.ts`, Excel export into `src/utils/excelExport.ts` (partially done), data fetching hooks, and rendering sub-components. Each page should be a thin orchestrator that composes smaller, focused components.

**Dual Sync Systems Without Clear Boundaries (Medium):**
- Issue: There are two separate offline sync systems — `src/lib/offlineSync.ts` for distributions and `src/services/syncService.ts` for transfers — with different retry strategies, queue management, and event naming conventions. This creates confusion about which system handles what.
- Files: `src/lib/offlineSync.ts` (372 lines, MAX_RETRIES=5, BASE_RETRY_DELAY_MS=30000), `src/services/syncService.ts` (177 lines, MAX_QUEUE_SIZE=100, different retry backoff)
- Impact: Two competing implementations means bugs may be fixed in one but not the other. The duplicate logic violates DRY and makes it unclear where to add new offline-capable features.
- Fix approach: Unify into a single `SyncManager` class or module that handles queue management, retry logic, and status events. Both distribution and transfer queues would use the same underlying mechanism.

**Pervasive `any` Type Usage (Medium):**
- Issue: TypeScript `any` type is used 110+ times throughout the codebase, defeating the purpose of TypeScript. Key examples: `useOfflineData<any>`, `profile as any`, `pastures: any[]`, `lots: any[]`, catch blocks using `err: any`.
- Files: `src/App.tsx` (4 uses), `src/pages/DistributionHistory.tsx` (15+ uses), `src/pages/FieldMode.tsx` (5 uses), `src/pages/PastureImportacaoPage.tsx` (10+ uses), `src/components/PastureMap.tsx` (15+ uses)
- Impact: Runtime type errors go undetected. Refactoring becomes risky because the compiler cannot verify type safety. IDE autocompletion and documentation are degraded.
- Fix approach: Replace `any` with proper types. Define interfaces for Supabase query results, GeoJSON data, and component props. Use `unknown` for catch blocks and narrow with type guards.

**`@ts-ignore` Suppressions (Low):**
- Issue: Two `@ts-ignore` comments in `src/lib/offlineCache.ts` suppress type checking for dynamic metadata keys, indicating a type modeling gap.
- Files: `src/lib/offlineCache.ts` lines 74, 110
- Impact: Type safety is compromised in the cache metadata management code. If the metadata shape changes, errors won't be caught at compile time.
- Fix approach: Use a typed index signature or `Record<string, CacheEntry>` for the metadata object instead of the `CacheMetadata` interface.

## Known Bugs

**Stale Data on Retroactive Mode Toggle (Medium):**
- Symptoms: When toggling retroactive mode in FieldMode, the `completedLotIds` may not refresh immediately because the `useEffect` dependency includes `isRetroactive` and `retroactiveDate` but the date state may lag behind.
- Files: `src/pages/FieldMode.tsx` lines 112-118
- Trigger: Rapidly toggling retroactive mode and selecting different dates
- Workaround: Manually refresh by navigating away and back to the page.

**FieldMode Form State Not Reset After Save (Low):**
- Symptoms: After saving a fulfillment, `cochoQuality`, `hasReservoir`, and other form states may retain stale values if `resetForm()` is called but `selectedLot` is still set, leading to confusing pre-populated fields.
- Files: `src/pages/FieldMode.tsx` lines 238-245, 254-280
- Trigger: Save a fulfillment, then select a different lot
- Workaround: Manually clear all form fields.

## Security Considerations

**Invite Link via URL Parameter (High):**
- Risk: Invitation links use a simple UUID farm ID as the invite code (`/signup?invite=${farm.id}`). Anyone who discovers or brute-forces a farm UUID can create a cowboy account and access farm data.
- Files: `src/pages/Signup.tsx` lines 19-47, `src/pages/Users.tsx` lines 51-61
- Current mitigation: RLS policies enforce data access restrictions, so a cowboy can only see data for their retiros.
- Recommendations: Generate cryptographically random invite tokens with expiration dates. Store invite tokens in a dedicated `invites` table with `expires_at` and `max_uses` columns. Invalidate after signup.

**No Rate Limiting on Client-Side Auth (Medium):**
- Risk: Login and signup forms have no rate limiting or account lockout mechanisms on the client side, making them vulnerable to credential stuffing.
- Files: `src/pages/Login.tsx`, `src/pages/Signup.tsx`
- Current mitigation: Supabase Auth may have server-side rate limiting, but it's not configurable via the client SDK.
- Recommendations: Add client-side debounce on form submission (already partially done with `loading` state). Consider adding CAPTCHA or honeypot fields for signup.

**No Input Sanitization for User-Generated Content (Medium):**
- Risk: User inputs like `fullName`, `farmName`, `notes`, and `motivo` are sent directly to the database without sanitization. While Supabase/PostgreSQL prevents SQL injection, XSS could occur if data is rendered as HTML.
- Files: `src/pages/Signup.tsx`, `src/pages/FieldMode.tsx`, `src/components/transfers/TransferApprovals.tsx`
- Current mitigation: React's JSX rendering escapes HTML by default, preventing basic XSS. The `dangerouslySetInnerHTML` usages are for static `<style>` tags, not user content.
- Recommendations: Add server-side validation constraints (CHECK constraints, triggers) for field lengths and allowed characters. Sanitize on input for defense in depth.

**`dangerouslySetInnerHTML` in Transfer Components (Low):**
- Risk: Multiple transfer components use `dangerouslySetInnerHTML` for injecting dynamic `<style>` tags. While the content appears to be static CSS, this is still a code smell.
- Files: `src/components/transfers/PastoSelector.tsx:147`, `src/components/transfers/TransferApprovals.tsx:234`, `src/components/transfers/PastoCard.tsx:67`, `src/components/transfers/QuantityInput.tsx:130`, `src/components/transfers/AllocationModal.tsx:152`, `src/pages/ApprovalsPage.tsx:42`
- Current mitigation: The injected content is hardcoded CSS strings, not user input.
- Recommendations: Move these styles to a global CSS file, CSS modules, or use CSS-in-JS libraries that don't require `dangerouslySetInnerHTML`.

## Performance Bottlenecks

**Unbounded useOfflineData Fetches (High):**
- Problem: The `useOfflineData` hook fires network requests on every mount and on every dependency change. A page like DistributionHistory uses 8 separate `useOfflineData` calls, each potentially triggering a Supabase query. This creates 8 parallel network requests on page load.
- Files: `src/pages/DistributionHistory.tsx` lines 34-101 (8 hooks), `src/pages/Dashboard.tsx` lines 43-99 (4+ hooks), `src/pages/Pastures.tsx` lines 44-79 (4+ hooks)
- Cause: No request deduplication, no query batching, and each hook manages its own cache independently.
- Improvement path: Implement a shared data layer (e.g., React Query/TanStack Query) that deduplicates identical queries, provides automatic cache invalidation, and batches related data fetching. Alternatively, create a single `useFarmData` hook that fetches all farm data in one query.

**Large Bundle Size with Lazy Loading Gaps (Medium):**
- Problem: While `App.tsx` lazy-loads some pages (Supplements, Users, DistributionHistory, TransferHistory, ApprovalsPage), core pages like Dashboard, FieldMode, Pastures, and Herd are eagerly loaded. FieldMode alone is 982 lines with many dependencies.
- Files: `src/App.tsx` lines 15-30, `src/pages/FieldMode.tsx`
- Cause: Core pages are imported synchronously, blocking initial render.
- Improvement path: Lazy-load all route components, even core ones. Use `React.lazy()` with `Suspense` for Dashboard, FieldMode, Pastures, and Herd. The service worker already handles offline caching, so lazy loading is safe.

**PDF Generation in Main Thread (Medium):**
- Problem: PDF report generation (DistributionHistory) and delivery PDF generation (DeliverySchedule) run synchronously on the main thread, blocking UI during export. The DistributionHistory PDF is ~800 lines of jsPDF commands.
- Files: `src/pages/DistributionHistory.tsx` lines 227-1100, `src/utils/pdfGenerator.ts`
- Cause: jsPDF operations are CPU-intensive and not offloaded to a Web Worker.
- Improvement path: Move PDF generation to a Web Worker or use a streaming PDF library. For simpler cases, show a loading indicator and yield to the event loop periodically.

**Geolocation in FieldMode (Low):**
- Problem: FieldMode requests GPS coordinates for every distribution save, which can be slow on mobile devices and may fail in areas with poor GPS signal.
- Files: `src/pages/FieldMode.tsx` lines 278-280
- Cause: `navigator.geolocation.getCurrentPosition()` is a blocking one-shot request with no caching.
- Improvement path: Cache the last known position for a short window (e.g., 5 minutes). Allow saving without GPS if position is unavailable, with a flag to indicate missing coordinates.

## Fragile Areas

**Offline Sync Queue Integrity (High):**
- Files: `src/lib/offlineSync.ts`, `src/services/syncService.ts`
- Why fragile: The sync queues are stored in IndexedDB via `idb-keyval` with no transaction isolation. Concurrent writes from multiple tabs or service workers could corrupt the queue. The anti-duplication check in `addPendingDistribution` (10-second window) is race-condition-prone. The `forceSyncPendingData` function resets retry counts, which could re-attempt permanently failed items indefinitely.
- Safe modification: Always use `update()` (atomic read-modify-write) rather than `get()` + `set()` for queue operations. Add a `navigator.locks` check for cross-tab synchronization.
- Test coverage: No unit tests exist for offline sync logic.

**`useOfflineData` Hook Race Conditions (High):**
- Files: `src/hooks/useOfflineData.ts`
- Why fragile: The hook has two `useEffect` blocks that both call `fetchData()`. The first fires on dependency changes, and the second fires on mount when online. These can race, causing stale data to overwrite fresh data. The `dependencies` array in `useEffect` is not properly memoized (raw array reference).
- Safe modification: Always use a stale-while-revalidate pattern with proper abort controllers. Memoize the dependencies array.
- Test coverage: No unit tests for this hook.

**Profile Fetch Fallback Logic (Medium):**
- Files: `src/App.tsx` lines 107-152
- Why fragile: `fetchProfile` has a try/catch that attempts a fallback query if the first query fails (e.g., 403 on `retiro_capatazes` join). This masks permission errors and can lead to incomplete profiles being silently used. The `as any` casts hide type mismatches.
- Safe modification: Log the error clearly and show a user-facing error state rather than silently falling back. Use discriminated unions for profile states.
- Test coverage: No tests for authentication flow.

**PWA Service Worker Update Mechanism (Medium):**
- Files: `src/App.tsx` lines 88-104, `vite.config.ts` lines 11-113
- Why fragile: The app polls for SW updates every 15 minutes and uses `autoUpdate` registration type. However, the `PWAUpdateToast` component relies on `window.__pwaUpdateSW` which is not clearly defined in the visible codebase. If the SW update fails, users may be stuck on old cached versions.
- Safe modification: Ensure `window.__pwaUpdateSW` is properly wired to `registration.waiting?.postMessage({type: 'SKIP_WAITING'})`.
- Test coverage: E2E test exists at `tests/e2e/theme-switching.spec.ts` but doesn't test SW updates.

## Scaling Limits

**IndexedDB Storage Capacity (Medium):**
- Current capacity: Browsers typically allow 50% of available disk space for IndexedDB, but mobile Safari has a hard limit around 50-100MB.
- Limit: With 200 pending distributions at ~1KB each (200KB) plus cached farm data, the app should stay well within limits. However, if `MAX_QUEUE_SIZE` is increased or if cached data grows (e.g., large GeoJSON geometries), storage could be exhausted.
- Scaling path: Implement cache eviction policies (LRU). The `clearOfflineCache` function exists but is not called automatically when storage is low. Add automatic cleanup when `QuotaExceededError` is detected.

**Supabase Query Performance (Low):**
- Current capacity: The app uses `in` filters for retiro-based RLS, which can generate large `IN (...)` clauses if a foreman manages many retiros.
- Limit: PostgreSQL has a practical limit of ~10,000 parameters in an `IN` clause. This is unlikely to be hit with retiro counts, but the pattern of filtering pastures by retiro IDs could be slow with large datasets.
- Scaling path: Use a JOIN-based filter instead of `IN` clauses, or leverage PostgreSQL's `ANY` operator with arrays.

## Dependencies at Risk

**`xmldom` Package (Medium):**
- Risk: `xmldom` v0.6.0 is a dependency for KML/GeoJSON parsing in pasture import. This package has had security advisories in the past and the original `xmldom` is unmaintained.
- Impact: KML import functionality (`src/pages/PastureImportacaoPage.tsx`) depends on it for parsing KML files.
- Migration plan: Replace with `@xmldom/xmldom` (the actively maintained fork) or use the browser's native `DOMParser` API which supports KML/XML natively.

**`file-saver` Package (Low):**
- Risk: `file-saver` v2.0.5 is used for triggering file downloads. The package is largely unmaintained and modern browsers support the `download` attribute on `<a>` tags and the `showSaveFilePicker` API.
- Impact: File export (Excel, PDF) depends on it for saving files.
- Migration plan: Replace with native browser download APIs (`URL.createObjectURL` + `<a download>` pattern).

## Missing Critical Features

**No Error Reporting Service (High):**
- Problem: There is no error tracking service (Sentry, Bugsnag, etc.). Errors are logged to `console.error` but never aggregated or reported. The `ErrorBoundary` component only renders a fallback UI.
- Blocks: Production debugging and proactive issue detection. Users may encounter errors that are never reported.

**No Form Validation Library (Medium):**
- Problem: Form validation is done ad-hoc in each component with manual `if` checks. There is no centralized validation schema or form library (Zod, Yup, react-hook-form).
- Blocks: Consistent validation across forms, easy addition of new validation rules, and reliable error messaging.

**No API Response Caching Strategy (Medium):**
- Problem: The `useOfflineData` hook uses a simple 24-hour stale time. There is no ETag or Last-Modified-based conditional fetching, leading to unnecessary data transfer when data hasn't changed.
- Blocks: Bandwidth optimization for mobile users in field conditions.

**No Automated Database Backups Verification (Low):**
- Problem: The Supabase project relies on automatic backups, but there's no verification that backups are working or restorable. The 22 migration files suggest active schema evolution.
- Blocks: Disaster recovery confidence.

## Test Coverage Gaps

**Offline Sync Logic Untested:**
- What's not tested: `src/lib/offlineSync.ts` (372 lines), `src/services/syncService.ts` (177 lines), `src/lib/offlineCache.ts` (191 lines), `src/hooks/useOfflineData.ts` (118 lines) — the entire offline infrastructure
- Files: `src/lib/offlineSync.ts`, `src/services/syncService.ts`, `src/lib/offlineCache.ts`, `src/hooks/useOfflineData.ts`
- Risk: Offline sync is the most complex part of the application and the most likely source of data loss or corruption. Bugs in queue management, retry logic, or cache invalidation could silently lose user data.
- Priority: High

**Service Layer Untested:**
- What's not tested: `src/services/pastoService.ts` (145 lines), `src/services/transferService.ts` (310 lines)
- Files: `src/services/pastoService.ts`, `src/services/transferService.ts`
- Risk: Core business logic (transfers, pasture management) has no unit tests. RPC calls to Supabase functions could fail silently.
- Priority: High

**Page Components Untested:**
- What's not tested: All page components (DistributionHistory, FieldMode, Pastures, Herd, Dashboard, etc.)
- Files: `src/pages/*.tsx` (12 files, 7000+ lines total)
- Risk: UI regressions go undetected. Complex pages with multiple state interactions are especially vulnerable.
- Priority: Medium (E2E tests could cover critical paths)

**Validation Logic Partially Tested:**
- What's not tested: `src/utils/validation.ts` has comprehensive validation functions but no test file. Only theme-related tests exist.
- Files: `src/utils/validation.ts`
- Risk: Validation bugs could allow invalid data into the system.
- Priority: Medium

**Current Test Inventory:**
- `tests/unit/useTheme.test.tsx` — 209 lines, tests theme toggle/set/persist
- `tests/unit/logo.test.ts` — Tests Logo component rendering
- `tests/unit/contrast.test.ts` — Tests color contrast ratios
- `tests/integration/theme-persistence.test.tsx` — Tests theme persistence across sessions
- `tests/e2e/theme-switching.spec.ts` — Playwright E2E test for theme switching
- Only theme-related features have test coverage. All business logic, offline sync, and UI components are untested.

---

*Concerns audit: 2026-06-08*
