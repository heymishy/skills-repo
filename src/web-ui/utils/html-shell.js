'use strict';

const { getVersionInfo } = require('./version-info');
const { generateCsrfToken, csrfField } = require('../middleware/csrf'); // rcfc-s1 Task 4

// html-shell.js — shared HTML shell renderer and canonical XSS-escaping utility.
// Notion-calm design system inlined; consumed by every server-rendered route.
//
// Dark mode: [data-theme="dark"] on <html>. Anti-flash inline script in <head>
//   sets the attribute from localStorage before CSS renders; SHELL_JS wires the
//   toggle button and OS-preference listener at body end.
//
// Responsive: sidebar collapses to a fixed drawer at ≤768px, revealed by a
//   hamburger button added to the topbar. Overlay closes it on tap.
//
// Public API:
//   renderShell({ title, bodyContent, user, active, crumbs, headerActions, isAdmin, impersonation })
//   escHtml(str)
//
// d2: renderShell gained `impersonation` ({ active, targetLogin, targetTenantId,
// csrfToken }) -- when active, renders a persistent, undismissable banner as the
// FIRST element inside <body> (above the sidebar/main content), with an Exit
// impersonation control that POSTs to /api/admin/impersonate/exit. Rendered
// only here (never per-route) so a route handler that forwards this opt gets
// the banner "for free" -- see renderImpersonationBanner below.
//
// b2: renderShell/renderSidebar gained `isAdmin` (boolean, default false) to gate
// the account-level nav section's `adminOnly` entries (Admin credits). The account
// section (Settings, always; Admin credits, admin-only) relies on `.sw-nav-account`
// having `margin-top: auto` to sit pinned at the sidebar bottom next to the identity
// block -- this assumes at least one account-level NAV_ITEMS entry (Settings) is
// always present and unfiltered; if a future change ever makes the account section
// empty, `.sw-user`'s own bottom-pinning would need restoring alongside it.

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

// pan-s1: 'dashboard' (Home), 'journey' (Journeys), and 'skills' (Run a
// Skill) all removed as NAV_ITEMS rows. Products are now listed directly in
// the sidebar (renderSidebar's `products` param, rendered above this
// product-section loop) instead of behind a generic Home landing page --
// "See all products" (linking to /dashboard, unchanged) replaces Home's old
// role. Journeys duplicated each product's own List/Board view; Run a Skill
// let an operator launch any skill standalone, bypassing the journey/
// product structure entirely. None of the underlying routes (/dashboard,
// /journey, /skills) are deleted -- only these NAV_ITEMS entries. See
// artefacts/2026-07-30-product-aware-navigation/decisions.md.
const NAV_ITEMS = [
  { id: 'org-kanban', label: 'Org board',   href: '/org/kanban', icon: '▦' },
  // pmnv-s1: /admin/pods/manager (ep1-s1) shipped with no nav entry at all,
  // the same "API shipped, UI never wired" gap admin-credits/admin-mock-gateway
  // hit before it (see the account-section entries below) -- never fixed until
  // now. authGuard-only route (no requireAdmin), so this entry is NOT
  // adminOnly and lives in the main section (pods are tenant/org-wide, not
  // product-scoped) rather than the account-settings section below.
  { id: 'pod-manager', label: 'Pod Manager', href: '/admin/pods/manager', icon: '⬡' },
  // sptu-s1: /signals (ep2-s1) shipped with no nav entry at all -- the route
  // already passes active: 'signals' to renderShell (signals-panel.js:39),
  // anticipating this row. Same "API shipped, UI never wired" gap as
  // pod-manager/admin-mock-gateway before their own fix. authGuard-only
  // route (no requireAdmin), tenant/workspace-wide, so this lives in the
  // main section, not the account-settings section below.
  { id: 'signals', label: 'Signals', href: '/signals', icon: '◎' },
  // ep4-s2: /customer-journeys (ep4-s1) shipped with no nav entry at all --
  // same "API shipped, UI never wired" gap as pod-manager/signals before
  // their own fix. NOT /journeys -- that plain path is already owned by the
  // unrelated handleJourneys route (see decisions.md D8). A customer journey
  // can have product_id = null (confirmed by ep1-s1's own schema and
  // ep4-s1's own "No product" fallback), so this is a genuinely tenant-wide
  // feature -- matches the pod-manager/signals precedent exactly, not a
  // reversion of pan-s1's own removal of the OLD, product-duplicate
  // 'journey' nav row (see artefacts/2026-10-05-customer-journey-as-first-class/
  // test-plans/ep4-s2-test-plan.md for the full grounding).
  { id: 'journeys', label: 'Journeys', href: '/customer-journeys', icon: '⤳' },
  // gac-s2: the gates view (outer and inner loop diagram), one picture for the whole tenant.
  { id: 'gates', label: 'Gates', href: '/gates', icon: '<svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="3"/></svg>' },
  // b2: account-level items, rendered in a visually distinct bottom section by
  // renderSidebar (not the main product <nav> loop above) -- kept in this SAME
  // array, tagged `section: 'account'`, rather than a second untested array, so
  // AC3's dangling-link regression test automatically covers these hrefs too.
  // `adminOnly` items are additionally filtered by the caller-supplied `isAdmin`
  // flag at render time (see renderSidebar) -- gated the same way the /admin/credits
  // route itself is gated (requireAdmin's live role check), not a visual-only toggle.
  { id: 'settings',           label: 'Settings',           href: '/settings',            icon: '⚙', section: 'account' },
  { id: 'admin-credits',      label: 'Admin credits',      href: '/admin/credits',        icon: '◈', section: 'account', adminOnly: true },
  // alrf-s7: amgt-s1's mock-gateway toggle route (GET /admin/mock-gateway,
  // requireAdmin-gated) shipped with no nav entry at all, so it was only ever
  // reachable by typing the URL directly -- same "API shipped, UI never
  // wired" gap as admin-credits/the modules taxonomy CRUD had before their
  // own fix-forward nav additions.
  { id: 'admin-mock-gateway', label: 'Mock LLM gateway',  href: '/admin/mock-gateway',  icon: '◧', section: 'account', adminOnly: true }
];

// pan-s1: replaces the old renderHomeViewToggle (previously attached to a
// "Home" NAV_ITEMS row that no longer exists). /dashboard?view=board is
// still a query-param variant of /dashboard, not a separate route -- the
// List/Board toggle now lives next to "See all products" instead, which is
// the only remaining route into /dashboard. Preserves the pre-existing
// ability to reach the tenant-wide kanban board via the UI (previously the
// sidebar's Home toggle was the ONLY way to reach it -- confirmed
// _renderProductDashboard's own page body has no such toggle).
function renderSeeAllProductsRow(active) {
  return [
    '<a href="/products" class="sw-see-all-products' + (active === 'products' ? ' sw-see-all-products--active" aria-current="page' : '') + '">See all products →</a>',
    '<div class="sw-nav-subrow" role="group" aria-label="All-products view">',
      '<a href="/dashboard" class="sw-nav-subitem">List</a>',
      '<a href="/dashboard?view=board" class="sw-nav-subitem">Board</a>',
    '</div>'
  ].join('');
}

/**
 * pan-s1: renders one product row in the sidebar's live Products list.
 * @param {{productId: string, name: string, journeyCount: number}} product
 * @param {string} [activeProductId]
 */
function _renderProductNavItem(product, activeProductId) {
  const isActive = product.productId === activeProductId;
  return [
    '<a href="/products/' + encodeURIComponent(product.productId) + '"',
    ' class="sw-product-nav-item' + (isActive ? ' sw-product-nav-item--active' : '') + '">',
    '<span class="sw-product-dot"></span>',
    '<span class="sw-product-name">' + escHtml(product.name) + '</span>',
    '<span class="sw-product-count">' + escHtml(String(product.journeyCount != null ? product.journeyCount : 0)) + '</span>',
    '</a>'
  ].join('');
}

/**
 * pan-s1: renders the sidebar's Products section -- the live list plus a
 * pinned "No product" entry and the "See all products" link. Renders
 * nothing at all when `products` is omitted (undefined), which is the
 * default for every renderShell call site that doesn't opt in -- this is
 * what keeps the other ~60 unwired pages byte-for-byte unchanged (AC5).
 * @param {Array<{productId: string, name: string, journeyCount: number}>} [products]
 * @param {string} [activeProductId]
 * @param {number} [noProductJourneyCount]
 */
function renderProductsSection(products, activeProductId, noProductJourneyCount, active) {
  if (!products) return '';
  const rows = products.map(function(p) { return _renderProductNavItem(p, activeProductId); }).join('');
  const noProductActive = activeProductId == null && noProductJourneyCount != null;
  const noProductRow = (noProductJourneyCount != null)
    ? [
        '<a href="/journey" class="sw-product-nav-item sw-product-nav-item--no-product' + (noProductActive ? ' sw-product-nav-item--active' : '') + '">',
          '<span class="sw-product-dot sw-product-dot--none"></span>',
          '<span class="sw-product-name">No product</span>',
          '<span class="sw-product-count">' + escHtml(String(noProductJourneyCount)) + '</span>',
        '</a>'
      ].join('')
    : '';
  return [
    '<div class="sw-nav-eyebrow-row">',
      '<span class="sw-nav-eyebrow">Products</span>',
      '<a href="/products/new" class="sw-add-product" title="New product">+</a>',
    '</div>',
    '<nav class="sw-product-nav-list" aria-label="Products">' + rows + noProductRow + '</nav>',
    renderSeeAllProductsRow(active),
  ].join('');
}

function _renderNavLink(item, active) {
  const isActive = item.id === active;
  return [
    '<a href="' + escHtml(item.href) + '"',
    ' class="sw-nav-item' + (isActive ? ' sw-nav-item--active' : '') + '">',
    '<span class="sw-nav-icon">' + item.icon + '</span>',
    '<span>' + escHtml(item.label) + '</span>',
    '</a>'
  ].join('');
}

/**
 * @param {string} active - id of the currently active NAV_ITEMS entry
 * @param {string} login - signed-in user's login, shown in the identity block
 * @param {boolean} [isAdmin] - b2: gates the `adminOnly` account-level nav entries
 *   (currently just Admin credits). Must reflect the SAME live role check
 *   requireAdmin already performs on the route itself (not a stale cached role) --
 *   see html-shell.js's callers (dashboard.js, settings.js) for how this is computed.
 *   This flag is a UX convenience only; requireAdmin on the real route is the
 *   actual security boundary regardless of what this renders.
 * @param {Array<{productId: string, name: string, journeyCount: number}>} [products] -
 *   pan-s1: the tenant's products, rendered live in the sidebar. Omitted (undefined)
 *   by every call site except handleGetDashboard/handleGetProductView/handleGetJourney
 *   -- see decisions.md for why only these 3 are wired in this story.
 * @param {string} [activeProductId] - pan-s1: marks one product row as active
 * @param {number} [noProductJourneyCount] - pan-s1: count shown on the pinned "No product" row
 */
function renderSidebar(active, login, isAdmin, products, activeProductId, noProductJourneyCount) {
  const productItems = NAV_ITEMS.filter(function(item) { return item.section !== 'account'; });
  const accountItems  = NAV_ITEMS.filter(function(item) {
    return item.section === 'account' && (!item.adminOnly || isAdmin);
  });

  const productsSection = renderProductsSection(products, activeProductId, noProductJourneyCount, active);
  const items = productItems.map(function(item) { return _renderNavLink(item, active); }).join('');
  const accountNav = accountItems.length
    ? '<nav class="sw-nav-account" aria-label="Account navigation">' +
        accountItems.map(function(item) { return _renderNavLink(item, active); }).join('') +
      '</nav>'
    : '';

  const initial = (login || '?').charAt(0).toUpperCase();
  return [
    '<aside class="sw-sidebar" id="sw-sidebar">',
      '<div class="sw-brand">',
        '<div class="sw-brand-mark">S</div>',
        '<span class="sw-brand-name">Skills</span>',
      '</div>',
      productsSection,
      '<nav aria-label="Main navigation">' + items + '</nav>',
      '<button class="sw-nav-collapse-btn" id="sw-nav-collapse-btn" onclick="swCollapseNav()" title="Collapse navigation">◂</button>',
      accountNav,
      '<div class="sw-user">',
        '<div class="sw-avatar">' + escHtml(initial) + '</div>',
        '<span>' + escHtml(login || 'signed in') + '</span>',
        '<a class="sw-signout" href="/auth/logout" title="Sign out" onclick="return swSignOutConfirm(event)">' +
          '<span class="sw-signout-icon" aria-hidden="true">↗</span>' +
          '<span class="sw-signout-label">Sign out</span>' +
        '</a>',
      '</div>',
      renderVersionStamp(),
    '</aside>'
  ].join('');
}

/**
 * alrf-s2 — build-identity footer stamp (commit SHA + originating PR #),
 * added after the same-day artefact-listing mismatch made "did my fix
 * actually deploy?" impossible to answer from the UI alone. Reads the
 * version.json written by scripts/write-version-file.js before deploy;
 * falls back to a "dev" label with no link when unset (local development).
 * @returns {string}
 */
function renderVersionStamp() {
  const info = getVersionInfo();
  const shaLabel = escHtml(info.shortSha || 'dev');
  const prLabel = info.prNumber ? ' · #' + info.prNumber : '';
  const shaLink = info.sha
    ? '<a class="sw-version-stamp-link" href="https://github.com/heymishy/skills-repo/commit/' + escHtml(info.sha) + '" title="' + escHtml(info.commitSubject || '') + '" target="_blank" rel="noopener">' + shaLabel + prLabel + '</a>'
    : '<span class="sw-version-stamp-link">' + shaLabel + '</span>';
  return '<div class="sw-version-stamp" title="Build identity">' + shaLink + '</div>';
}

/**
 * d2 (AC1) — Persistent, undismissable "viewing as" banner. Rendered ONLY by
 * renderShell itself (never duplicated per-route) so a route handler that
 * forgets to check impersonation state cannot accidentally render a page
 * without it -- the ONLY thing a route handler must remember is to forward
 * `impersonation` through to renderShell; the banner markup/behaviour itself
 * lives in exactly one place.
 *
 * Accessibility NFR: never colour-only -- always paired with the ⚠ icon and
 * explicit "Viewing as ..." text. The only interactive control inside the
 * banner is the Exit form -- there is no dismiss/close affordance, matching
 * AC1's "cannot be dismissed or hidden by any user action other than exiting
 * impersonation."
 * @param {{targetLogin:string, targetTenantId:string, csrfToken:string}} impersonation
 * @returns {string}
 */
function renderImpersonationBanner(impersonation) {
  var targetLogin = escHtml(impersonation.targetLogin || '');
  var targetTenantId = escHtml(impersonation.targetTenantId || '');
  var csrfToken = escHtml(impersonation.csrfToken || '');
  return (
    '<div class="sw-imp-banner" role="alert" aria-live="polite">' +
      '<span class="sw-imp-banner-icon" aria-hidden="true">⚠</span>' +
      '<span class="sw-imp-banner-text">Viewing as <strong>' + targetLogin + '</strong> (tenant: ' + targetTenantId + ')</span>' +
      '<form method="POST" action="/api/admin/impersonate/exit" class="sw-imp-banner-form" onsubmit="return swExitImpersonation(event)">' +
        '<input type="hidden" name="_csrf" value="' + csrfToken + '">' +
        '<button type="submit" class="sw-imp-banner-exit">Exit impersonation</button>' +
      '</form>' +
    '</div>'
  );
}

function renderCrumbs(crumbs) {
  if (!crumbs || !crumbs.length) { return '<div class="sw-crumbs"></div>'; }
  const parts = crumbs.map(function(c, i) {
    const last = i === crumbs.length - 1;
    const sep  = i > 0 ? '<span class="sw-crumb-sep">›</span>' : '';
    const cls  = 'sw-crumb' + (last ? ' sw-crumb--last' : '');
    // A crumb is a string, or { label, href } for one that links somewhere.
    const label = escHtml(String(c && typeof c === 'object' ? c.label : c));
    if (c && c.href && !last) { return sep + '<a class="' + cls + '" href="' + escHtml(c.href) + '">' + label + '</a>'; }
    return sep + '<span class="' + cls + '">' + label + '</span>';
  }).join('');
  return '<div class="sw-crumbs">' + parts + '</div>';
}

// ─── Anti-flash script (runs synchronously in <head> before CSS) ───────────
// Reads localStorage for a manual preference, then falls back to OS preference.
// Sets data-theme on <html> immediately so no flash occurs on page load.
const ANTI_FLASH_SCRIPT =
  '<script>(function(){' +
    'var t=localStorage.getItem(\'sw-theme\');' +
    'if(t){document.documentElement.setAttribute(\'data-theme\',t);}' +
    'else if(window.matchMedia&&window.matchMedia(\'(prefers-color-scheme: dark)\').matches){' +
      'document.documentElement.setAttribute(\'data-theme\',\'dark\');' +
    '}' +
  '})();<\/script>';

// ─── Theme + sidebar JS (injected at end of <body>) ────────────────────────
const SHELL_JS =
  '<script>(function(){' +
    // Theme toggle
    'var _html=document.documentElement;' +
    'window.swToggleTheme=function(){' +
      'var cur=_html.getAttribute(\'data-theme\')||\'light\';' +
      'var next=cur===\'dark\'?\'light\':\'dark\';' +
      '_html.setAttribute(\'data-theme\',next);' +
      'localStorage.setItem(\'sw-theme\',next);' +
    '};' +
    // si-s1 (AC4): fire-and-forget click-rate capture for the relocated
    // toggle -- POSTs to /settings/theme-toggle-clicked, which calls the
    // existing server-side _posthog.capture() convention (routes/settings.js).
    // Mirrors swExitImpersonation's existing fetch-on-click pattern below;
    // failures are swallowed silently -- analytics only, never blocks the
    // theme switch itself.
    'window.swCaptureThemeToggle=function(){' +
      'fetch(\'/settings/theme-toggle-clicked\',{method:\'POST\'}).catch(function(){});' +
    '};' +
    // Sidebar drawer (mobile)
    'window.swToggleSidebar=function(){' +
      'var s=document.getElementById(\'sw-sidebar\');' +
      'var o=document.getElementById(\'sw-overlay\');' +
      'var open=s&&s.classList.contains(\'sw-sidebar--open\');' +
      'if(s)s.classList.toggle(\'sw-sidebar--open\',!open);' +
      'if(o)o.classList.toggle(\'sw-overlay--active\',!open);' +
      'document.body.style.overflow=open?\'\':\' hidden\';' +
    '};' +
    'window.swCloseSidebar=function(){' +
      'var s=document.getElementById(\'sw-sidebar\');' +
      'var o=document.getElementById(\'sw-overlay\');' +
      'if(s)s.classList.remove(\'sw-sidebar--open\');' +
      'if(o)o.classList.remove(\'sw-overlay--active\');' +
      'document.body.style.overflow=\'\';' +
    '};' +
    // Nav collapse (desktop)
    'window.swCollapseNav=function(){' +
      'var s=document.getElementById(\'sw-sidebar\');' +
      'var btn=document.getElementById(\'sw-nav-collapse-btn\');' +
      'if(!s)return;' +
      'var c=s.classList.toggle(\'sw-sidebar--collapsed\');' +
      'if(btn)btn.textContent=c?\'▸\':\'◂\';' +
      'localStorage.setItem(\'sw-nav-collapsed\',c?\'1\':\'\');' +
    '};' +
    // Restore nav collapse state on load
    '(function(){' +
      'if(localStorage.getItem(\'sw-nav-collapsed\')===\'1\'){' +
        'var s=document.getElementById(\'sw-sidebar\');' +
        'var btn=document.getElementById(\'sw-nav-collapse-btn\');' +
        'if(s)s.classList.add(\'sw-sidebar--collapsed\');' +
        'if(btn)btn.textContent=\'▸\';' +
      '}' +
    '})();' +
    // Shared accessible confirmation for sign-out (replaces native confirm()).
    // Always returns false so the anchor never navigates until confirmed.
    'window.swSignOutConfirm=function(ev){' +
      'if(ev)ev.preventDefault();' +
      'if(typeof window.swConfirm==="function"){' +
        'window.swConfirm({title:"Sign out of Skills Platform?",message:"You will need to sign in again to continue.",confirmLabel:"Sign out",danger:true})' +
          '.then(function(ok){if(ok){window.location.href="/auth/logout";}});' +
      '}else{window.location.href="/auth/logout";}' +
      'return false;' +
    '};' +
    // d2 (AC4): Exit impersonation -- intercepts the banner form's submit so a
    // successful exit can force a full page reload (reflecting the restored
    // real-admin permissions/nav everywhere, not just this one page).
    'window.swExitImpersonation=function(ev){' +
      'ev.preventDefault();' +
      'var form=ev.target;' +
      'var fd=new URLSearchParams(new FormData(form));' +
      'fetch(form.action,{method:"POST",body:fd,headers:{"Content-Type":"application/x-www-form-urlencoded"}})' +
        '.then(function(r){' +
          'if(r.ok){window.location.href="/dashboard";}' +
          'else if(typeof window.swToast==="function"){window.swToast("Failed to exit impersonation","error");}' +
        '})' +
        '.catch(function(){if(typeof window.swToast==="function"){window.swToast("Failed to exit impersonation","error");}});' +
      'return false;' +
    '};' +
    // OS preference change listener (only when no manual override in localStorage)
    'if(window.matchMedia){' +
      'window.matchMedia(\'(prefers-color-scheme: dark)\').addEventListener(\'change\',function(e){' +
        'if(!localStorage.getItem(\'sw-theme\')){' +
          '_html.setAttribute(\'data-theme\',e.matches?\'dark\':\'light\');' +
        '}' +
      '});' +
    '}' +
  '})();<\/script>';

/**
 * si-s1 — the dark/light mode toggle button, extracted as a shared render
 * function so callers outside the shell (Settings' Profile tab) can reuse
 * the exact same markup/classes/handler instead of duplicating the string
 * (Architecture Constraints: do not duplicate or reimplement toggle logic).
 * AC4: also fires swCaptureThemeToggle() (SHELL_JS, always loaded via
 * renderShell) for the click-rate PostHog event -- swToggleTheme() itself is
 * untouched; this only adds a second call alongside it in the onclick.
 * @returns {string}
 */
function renderThemeToggle() {
  return (
    '<button class="sw-theme-toggle" onclick="swToggleTheme();swCaptureThemeToggle()" aria-label="Toggle dark mode" title="Toggle dark/light mode">' +
      '<span class="sw-theme-toggle-icon sw-theme-toggle-icon--light" aria-hidden="true">☀</span>' +
      '<span class="sw-theme-toggle-icon sw-theme-toggle-icon--dark" aria-hidden="true">☾</span>' +
    '</button>'
  );
}

function renderShell(opts) {
  opts = opts || {};
  const safeTitle    = escHtml(opts.title || '');
  const login        = (opts.user && opts.user.login) ? opts.user.login : '';
  const active       = opts.active || '';
  const crumbs       = opts.crumbs || [];
  const headerActions= opts.headerActions || '';
  const bodyContent  = opts.bodyContent || '';
  const isAdmin      = !!opts.isAdmin;
  // d2 (AC1): banner rendered only when a caller-supplied impersonation opt
  // is actually active -- absent/false renders no banner at all.
  const impersonation = (opts.impersonation && opts.impersonation.active) ? opts.impersonation : null;
  const bannerHtml   = impersonation ? renderImpersonationBanner(impersonation) : '';
  // pan-s1: all three undefined by default -- renderProductsSection() renders
  // nothing at all when `products` is undefined, keeping every unwired call
  // site byte-for-byte unchanged (AC5).
  const products              = opts.products;
  const activeProductId       = opts.activeProductId;
  const noProductJourneyCount = opts.noProductJourneyCount;

  // si-s1 (AC3): the theme toggle no longer renders here -- it moved into
  // Settings' Profile tab (see routes/settings.js's renderProfileTab(), which
  // calls renderThemeToggle() above). The shared .sw-theme-toggle CSS rule
  // stays in DESIGN_SYSTEM_CSS below (still needed on the Settings page).
  const hamburger =
    '<button class="sw-hamburger" onclick="swToggleSidebar()" aria-label="Open navigation" aria-expanded="false">☰</button>';

  return '<!doctype html>\n<html lang="en">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + safeTitle + '</title>\n' +
    ANTI_FLASH_SCRIPT + '\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,500;8..60,600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">\n' +
    '<style>' + DESIGN_SYSTEM_CSS + '</style>\n' +
    '<script src="/public/ui-feedback.js"></script>\n' +
    '</head>\n<body>\n' +
    bannerHtml +
    '<div class="sw-app">' +
      '<div class="sw-overlay" id="sw-overlay" onclick="swCloseSidebar()"></div>' +
      renderSidebar(active, login, isAdmin, products, activeProductId, noProductJourneyCount) +
      '<div class="sw-main">' +
        '<header>' +
          hamburger +
          renderCrumbs(crumbs) +
          '<div class="sw-topbar-actions">' + headerActions + '</div>' +
        '</header>' +
        '<main>' + bodyContent + '</main>' +
      '</div>' +
    '</div>\n' +
    SHELL_JS + '\n' +
    '</body>\n</html>';
}

// ─── Design system CSS ─────────────────────────────────────────────────────
const DESIGN_SYSTEM_CSS = `
/* ── Light mode tokens (default) ──────────────────────────────────────────── */
:root {
  --bg: #FAFAFA; --surface: #FFFFFF; --surface-2: #F2F3F5; --ink: #14171A; --ink-2: #3F454C;
  --muted: #6B7280; --muted-2: #52585F; --muted-3: #3A3F45; --line: #E4E7EB; --line-2: #EDEFF2;
  --accent: #2563EB; --accent-soft: #EFF4FF; --accent-ink: #1D4ED8;
  --green: #15803D; --green-soft: #DCFCE7;
  --amber: #B45309; --amber-soft: #FEF3C7;
  --red: #B91C1C; --red-soft: #FEE2E2;
  --success: var(--green); --success-soft: var(--green-soft);
  --warn: var(--amber); --warn-soft: var(--amber-soft);
  --danger: var(--red); --danger-soft: var(--red-soft);
  --serif: 'Source Serif 4', Charter, Georgia, serif;
  --sans: 'Inter Tight', system-ui, sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, monospace;
}

/* ── Dark mode tokens ──────────────────────────────────────────────────────
   Applied by [data-theme="dark"] (manual toggle) or via the anti-flash
   script when OS preference is dark and no manual override exists.
   The @media block is a no-JS fallback only.
─────────────────────────────────────────────────────────────────────────── */
[data-theme="dark"] {
  --bg: #0B0D10; --surface: #0E1013; --surface-2: #161A1F; --ink: #F5F6F7; --ink-2: #B4BAC2;
  --muted: #9AA1AB; --muted-2: #6B7280; --muted-3: #454B54; --line: #23272E; --line-2: #1A1D22;
  --accent: #3B82F6; --accent-soft: #152238; --accent-ink: #93C5FD;
  --green: #4ADE80; --green-soft: #052E16;
  --amber: #FCD34D; --amber-soft: #451A03;
  --red: #F87171; --red-soft: #450A0A;
  /* dsa-s1: --success/--warn are DESIGN.md's own distinct dark-mode hues,
     NOT aliases of --green/--amber here -- unlike light mode, where all 3
     genuinely match. --danger happens to share --red's exact hex in dark
     mode too, but is kept as its own literal (not var(--red)) for the same
     reason: DESIGN.md defines it as its own token, and a future edit to
     --red should not silently also move --danger. See decisions.md, the
     dark-mode --success/--warn correction, 2026-09-19. */
  --success: #34D399; --success-soft: #0F2318;
  --warn: #F59E0B; --warn-soft: #2A2011;
  --danger: #F87171; --danger-soft: #2A1416;
}
/* No-JS OS fallback */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-theme="dark"]) {
    --bg: #0B0D10; --surface: #0E1013; --surface-2: #161A1F; --ink: #F5F6F7; --ink-2: #B4BAC2;
    --muted: #9AA1AB; --muted-2: #6B7280; --muted-3: #454B54; --line: #23272E; --line-2: #1A1D22;
    --accent: #3B82F6; --accent-soft: #152238; --accent-ink: #93C5FD;
    --green: #4ADE80; --green-soft: #052E16;
    --amber: #FCD34D; --amber-soft: #451A03;
    --red: #F87171; --red-soft: #450A0A;
    --success: #34D399; --success-soft: #0F2318;
    --warn: #F59E0B; --warn-soft: #2A2011;
    --danger: #F87171; --danger-soft: #2A1416;
  }
}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; height: 100%; }
body {
  font-family: var(--sans); color: var(--ink); background: var(--bg);
  font-size: 14px; -webkit-font-smoothing: antialiased;
}
a { color: inherit; }
.sw-app { display: flex; min-height: 100vh; }

/* ── Sidebar ───────────────────────────────────────────────────────────────── */
.sw-sidebar {
  width: 220px; flex: 0 0 220px; border-right: 1px solid var(--line);
  background: var(--bg); padding: 20px 12px; display: flex; flex-direction: column;
  gap: 24px;
}
.sw-brand { display: flex; align-items: center; gap: 8px; padding: 0 8px; }
.sw-brand-mark {
  width: 24px; height: 24px; border-radius: 6px; background: var(--ink);
  color: var(--bg); display: grid; place-items: center; font-size: 13px; font-weight: 700;
}
.sw-brand-name { font-weight: 600; letter-spacing: -0.1px; }
.sw-sidebar nav { display: flex; flex-direction: column; gap: 2px; }
.sw-nav-item {
  display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 6px;
  text-decoration: none; color: var(--ink-2); font-size: 14px;
}
.sw-nav-item:hover { background: var(--line-2); }
.sw-nav-item--active {
  color: var(--ink); background: var(--surface);
  box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 0 0 1px var(--line);
  font-weight: 500;
}
.sw-nav-icon { width: 16px; color: var(--muted-2); font-size: 13px; }
.sw-nav-subrow { display: flex; gap: 4px; padding: 0 10px 4px 34px; }
.sw-nav-subitem {
  font-size: 12px; color: var(--muted); text-decoration: none;
  padding: 2px 6px; border-radius: 4px;
}
.sw-nav-subitem:hover { background: var(--line-2); color: var(--ink-2); }
.sw-nav-subitem:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
/* pan-s1: Products section -- live product list rendered directly in the
   sidebar, replacing the old Home/Journeys nav rows. */
.sw-nav-eyebrow-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 10px 4px; }
.sw-nav-eyebrow { font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted-2); font-weight: 700; }
.sw-add-product { font-size: 14px; color: var(--muted-2); text-decoration: none; line-height: 1; }
.sw-add-product:hover { color: var(--accent); }
.sw-product-nav-list { display: flex; flex-direction: column; gap: 2px; max-height: 240px; overflow-y: auto; }
.sw-product-nav-item {
  display: flex; align-items: center; gap: 9px; padding: 6px 10px; border-radius: 6px;
  text-decoration: none; color: var(--ink-2); font-size: 13.5px;
}
.sw-product-nav-item:hover { background: var(--line-2); }
.sw-product-nav-item--active {
  color: var(--ink); background: var(--surface);
  box-shadow: 0 1px 2px rgba(0,0,0,0.04), 0 0 0 1px var(--line);
  font-weight: 500;
}
.sw-product-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); flex-shrink: 0; }
.sw-product-dot--none { background: none; border: 1.5px dashed var(--muted-2); }
.sw-product-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sw-product-count { font-size: 11px; color: var(--muted-2); font-variant-numeric: tabular-nums; }
.sw-see-all-products { display: block; font-size: 12px; color: var(--accent); text-decoration: none; font-weight: 500; padding: 6px 10px 0; }
.sw-see-all-products:hover { text-decoration: underline; }
      .sw-see-all-products--active { font-weight: 700; text-decoration: underline; }
/* b2: account-level nav section (Settings + the admin-only entry) -- visually
   distinct from the product nav above via a top divider, pushed to the sidebar
   bottom (margin-top: auto) directly above the identity block. */
.sw-nav-account {
  margin-top: auto; display: flex; flex-direction: column; gap: 2px;
  padding-top: 12px; border-top: 1px solid var(--line);
}
.sw-user {
  display: flex; align-items: center; gap: 8px;
  padding: 0 8px; font-size: 13px; color: var(--muted);
}
.sw-avatar {
  width: 22px; height: 22px; border-radius: 50%;
  background: var(--accent-soft); color: var(--accent-ink);
  display: grid; place-items: center; font-size: 11px; font-weight: 600;
}
.sw-signout {
  margin-left: auto; display: inline-flex; align-items: center; gap: 4px;
  color: var(--muted-2); text-decoration: none; font-size: 12px;
}
.sw-signout:hover { color: var(--ink-2); }
.sw-signout-icon { font-size: 12px; line-height: 1; }
.sw-version-stamp {
  padding: 4px 8px 0; font-family: var(--mono); font-size: 10px;
  color: var(--muted-2); letter-spacing: 0.02em;
}
.sw-version-stamp-link { color: inherit; text-decoration: none; }
.sw-version-stamp-link:hover { color: var(--muted); text-decoration: underline; }

/* ── d2: impersonation banner ───────────────────────────────────────────────
   Persistent, sticky, at the very top of the viewport -- above the sidebar's
   own mobile drawer (z-index 200) and overlay (199). Striped background +
   icon + explicit text (never colour alone, per the Accessibility NFR). The
   only control inside it is the Exit form -- no dismiss/close affordance. */
.sw-imp-banner {
  position: sticky; top: 0; z-index: 500;
  display: flex; align-items: center; gap: 10px;
  padding: 10px 20px;
  background: var(--amber-soft);
  background-image: repeating-linear-gradient(135deg, transparent, transparent 12px, var(--amber-soft) 12px, var(--amber-soft) 12px);
  border-bottom: 2px solid var(--amber);
  color: var(--ink); font-size: 13.5px; font-weight: 600;
}
.sw-imp-banner-icon { font-size: 15px; flex-shrink: 0; }
.sw-imp-banner-text { flex: 1; min-width: 0; }
.sw-imp-banner-form { margin: 0; flex-shrink: 0; }
.sw-imp-banner-exit {
  padding: 5px 12px; border-radius: 6px; border: 1px solid var(--ink);
  background: var(--ink); color: var(--bg);
  font-family: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
}
.sw-imp-banner-exit:hover { opacity: 0.85; }

/* ── Overlay (mobile sidebar backdrop) ─────────────────────────────────────── */
.sw-overlay {
  display: none; position: fixed; inset: 0;
  background: rgba(0,0,0,0.45); z-index: 199;
  backdrop-filter: blur(2px);
}
.sw-overlay--active { display: block; }

/* ── Theme toggle button ────────────────────────────────────────────────────── */
.sw-theme-toggle {
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 6px; flex-shrink: 0;
  background: none; border: 1px solid var(--line); cursor: pointer;
  color: var(--muted); font-size: 13px; line-height: 1;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.sw-theme-toggle:hover { background: var(--line-2); color: var(--ink); }
.sw-theme-toggle-icon--dark { display: none; }
[data-theme="dark"] .sw-theme-toggle-icon--light { display: none; }
[data-theme="dark"] .sw-theme-toggle-icon--dark { display: inline; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-theme="dark"]) .sw-theme-toggle-icon--light { display: none; }
  :root:not([data-theme="light"]):not([data-theme="dark"]) .sw-theme-toggle-icon--dark { display: inline; }
}

/* ── Nav collapse button ────────────────────────────────────────────────────── */
.sw-nav-collapse-btn {
  display:flex; align-items:center; justify-content:center; width:100%;
  padding:5px 0; background:none; border:1px solid var(--line); border-radius:6px;
  cursor:pointer; color:var(--muted); font-size:11px; line-height:1;
  transition:background 0.15s, color 0.15s; flex-shrink:0;
}
.sw-nav-collapse-btn:hover { background:var(--line-2); color:var(--ink); }
/* ── Collapsed sidebar ──────────────────────────────────────────────────────── */
.sw-sidebar { transition:width 0.2s ease, flex 0.2s ease; overflow:hidden; }
.sw-sidebar--collapsed { width:52px !important; flex:0 0 52px !important; padding:20px 8px; }
.sw-sidebar--collapsed .sw-brand-name,
.sw-sidebar--collapsed nav .sw-nav-item > span:not(.sw-nav-icon),
.sw-sidebar--collapsed .sw-user > span,
.sw-sidebar--collapsed .sw-signout,
.sw-sidebar--collapsed .sw-version-stamp { display:none; }
.sw-sidebar--collapsed .sw-brand { justify-content:center; padding:0; }
.sw-sidebar--collapsed .sw-nav-item { justify-content:center; padding:8px 0; }
.sw-sidebar--collapsed .sw-nav-icon { width:auto; color:var(--muted); }
.sw-sidebar--collapsed .sw-user { justify-content:center; padding:0; }
.sw-sidebar--collapsed .sw-nav-collapse-btn { border-color:transparent; }
.sw-sidebar--collapsed .sw-nav-subrow { display:none; }
.sw-sidebar--collapsed .sw-nav-account { border-top-color:transparent; padding-top:8px; }

/* ── Hamburger (mobile only — hidden by default) ────────────────────────────── */
.sw-hamburger {
  display: none; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 6px; flex-shrink: 0;
  background: none; border: none; cursor: pointer;
  color: var(--muted); font-size: 17px; line-height: 1;
}
.sw-hamburger:hover { background: var(--line-2); color: var(--ink); }

/* ── Main column ────────────────────────────────────────────────────────────── */
.sw-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.sw-main > header {
  height: 48px; border-bottom: 1px solid var(--line);
  display: flex; align-items: center; padding: 0 24px; gap: 8px;
  background: var(--surface); flex-shrink: 0;
}
.sw-crumbs { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); flex: 1; min-width: 0; overflow: hidden; }
.sw-crumb { color: var(--muted); white-space: nowrap; text-decoration: none; }
a.sw-crumb:hover { text-decoration: underline; }
.sw-crumb--last { color: var(--ink); font-weight: 500; }
.sw-crumb-sep { color: var(--muted-2); flex-shrink: 0; }
.sw-topbar-actions { display: flex; gap: 8px; align-items: center; flex-shrink: 0; }
.sw-main > main { flex: 1; padding: 32px 48px; }

/* ── Buttons ────────────────────────────────────────────────────────────────── */
.sw-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px;
  border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer;
  font-family: inherit; text-decoration: none; border: 1px solid var(--line);
  background: transparent; color: var(--ink-2);
}
.sw-btn:hover { background: var(--line-2); }
.sw-btn--primary { background: var(--ink); color: var(--bg); border-color: var(--ink); }
.sw-btn--primary:hover { opacity: 0.88; }
.sw-btn--accent { background: var(--accent); color: var(--bg); border-color: var(--accent); }
.sw-btn--subtle { background: var(--line-2); color: var(--ink); border-color: transparent; }
.sw-btn-icon { font-size: 13px; }

/* ── Pills ──────────────────────────────────────────────────────────────────── */
.sw-pill {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 12px; font-weight: 500; padding: 2px 8px; border-radius: 4px;
  white-space: nowrap; line-height: 1.5;
}
.sw-pill::before {
  content: ''; width: 5px; height: 5px; border-radius: 50%;
  background: var(--muted-2);
}
.sw-pill--nodot::before { display: none; }
.sw-pill--neutral { background: var(--line-2); color: var(--ink-2); }
.sw-pill--neutral::before { background: var(--muted-2); }
.sw-pill--accent  { background: var(--accent-soft); color: var(--accent-ink); }
.sw-pill--accent::before { background: var(--accent); }
.sw-pill--green   { background: var(--green-soft); color: var(--green); }
.sw-pill--green::before { background: var(--green); }
.sw-pill--amber   { background: var(--amber-soft); color: var(--amber); }
.sw-pill--amber::before { background: var(--amber); }
.sw-pill--red     { background: var(--red-soft); color: var(--red); }
.sw-pill--red::before { background: var(--red); }

/* ── Cards & lists ──────────────────────────────────────────────────────────── */
.sw-card {
  background: var(--surface); border: 1px solid var(--line);
  border-radius: 8px; padding: 16px;
}
.sw-card--lg { padding: 20px; border-radius: 10px; }
.sw-section-title {
  font-size: 13px; font-weight: 600; letter-spacing: 0.4px;
  text-transform: uppercase; color: var(--muted); margin: 0 0 14px;
}

/* ── Lists ──────────────────────────────────────────────────────────────────── */
.sw-list { list-style: none; margin: 0; padding: 0; background: var(--surface);
  border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
.sw-list li { padding: 12px 16px; display: flex; align-items: center; gap: 12px; }
.sw-list li + li { border-top: 1px solid var(--line); }

/* ── Feature-level document table + story/epic document matrix (fadm-s1) ─── */
.doc-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.doc-table td { padding: 8px 4px; border-bottom: 1px solid var(--line-2); vertical-align: middle; }
.doc-table tr:last-child td { border-bottom: none; }
.doc-table__type { color: var(--muted); font-size: 12px; width: 1%; white-space: nowrap; }
.doc-table__link { color: var(--ink-2); text-decoration: none; font-weight: 500; }
.doc-table__link:hover { color: var(--accent); text-decoration: underline; }
.doc-table__date { color: var(--muted-2); font-size: 12px; text-align: right; white-space: nowrap; width: 1%; }
.doc-table__resume-link { margin-left: 8px; font-size: 12px; }

.doc-matrix-wrap { overflow-x: auto; }
.doc-matrix { width: 100%; border-collapse: collapse; font-size: 12.5px;
  background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
.doc-matrix th, .doc-matrix td { padding: 8px 9px; text-align: center; border-bottom: 1px solid var(--line-2); white-space: nowrap; }
.doc-matrix thead th { font-size: 10.5px; font-weight: 650; letter-spacing: 0.3px;
  text-transform: uppercase; color: var(--muted); border-bottom: 1px solid var(--line); cursor: help; }
.doc-matrix__story-col { text-align: left !important; font-weight: 600; }
.doc-matrix tr:last-child td { border-bottom: none; }
.doc-matrix tr:hover td { background: var(--line-2); }
.doc-matrix__tick { color: var(--green); font-size: 14px; text-decoration: none;
  display: inline-block; border-radius: 4px; padding: 2px 4px; }
.doc-matrix__tick:hover { background: var(--accent-soft); }
.doc-matrix__tick:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.doc-matrix__dash { color: var(--muted-2); }
.doc-matrix__resume-link { margin-left: 2px; text-decoration: none; color: var(--muted); }
.doc-matrix__divider td { background: var(--line-2); color: var(--muted); font-size: 11px;
  font-weight: 650; text-transform: uppercase; letter-spacing: 0.3px; text-align: left !important; padding: 5px 9px; }
.doc-matrix__epic-link { text-transform: none; font-weight: 500; margin-left: 8px; color: var(--muted); }
.doc-matrix__epic-link:hover { color: var(--accent); }
.doc-matrix__status-col { text-align: right !important; padding-right: 12px; }

/* ── Epic/story accordion (fpux.1) ────────────────────────────────────────── */
.sw-epic-group {
  background: var(--surface); border: 1px solid var(--line);
  border-radius: 8px; margin: 8px 0; padding: 10px 14px;
}
.sw-epic-group > summary {
  cursor: pointer; font-size: 15px; font-weight: 600; color: var(--ink);
  display: flex; align-items: center; gap: 6px;
}
.sw-epic-group > summary::marker,
.sw-epic-group > summary::-webkit-details-marker { display: none; content: ''; }
.sw-epic-group > summary::before {
  content: '▸'; display: inline-block; transition: transform 0.15s ease;
  font-size: 12px; color: var(--muted);
}
.sw-epic-group[open] > summary::before { transform: rotate(90deg); }
.sw-epic-group > summary:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px;
}
.sw-story-row { margin: 4px 0 4px 16px; padding: 6px 10px; }
.sw-story-row + .sw-story-row { border-top: 1px solid var(--line); }
.sw-story-row > summary {
  cursor: pointer; font-size: 14px; font-weight: 500; color: var(--ink);
  display: flex; align-items: center; gap: 6px;
}
.sw-story-row > summary::marker,
.sw-story-row > summary::-webkit-details-marker { display: none; content: ''; }
.sw-story-row > summary::before {
  content: '▸'; display: inline-block; transition: transform 0.15s ease;
  font-size: 11px; color: var(--muted);
}
.sw-story-row[open] > summary::before { transform: rotate(90deg); }
.sw-story-row > summary:focus-visible {
  outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px;
}

/* ── Forms ──────────────────────────────────────────────────────────────────── */
.sw-input, .sw-textarea {
  width: 100%; padding: 8px 10px; border: 1px solid var(--line);
  border-radius: 6px; background: var(--bg); font-family: inherit;
  font-size: 13px; color: var(--ink); resize: vertical;
}
.sw-input:focus, .sw-textarea:focus {
  outline: 2px solid var(--accent); outline-offset: -1px;
  border-color: var(--accent); background: var(--surface);
}

/* ── Generic page header ─────────────────────────────────────────────────────── */
.sw-page-h1 { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.3px; }
.sw-page-sub { margin: 4px 0 0; color: var(--muted); font-size: 14px; }

/* ── Document/artefact prose ─────────────────────────────────────────────────── */
.sw-doc { font-family: var(--serif); color: var(--ink); }
.sw-doc h1 { font-size: 32px; font-weight: 600; letter-spacing: -0.5px; margin: 0 0 8px; line-height: 1.2; }
.sw-doc h2 { font-size: 19px; font-weight: 600; margin: 32px 0 10px; letter-spacing: -0.2px; }
.sw-doc h3 { font-size: 16px; font-weight: 600; margin: 24px 0 8px; }
.sw-doc p, .sw-doc li { font-size: 16px; line-height: 1.65; color: var(--ink-2); }
.sw-doc p { margin: 0 0 14px; }
.sw-doc ul, .sw-doc ol { margin: 0 0 14px; padding-left: 22px; }
.sw-doc li { margin-bottom: 4px; }
.sw-doc code {
  font-family: var(--mono); font-size: 0.9em;
  background: var(--line-2); padding: 1px 5px; border-radius: 3px;
}
.sw-doc pre {
  font-family: var(--mono); font-size: 13px; background: var(--line-2);
  padding: 12px 14px; border-radius: 6px; overflow: auto; line-height: 1.55;
}

/* ── Empty state ─────────────────────────────────────────────────────────────── */
.sw-empty { max-width: 720px; margin: 40px auto 0; text-align: center; }
.sw-empty-icon {
  width: 80px; height: 80px; border-radius: 16px;
  background: var(--surface); border: 1px solid var(--line);
  display: grid; place-items: center; margin: 0 auto 20px;
  color: var(--muted-2); font-size: 26px;
}
.sw-empty h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.2px; }
.sw-empty p  { margin: 6px 0 24px; color: var(--muted); font-size: 14.5px; line-height: 1.6; }

/* ── Responsive — sidebar drawer at ≤768px ───────────────────────────────────
   The sidebar becomes a position:fixed drawer, hidden off-screen left.
   The hamburger button in the topbar slides it in + shows the overlay.
─────────────────────────────────────────────────────────────────────────────── */
@media (max-width: 768px) {
  .sw-sidebar {
    position: fixed; left: -240px; top: 0; bottom: 0; height: 100dvh;
    z-index: 200; transition: left 0.25s cubic-bezier(0.4,0,0.2,1);
    box-shadow: none; border-right: 1px solid var(--line);
  }
  .sw-sidebar.sw-sidebar--open {
    left: 0;
    box-shadow: 4px 0 24px rgba(0,0,0,0.18);
  }
  .sw-hamburger { display: inline-flex; }
  .sw-main > header { padding: 0 12px; gap: 6px; }
  .sw-main > main  { padding: 20px 16px; }
  /* Prevent background scroll when drawer open */
  body[style*="overflow"] .sw-main { pointer-events: none; }
}
`;

/**
 * Render a standalone login page using the design system tokens but without the
 * sidebar nav (unauthenticated state has no user context).
 * @param {object} req - must have req.session (rcfc-s1 Task 4: embeds a CSRF field
 *   into the email sign-in/sign-up forms; see generateCsrfToken's own contract)
 * cpr-s1: async -- generateCsrfToken now awaits its Redis persist before
 * resolving (see middleware/csrf.js); this 28th call site was missed by the
 * original enumeration and is fixed here as part of the same story, since
 * leaving it un-awaited would embed the string "[object Promise]" as the
 * CSRF token on the login page, breaking every email/password login.
 * @returns {Promise<string>} full HTML page
 */
async function renderLoginPage(req) {
  const _csrfFieldHtml = csrfField(await generateCsrfToken(req));
  const loginCss = `
.sw-login-wrap {
  min-height: 100vh; display: flex; align-items: center; justify-content: center;
  background: var(--bg); padding: 24px;
}
.sw-login-card {
  width: 100%; max-width: 380px;
  background: var(--surface); border: 1px solid var(--line);
  border-radius: 12px; padding: 40px 32px; text-align: center;
}
.sw-login-brand { display: inline-flex; align-items: center; gap: 10px; margin-bottom: 32px; }
.sw-login-brand-mark {
  width: 32px; height: 32px; border-radius: 8px; background: var(--ink);
  color: var(--bg); display: grid; place-items: center; font-size: 16px; font-weight: 700;
}
.sw-login-brand-name { font-size: 18px; font-weight: 600; letter-spacing: -0.2px; }
.sw-login-title { margin: 0 0 8px; font-size: 20px; font-weight: 600; letter-spacing: -0.2px; }
.sw-login-sub { margin: 0 0 28px; font-size: 14px; color: var(--muted); line-height: 1.55; }
.sw-login-btn {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  width: 100%; padding: 10px 16px; border-radius: 8px;
  background: var(--ink); color: var(--bg); border: none;
  font-family: inherit; font-size: 14px; font-weight: 500;
  text-decoration: none; cursor: pointer;
}
.sw-login-btn:hover { opacity: 0.88; }
.sw-login-btn--google {
  background: var(--surface); color: var(--ink); border: 1px solid var(--line);
  margin-top: 10px;
}
.sw-login-btn--google:hover { background: var(--line-2); opacity: 1; }
.sw-login-divider {
  display: flex; align-items: center; gap: 10px;
  margin: 18px 0 8px; color: var(--muted); font-size: 12px;
}
.sw-login-divider::before, .sw-login-divider::after {
  content: ''; flex: 1; height: 1px; background: var(--line);
}
.sw-login-input {
  display: block; width: 100%; padding: 10px 12px; margin-bottom: 8px;
  border-radius: 8px; border: 1px solid var(--line);
  background: var(--bg); color: var(--ink);
  font-family: inherit; font-size: 14px; outline: none;
  box-sizing: border-box;
}
.sw-login-input:focus { border-color: var(--ink); }
.sw-login-btn--secondary {
  background: var(--surface); color: var(--ink); border: 1px solid var(--line);
}
.sw-login-email-tabs {
  display: flex; gap: 0; margin-bottom: 14px; border: 1px solid var(--line);
  border-radius: 8px; overflow: hidden;
}
.sw-login-email-tab {
  flex: 1; padding: 8px; font-size: 13px; font-family: inherit; cursor: pointer;
  background: var(--surface); color: var(--muted); border: none;
  transition: background 0.1s, color 0.1s;
}
.sw-login-email-tab.active { background: var(--ink); color: var(--bg); }
`;
  return '<!doctype html>\n<html lang="en">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>Sign in — Skills Platform</title>\n' +
    ANTI_FLASH_SCRIPT + '\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,500;8..60,600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">\n' +
    '<style>' + DESIGN_SYSTEM_CSS + loginCss + '</style>\n' +
    '</head>\n<body>\n' +
    '<div class="sw-login-wrap">\n' +
      '<div class="sw-login-card">\n' +
        '<div class="sw-login-brand">' +
          '<div class="sw-login-brand-mark">S</div>' +
          '<span class="sw-login-brand-name">Skills Platform</span>' +
        '</div>\n' +
        '<h1 class="sw-login-title">Sign in to continue</h1>\n' +
        '<p class="sw-login-sub">Connect your account to run skills and manage pipeline artefacts.</p>\n' +
        '<a class="sw-login-btn" href="/auth/github">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
            '<path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.164 6.839 9.489.5.09.682-.218.682-.482' +
            ' 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463' +
            '-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.088 2.91.832' +
            '.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683' +
            '-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0 1 12 6.836a9.59 9.59' +
            ' 0 0 1 2.504.337c1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.202 2.394.1 2.647.64.699' +
            ' 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336' +
            '-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.16 22 16.416 22 12c0-5.523-4.477-10-10-10z"/>' +
          '</svg>' +
          'Sign in with GitHub' +
        '</a>\n' +
        '<div class="sw-login-divider">or</div>\n' +
        '<a class="sw-login-btn sw-login-btn--google" href="/auth/google">' +
          '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">' +
            '<path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>' +
            '<path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>' +
            '<path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>' +
            '<path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>' +
          '</svg>' +
          'Continue with Google' +
        '</a>\n' +
        '<div class="sw-login-divider">or</div>\n' +
        '<div class="sw-login-email-tabs" role="tablist">' +
          '<button type="button" class="sw-login-email-tab active" id="tab-signin" role="tab" aria-selected="true" onclick="showEmailTab(\'signin\')">' +
            'Sign in' +
          '</button>' +
          '<button type="button" class="sw-login-email-tab" id="tab-signup" role="tab" aria-selected="false" onclick="showEmailTab(\'signup\')">' +
            'Sign up' +
          '</button>' +
        '</div>\n' +
        '<form id="email-signin-form" method="POST" action="/auth/email/login">' +
          _csrfFieldHtml +
          '<input class="sw-login-input" type="email" name="email" placeholder="Email address" autocomplete="email" required aria-label="Email address">' +
          '<input class="sw-login-input" type="password" name="password" placeholder="Password" autocomplete="current-password" required aria-label="Password">' +
          '<button type="submit" class="sw-login-btn sw-login-btn--secondary">Sign in with email / password</button>' +
        '</form>\n' +
        '<form id="email-signup-form" method="POST" action="/auth/email/signup" style="display:none">' +
          _csrfFieldHtml +
          '<input class="sw-login-input" type="email" name="email" placeholder="Email address" autocomplete="email" required aria-label="Email address">' +
          '<input class="sw-login-input" type="password" name="password" placeholder="Password (min 8 characters)" autocomplete="new-password" required aria-label="Password" minlength="8">' +
          '<button type="submit" class="sw-login-btn sw-login-btn--secondary">Create account</button>' +
        '</form>\n' +
        '<script>' +
          'function showEmailTab(tab) {' +
            'var signin = document.getElementById("email-signin-form");' +
            'var signup = document.getElementById("email-signup-form");' +
            'var tabSignin = document.getElementById("tab-signin");' +
            'var tabSignup = document.getElementById("tab-signup");' +
            'if (tab === "signin") {' +
              'signin.style.display = "";' +
              'signup.style.display = "none";' +
              'tabSignin.classList.add("active");' +
              'tabSignup.classList.remove("active");' +
            '} else {' +
              'signin.style.display = "none";' +
              'signup.style.display = "";' +
              'tabSignin.classList.remove("active");' +
              'tabSignup.classList.add("active");' +
            '}' +
          '}' +
        '</script>\n' +
      '</div>\n' +
    '</div>\n' +
    SHELL_JS + '\n' +
    '</body>\n</html>';
}

/**
 * Shared branded error page for browser routes (replaces raw text/plain and
 * bare "<p>Not found.</p>" responses). When `session` is supplied the page is
 * rendered inside renderShell so the signed-in navigation stays intact;
 * otherwise a standalone styled page using the same design tokens is returned.
 * No raw error or path string is ever interpolated unescaped.
 * @param {{status?:number, title?:string, message?:string, detail?:string,
 *          ctaLabel?:string, ctaHref?:string, session?:object}} opts
 * @returns {string}
 */
function renderErrorPage(opts) {
  opts = opts || {};
  const status = Number(opts.status) || 404;
  const title = opts.title || (status === 404 ? 'Page not found' : 'Something went wrong');
  const message = opts.message || (status === 404
    ? 'We could not find the page you were looking for.'
    : 'An error occurred while loading this page. Please try again.');
  const ctaLabel = opts.ctaLabel || (opts.session ? 'Back to dashboard' : 'Go to sign in');
  const ctaHref = opts.ctaHref || (opts.session ? '/dashboard' : '/login');
  const content =
    '<div style="max-width:520px;margin:64px auto;padding:24px;text-align:center">' +
      '<div style="font-family:var(--mono,monospace);font-size:12px;color:var(--muted,#6B7280);margin-bottom:10px">HTTP ' + status + '</div>' +
      '<h1 style="margin:0 0 8px;font-size:24px;font-weight:600">' + escHtml(title) + '</h1>' +
      '<p style="margin:0 0 8px;color:var(--muted,#6B7280);font-size:14px">' + escHtml(message) + '</p>' +
      (opts.detail ? '<p style="margin:0 0 20px;color:var(--muted,#6B7280);font-size:12px">Requested path: <code>' + escHtml(opts.detail) + '</code></p>' : '<div style="height:12px"></div>') +
      '<a class="sw-btn sw-btn--primary" href="' + escHtml(ctaHref) + '">' + escHtml(ctaLabel) + '</a>' +
    '</div>';
  if (opts.session) {
    return renderShell({
      title: escHtml(title) + ' — Skills Platform',
      user: { login: opts.session.login || '' },
      crumbs: [{ label: 'Home', href: '/dashboard' }, { label: title }],
      bodyContent: content
    });
  }
  return '<!doctype html>\n<html lang="en">\n<head>\n' +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escHtml(title) + ' — Skills Platform</title>\n' +
    ANTI_FLASH_SCRIPT + '\n' +
    '<style>' + DESIGN_SYSTEM_CSS + '</style>\n' +
    '</head>\n<body>\n<main>' + content + '</main>\n' +
    '<script src="/public/ui-feedback.js"></script>\n' +
    '</body>\n</html>';
}

// ihsi-s1: a value placed inside a <script> block. JSON.stringify leaves "<" as
// it is, so a stored "</script>" would end the block and start a new one.
function jsonForScript(value) {
  return String(JSON.stringify(value)).replace(/</g, '\\u003c');
}

module.exports = { renderShell, renderLoginPage, renderErrorPage, escHtml, jsonForScript, NAV_ITEMS, renderThemeToggle };
