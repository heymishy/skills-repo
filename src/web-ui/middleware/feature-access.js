'use strict';
// oiso-s2: who may see a feature known only by its name. A journey with a tenant belongs to that tenant. A feature
// with no journey, and a journey with no tenant, belong to the platform tenant.

function accessible(journey, session) {
  if (!session || !session.tenantId) return false;
  if (journey.tenantId != null) return journey.tenantId === session.tenantId;
  return session.tenantId === process.env.PLATFORM_TENANT_ID;
}

// Two tenants may use one name, so a lookup by name has to consider every journey that has it.
function journeysFor(store, slug) {
  const all = store.getJourneysByFeatureSlug ? store.getJourneysByFeatureSlug(slug) : [];
  if (all.length) return all;
  const one = store.getJourneyByFeatureSlug(slug);
  return one ? [one] : [];
}

/**
 * Which journey of this name a handler should show: the viewer's tenant's newest, else the newest with no tenant,
 * never another tenant's. Who may reach the handler at all is canSeeFeature, applied by the router.
 */
function viewerJourney(store, slug, session) {
  const tenantId = session && session.tenantId;
  const newest = store.getJourneyByFeatureSlug(slug);
  if (!newest) return null;
  if (newest.tenantId != null && newest.tenantId === tenantId) return newest;
  const all = store.getJourneysByFeatureSlug ? store.getJourneysByFeatureSlug(slug) : [];
  const candidates = all.length ? all : [newest];
  const pick = (test) => candidates.filter(test).pop() || null;
  return pick((j) => j.tenantId != null && j.tenantId === tenantId) || pick((j) => j.tenantId == null);
}

function canSeeFeature(store, slug, session) {
  const all = journeysFor(store, slug);
  if (all.length) return all.some((j) => accessible(j, session));
  return !!(session && session.tenantId) && session.tenantId === process.env.PLATFORM_TENANT_ID;
}

module.exports = { accessible, viewerJourney, canSeeFeature };
