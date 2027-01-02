'use strict';

// server.js — Node.js HTTP server entry point for web-ui
// Uses built-in http module — zero external npm dependencies.
// Session middleware, auth routes, health handler, and authGuard mounted here.

const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { URL } = require('url');

const { sessionMiddleware }                                          = require('./middleware/session');
const { handleRoot, handleWelcome, handleMermaidAsset, handleDrawflowJsAsset, handleDrawflowCssAsset } = require('./routes/public');      // lab-s1.2 / lab-s2.3 / csd-s1 / ic-s1
const { handleAuthGithub, handleAuthCallback, handleAuthGoogle, handleAuthGoogleCallback, handleLogout, authGuard } = require('./routes/auth');
const { handleArtefactRoute }                                        = require('./routes/artefact');
const { handleExportRoute, setExportDataSource }                     = require('./routes/export');    // rb-s4
const { realExportDataSource }                                       = require('./adapters/export-data-source'); // rb-s4
const { handleSignOff, handleArtefactRead }                             = require('./routes/sign-off');
const { healthCheckHandler }                                         = require('./routes/health');
const { versionHandler }                                             = require('./routes/version');
const { validateRequiredEnvVars, warnOnOptionalEnvVars }             = require('./config/validate-env');
const { checkModelRoutingDrift }                                     = require('./config/model-routing'); // psrc-verify-s3
const { handleGetActions, handleDashboard }                          = require('./routes/dashboard');
const { handleGetFeatureArtefacts, resolveFeatureSlugForRequest, handleGetIdeas, handlePostIdea, handleDeleteIdea, setIdeasStore } = require('./routes/features');
const { handleGetPlaybackList, handleGetPlaybackReview, handleGetPlaybackMedia } = require('./routes/playback'); // fpd-s3, fpd-s4
const { handleGetPlaybackEvidence, handlePostCaptureTarget, handlePostCaptureTrigger, handleGetCaptureScreenshot, handleGetCaptureVideo, handlePostCaptureAll, handlePostSignOff } = require('./routes/playback-evidence'); // ppc-s1, ppc-s2, ppc-s5, ppc-s7
const _ideasStorePg = require('./adapters/ideas-store-pg'); // idp-s1
const { handleGetAsBuiltDataModel }                                  = require('./routes/as-built-diagrams'); // csd-s5
const { handleGetAsBuiltSystemArchitecture }                         = require('./routes/as-built-system-architecture'); // csd-s7
const { handlePostAnnotation }                                       = require('./routes/annotation');   // wuce.8
const { handleExecuteSkill }                                         = require('./routes/execute');        // wuce.9
const { handleGetSkills, handlePostSession, handlePostAnswer, handleGetSessionState, handleCommitArtefact, handleResumeSession, handleGetSkillsHtml, handlePostSkillSessionHtml, handleGetQuestionHtml, handlePostAnswerHtml, handleAnswerRetiredHtml, handleGetCommitPreviewHtml, handlePostCommitHtml, handleGetResultHtml, registerHtmlSession, htmlGetNextQuestion, htmlGetPreview, htmlGetCommitPreviewChecked, htmlCommitSession, htmlGetCommitResult, htmlGetCompletePage, handleGetChatHtml, handlePostTurnHtml, handlePostTurnStreamHtml, handlePostAssumptionConfirm, handlePostMaterialityAction, handlePostCanvasEditHtml, setDbPool: setSkillsDbPool, _getSkillsNavContext, _getSessionOrRestore } = require('./routes/skills'); // wuce.13 / wuce.23 / wuce.24 / wuce.25 / dsq.3 / mfc.1 / mfc.3 / iwu.4 / dic.5 / npwe-s1
const { refusalFor } = require('./middleware/resource-access-gate'); // oiso-s1
const _gateJourneys = require('./modules/journey-store'); // oiso-s1
const { setLogger, setFetchOrgs, getFetchOrgs, setFetchOrgMembers, getOrgMembers } = require('./routes/auth'); // tir-s8: getOrgMembers/setFetchOrgMembers
const { setProviderAdapter, gitHubProviderAdapter, setGoogleUserInfoAdapter, _realFetchGoogleUserInfo } = require('./auth/oauth-adapter');  // lab-s1.3 provider registry wiring (D37 separate task)
const { setFetchPipelineState }                                      = require('./adapters/feature-list');
const { setFetchArtefactDirectory }                                  = require('./adapters/artefact-list');
const skillsAdapter                                                  = require('./adapters/skills');          // wuce.23 HTML form wiring
const { listAvailableSkills }                                        = require('../adapters/skill-discovery'); // wuce.23 skill list
const sessionManager                                                 = require('../modules/session-manager'); // wuce.23 session creation
const _path                                                          = require('path');                       // wuce.23 session ID extraction
const { handleGetJourney, handlePostJourney, handleDeleteJourney, handleGetJourneyResume, handleGetJourneyById, handleGetStageReview, handleGetJourneyStageView, handleGetJourneyStageReopen, handleGetStageConfirmBack, handlePostJourneyStageArtefact, handleGetReference, handlePostReference, handlePostReferenceUpload, handleGetReferenceModal, handleGetReferenceModalStart, handlePostReferenceModalSkip, handlePostGateConfirm, handleGetStories, handlePostStories, handleGetJourneyComplete, handleGetGateNotice, handleGetStageControls, handlePostEstimate, handlePostSpike, handlePatchSpike, handleGetTrace, handlePostDecisions, handlePostSideTripClarify, handleDeleteSideTrip, handleGetJourneyState, handleGetJourneyCollaboratorsPresence, handleGetJourneyStageVisibility, handlePostJourneyHeartbeat, handleGetJourneyPresenceStream, handleGetArtefactMergeStream, setFeatureEditsPool, handlePutJourneyDisplayName, setPipelineStateWriter, setValidate, setWriteTrace, handleGetWizard, handleGetWizardBootstrapped, handlePostWizardSelection, handleJourneys, setListJourneys, handlePostJourneyApprove, handlePostJourneyRegress } = require('./routes/journey'); // ougl.3 / owle.1-6 / wucp.4 / sdg.1 / bee.2 / bri-s1.5 / s3.4 / fdn-s1 / jsvr-s1 / ep2-s3 / ep2-s4 / ep3-s1
const pipelineStateWriterFactory                                     = require('./adapters/pipeline-state-writer'); // owle.6
const pipelineStateGithubWriterFactory                               = require('./adapters/pipeline-state-github-writer'); // wsd-s2
const { selectPipelineStateWriterFactory }                           = require('./adapters/pipeline-state-writer-selector'); // wsd-s2
const { setToolExecutor }                                            = require('./modules/tool-executor'); // wucp.3
const { setCreditsAdapter, getValidTenantIds }                       = require('./modules/credits');       // lab-s3.1 / story-1-organisation-entity
const { migrateOrganisationsSchema, backfillStandaloneOrganisations } = require('./modules/organisations'); // story-1-organisation-entity
const { setOrganisationsPool }                                       = require('./routes/auth');            // story-1-organisation-entity
const { migrateTenantAdminBootstrapSchema }                          = require('./modules/tenant-admin-bootstrap'); // tab-s1
const { setTenantAdminBootstrapPool }                                = require('./routes/auth'); // tab-s1
const { setTenantAdminBootstrapPool: setEmailTenantAdminBootstrapPool } = require('./routes/auth-email'); // tab-s1
const { migrateAgencyClientGrantsSchema }                            = require('./modules/agency-client-grants'); // story-2-relationship-grants-enforcement
const {
  migrateArtefactCommentsSchema,
  createComment: createArtefactComment,
  listCommentsForResource: listArtefactComments
} = require('./modules/artefact-comments'); // dsa-s1
const { migrateClientInvitationsSchema, redeemInvitation }           = require('./modules/client-invitations'); // story-3-self-service-provisioning
const { migrateTeamInvitationsSchema, redeemTeamInvitation }         = require('./modules/team-invitations'); // wsi-s1, wsi-s2
const { setSendInvitationEmail }                                     = require('./modules/invitation-email'); // story-3-self-service-provisioning (D37, AC5)
const { registerMagicLinkStrategy }                                  = require('./auth/magic-link-strategy'); // story-3-self-service-provisioning -- ONE shared strategy registration point (Story 4 extends via setVerifyCallback)
const { createAgencyProvisioningHandlers }                           = require('./routes/agency-provisioning'); // story-3-self-service-provisioning
const { setVerifyCallback }                                          = require('./auth/magic-link-strategy'); // story-4-dual-path-authentication -- extends Story 3's shared strategy, never re-registers
const clientLoginModule                                              = require('./modules/client-login');  // story-4-dual-path-authentication
const { createClientLoginHandlers }                                  = require('./routes/client-login');   // story-4-dual-path-authentication
const { createOrgConversionHandlers }                                = require('./routes/org-conversion');   // story-6-conversion-to-independent
const { createOrgActivationHandlers }                                = require('./routes/org-activation');  // story-asa-s1 -- closes the missing agency-activation gap
const _gcwCsrf                                                       = require('./middleware/csrf'); // gcw-s1 -- csrfGuard for the newly-wired mutating grant/comment routes
const { setPlanStateAdapter }                                        = require('./modules/tenant-plan');   // jlc-s1
const { migrateProductRepoColumns }                                  = require('./modules/product-repo');  // prc-s1.1
const { registerSelfAsProduct }                                       = require('./modules/platform-self-registration'); // pr-s1
const _errorCapture                                                   = require('./modules/error-capture'); // coha-s5
const _invalidIdError                                                 = require('./utils/invalid-id-error'); // uid-s1
const { setRepoAdapter, realCheckRepoAccess }                        = require('./adapters/repo-adapter'); // prc-s1.2 (D37 separate task)
const { setPipelineStateFetchAdapter, realFetchPipelineState, setPipelineStateBlobFetchAdapter, realFetchBlobBySha } = require('./adapters/pipeline-state-fetch-adapter'); // pr-s2, psbf-s1
const { setFetchRepoPath, realFetchRepoPath }                        = require('./adapters/artefact-fetcher'); // wugs-s1
const { wireTenantRulesReader, wireRuleFilePullRequests }            = require('./modules/tenant-rules-wiring'); // gac-s10b1c2, gac-s11b
const { createGuardrailPr, setGuardrailPrAdapter, realCreateGuardrailPr } = require('./adapters/guardrail-pr-adapter'); // wugs-s6
const { handlePostConnectRepo }                                      = require('./routes/product-repo');   // prc-s1.2
const { handlePostCheckout, handleGetBillingSuccess, handlePostStripeWebhook, setWebhookDbAdapter, handleGetBillingPortal, handleGetBillingPlanState } = require('./routes/billing'); // lab-s3.2 / lab-s3.4 / lab-s3.5 / bri-s3.5
const { handlePostErrorBridge, setGithubIssueAdapter, setStorePool } = require('./routes/error-bridge'); // coha-s6
const { createGithubAdapter } = require('./modules/error-bridge-github'); // coha-s6
const _errorBridgeStore = require('./modules/error-bridge-store'); // coha-s6
const { setStripeAdapter }                                           = require('./modules/stripe-client');  // lab-s3.2
const { creditsGuard, settleCredits }                                = require('./middleware/credits-guard'); // lab-s3.3 / crd-s1
const { handleEmailSignup, handleEmailLogin, setUserDb, setOrganisationsPool: setEmailOrganisationsPool } = require('./routes/auth-email'); // lab-s2.2 / story-1-organisation-entity follow-up
const { handleAuthStubGithub, handleAuthStubAudit }                  = require('./routes/auth-stub');         // a1-staging-safe-auth-stub
const { handleJourneySyncResolve, handleJourneySyncUpdate }         = require('./routes/internal-sync');     // css-s1
const { handleCaptureExchange }                                      = require('./routes/capture-worker-auth'); // ppc-s9 Task 2
const { setNonceStoreAdapter, realNonceStoreAdapter }                = require('./adapters/capture-nonce-store'); // ppc-s9 Task 1
const { setCaptureDispatchAdapter, realDispatchCaptureWorkflow, realCheckCaptureArtifact, realDownloadCaptureArtifact } = require('./adapters/capture-dispatch-adapter'); // ppc-s9 Task 3
const { setPasswordAdapter }                                         = require('./modules/password');         // lab-s2.2
const { setUserFlagsAdapter }                                        = require('./modules/user-flags');       // lab-s2.3
const { setGetRoleForTenant, getRoleForTenant, migrateTeamSchema, resolveRoleForPerson } = require('./modules/user-roles'); // tir-s1 / tir-s7 / sec-perf-s2
const { migrateIdentityLinksSchema } = require('./modules/identity-links'); // tir-s2
const { runMigrationOnce } = require('./modules/migration-tracker'); // smt-s1
const { wireGateCheckResults } = require('./modules/gate-check-results'); // gac-s4
const { handleStartGoogleLink, handleStartGithubLink, createLinkCallbackHandlers } = require('./routes/account-linking'); // tir-s2
const { createSettingsHandlers, handlePostThemeToggleClicked } = require('./routes/settings'); // c1 / si-s1
const { requireOperator }                                            = require('./middleware/require-operator'); // pas-s1
const { requireAdmin, setGetCurrentRole }                            = require('./middleware/require-admin'); // arl-s2 / sec-perf-s2
const { requireNonViewer, setLogger: setViewerGateLogger }           = require('./middleware/require-non-viewer'); // vrne-s1
const { adminCreditsGet, adminCreditsPost, adminSetPlanPost }        = require('./routes/admin-credits');     // arl-s3 / tpac-s1
const { adminMockGatewayGet, adminMockGatewayPost }                  = require('./routes/admin-mock-gateway'); // amgt-s1
const { handlePostProductNew, handlePostProductConfirm, handleGetDashboard: _handleGetDashboard, handleGetProductNew, handleGetProductsList, handleGetProductView, handleGetProductRoadmap, handleGetProductGuardrailsView, handleGetGuardrailsForm, handlePostGuardrailsForm, _trackPendingPr, handlePostRequestPromotion, handlePostOrgRepoSettings, handlePostProductSync, handleGetProductSyncStatus, handlePostProductFeature, handleGetProductKanban, handleGetOrgKanban, handlePostBoardAdvance, handleDeleteProduct, handlePostProductRepoCreate, handlePutProductEdit, handleGetProductModules, handlePostProductModule, handlePutProductModule, handleDeleteProductModule, handlePutEpicModule, handlePostBulkAssignFeatureModules, handlePostApprovePromotion, handlePostRejectPromotion, handleCreateGrant, handleListSharedProducts, handleGetSharedProduct, handleMutateSharedProduct, handleRevokeGrant, handleCreateSharedComment, handleListSharedComments, handleCreateAgencyComment, handleListAgencyComments } = require('./routes/products'); // psh-s3 / psh-s4 / psh-s6 / psh-s7 / prc-s4.2 / prc-s2.1 / prc-s4.1 / pr-s3 / a1 / a2 / a5 / tmc-s1 / s1.1 / wugs-s2 / wugs-s5 / wugs-s6 / wugs-s3 / wugs-s7 / wugs-s9 (smug-s1's handleGetProductStandardsTab removed, wugs-s11) / gcw-s1 -- story-2/story-5's already-built grant/comment handlers, wired for the first time
const { setModulesAdapter } = require('./adapters/modules-adapter'); // a1
const { setGenerateProductDraft }                                    = require('./adapters/product-draft');      // psh-s3
const { setCreateRepoAdapter, realCreateRepo }                       = require('./adapters/repo-adapter');       // prc-s2.1
const { setBootstrapAdapter, realBootstrapRepo }                     = require('./modules/repo-bootstrap');       // prc-s2.2
const { setListReposAdapter, realListRepos }                         = require('./adapters/repo-adapter');       // mtrr-s2
const { setArtefactCommitAdapter, realCommitArtefact, testCommitArtefact } = require('./adapters/artefact-commit-writer'); // das-s1 (testCommitArtefact: lpw-s3)
const { setProductContextAdapter }                                   = require('./product-context-adapter');      // psh-s5
const { setPostHogFlagsAdapter }                                     = require('./modules/posthog-flags');          // bri-s1.1
const { initPostHogFlagsClient }                                     = require('./modules/posthog-config');         // bri-s1.2
const { createTeamManagementHandlers, handleGetTeamMembersApi }       = require('./routes/team-management');       // tir-s3 / rtri-s1
const { createGithubOrgBulkAddHandlers }                             = require('./routes/github-org-bulk-add');   // tir-s5
const { setImpersonationAuditAdapter }                               = require('./adapters/impersonation-audit-adapter'); // d1
const { handlePostPodsCreate, handleGetPods }                        = require('./routes/pods'); // ep1-s1
const { migratePodsSchema }                                          = require('./modules/pod-store'); // ep1-s1
const { handlePostSetDefaultPod, handleGetFeaturePods, handlePostAssignFeaturePods, handleDeleteFeaturePodMember } = require('./routes/products'); // ep1-s2, ep4-s1 (products.js already required elsewhere in this file for its other handlers -- this is an additional named import from the same module)
const { migratePodAssignmentsSchema }                                = require('./modules/pod-assignment-store'); // ep1-s2
const { migrateFeatureCollaboratorsSchema, migrateFeatureCollaboratorRemovalsSchema } = require('./modules/feature-collaborator-store'); // ep1-s3, ep4-s1
const { createImpersonationHandlers }                                = require('./routes/impersonation');         // d1
const { handleGetSignals }                                           = require('./routes/signals');                // ep1-s2 (2026-09-28-weeb-ui-learnings-and-improvements -- distinct from the unrelated ep1-s2/pod-assignment-store above, which reuses the same generic slug)
const { handleGetGates, handleGetGateResults, handleGetWorkStatus, handleGetRuleFile, handlePostRulesRefresh, handleGetRepoWork, handleGetRepoWorkStatus } = require('./routes/gates'); // gac-s2, gac-s3, gac-s5a, gac-s10b1b, gac-s20, gac-s17b
const { handleGetRulesCheck, handlePostRulesCheck } = require('./routes/gates-rules-check'); // gac-s11a
const { handleGetSignalsPanelHtml, handlePostDismissSignal, handlePostUndismissSignal } = require('./routes/signals-panel');      // ep2-s1, sptu-s4
// cj-ep1-s1/cj-ep1-s2: customer journey entity creation + stage add
// (2026-10-05-customer-journey-as-first-class) -- NOT the same "ep1-s1"/"ep1-s2"
// as line 105's migratePodsSchema or line 110's signals-panel above, two
// completely unrelated features that happen to reuse the same generic
// story-slug shorthand.
const { handlePostJourneys, handleGetJourneyCanvas, handlePostJourneyStage, handlePatchJourneyStage, handlePatchJourneyStagesOrder, handleGetCustomerJourneysList, handlePostFeatureMapping, handleDeleteFeatureMapping, handlePatchJourneyStagePosition, handlePostPlaceholderFeature, handleTriggerPlaceholderFeature, handlePatchJourneyPersona, handleGetAiFieldSuggestion } = require('./routes/journeys');
const { setGenerateAiFieldSuggestion, realGenerateAiFieldSuggestion } = require('./adapters/field-suggestion-ai'); // jae-s4
const { setGenerateCaptionsAndTranscript, realGenerateCaptionsAndTranscript } = require('./adapters/caption-transcript'); // fpd-s2

const PORT = process.env.PORT || 3000;
const GITHUB_API_BASE = process.env.GITHUB_API_BASE_URL || 'https://api.github.com';

// psh-s3: module-level pool reference for product routes (assigned inside DATABASE_URL block)
let _pshPool = null;

// lpw-s3: the journey-persistence stand-in the test seed routes install (setPgAdapterForTesting takes precedence over
// the fake-database sync wired at startup). It used to be a no-op saveJourney in the ppc-s5 and actr-s2 seeds, so once
// either ran, every journey created afterwards never reached the fake journeys table and never appeared on a board
// (the board specs failed whenever actr-s2 ran before them). This keeps the sync: it writes the same row the startup
// adapter writes, and does nothing only when the real database (not the fake) is in use.
function _fakeDbSaveJourney(journey) {
  if (_pshPool && typeof _pshPool._upsertJourney === 'function') {
    return _pshPool._upsertJourney({
      journey_id: journey.journeyId,
      tenant_id: journey.tenantId || null,
      product_id: journey.productId || null,
      feature_slug: journey.featureSlug,
      stage: journey.activeSkill || null,
      active_session_id: journey.activeSessionId || null
    });
  }
  return undefined;
}

// ppc-s5 (Task 8, E2E lazy-load/no-layout-shift spec): per-journeyId DoD
// "AC Coverage" content for /test/seed-ppc-s5-journey below. A Map (not a
// single last-value variable) so two journeys seeded independently in the
// same E2E webServer process (shared across all Playwright workers) each see
// only their OWN seeded content when journey-store.js's getArtefactsForJourney
// is called -- avoids the same class of cross-test clobbering risk already
// called out on /test/seed-pending-action's action-queue overrides above.
let _ppcS5DodContentByJourney = new Map();

// actr-s2 (live-browser-render-check E2E fixture, /test/seed-actr-s2-journey
// below): per-featureSlug DoD "AC Coverage" content, mirroring
// _ppcS5DodContentByJourney immediately above -- keyed by featureSlug rather
// than journeyId since playback-evidence.js's own _fetchArtefact call site
// (_getDodAcList) only has featureSlug + artefactType in scope, not journeyId.
let _actrS2DodContentByFeatureSlug = new Map();

// tir-s2: module-level handler references for /settings/link-account (assigned
// inside the DATABASE_URL block, same pattern as _pshPool above — this route is
// real-Postgres-only, matching tir-s1's own migrateTeamSchema/getRoleForTenant
// wiring, which has no NODE_ENV=test fallback either).
let _handleGoogleLinkCallback = null;
let _handleGithubLinkCallback = null;

// c1: module-level handler reference for /settings (assigned inside the
// DATABASE_URL block, same pattern as _handleGoogleLinkCallback above --
// real-Postgres-only, no NODE_ENV=test fallback, matching tir-s2's own
// wiring precedent).
let _handleGetSettings = null;

// si-s2: module-level handler reference for POST /settings/locale-preference,
// same real-Postgres-only wiring pattern as _handleGetSettings above.
let _handlePostLocalePreference = null;

// tir-s3: module-level handler reference for /team/members + /api/team/members
// (assigned inside the DATABASE_URL block, same pattern as
// _handleGoogleLinkCallback above — real-Postgres-only, no NODE_ENV=test
// fallback either, matching tir-s1/tir-s2's own wiring precedent).
let _teamManagementHandlers = null;
let _githubOrgBulkAddHandlers = null;

// d1: module-level handler reference for /admin/impersonate + the reason-gated
// start endpoint (assigned inside the DATABASE_URL block, same pattern as
// _teamManagementHandlers above — real-Postgres-only, no NODE_ENV=test fallback).
let _impersonationHandlers = null;

// story-3-self-service-provisioning: module-level handler reference for the
// agency/clients routes and /invite/redeem (assigned inside the
// DATABASE_URL block, same pattern as _impersonationHandlers above --
// real-Postgres-only, no NODE_ENV=test fallback).
let _agencyProvisioningHandlers = null;

// story-4-dual-path-authentication: module-level handler reference for the
// /auth/magic-link routes (assigned inside the DATABASE_URL block, same
// pattern as _agencyProvisioningHandlers above).
let _clientLoginHandlers = null;

// story-6-conversion-to-independent: module-level handler reference for
// /organisations/convert (assigned inside the DATABASE_URL block, same
// pattern as _agencyProvisioningHandlers above -- real-Postgres-only, no
// NODE_ENV=test fallback). Wired as a real, reachable URL (not left unwired
// like Story 2/5's own backend-enforcement handlers) because this is a
// genuine self-service UI flow, mirroring Story 3's precedent, now that
// Story 3 has resolved the Client-org session-shape ambiguity Story 2/5
// flagged for their own handlers (see decisions.md).
let _orgConversionHandlers = null;
let _orgActivationHandlers = null;

// Wire up console logger for auth events (login, logout, state_mismatch)
const _ts = () => new Date().toISOString();
setLogger({
  info: (event, data) => console.log(`[auth] ${event}`, JSON.stringify(Object.assign({ timestamp: _ts() }, data))),
  warn: (event, data) => console.warn(`[auth] ${event}`, JSON.stringify(Object.assign({ timestamp: _ts() }, data)))
});

// vrne-s1 — wire the viewer-write-block gate's audit logger. requireAdmin's
// own setLogger is never called in this file either (confirmed: it silently
// uses its no-op default in production) -- this is the first gate in this
// file to wire a real audit logger, using a simple structured-JSON console
// log matching this repo's existing structured-lifecycle-log-events
// convention (see .github/standards/web-ui/web-ui-patterns.md).
setViewerGateLogger({
  warn: function(event, data) { console.log(JSON.stringify(Object.assign({ event: event }, data))); }
});
console.log('[vrne-s1] viewer-gate audit logger wired');

// lab-s1.3 / D37 mandatory separate wiring task — wire real GitHub provider adapter
// routes/auth.js also wires this at module load for direct-require compat, but server.js
// must wire it explicitly so AC6 is independently verifiable.
setProviderAdapter(gitHubProviderAdapter);
console.log('[auth] provider registry initialised');

// lab-s2.1 / D37 mandatory separate wiring task — wire real Google userinfo adapter
// Only wired when GOOGLE_CLIENT_ID is set; no-op (throwing stub retained) when absent.
if (process.env.GOOGLE_CLIENT_ID) {
  setGoogleUserInfoAdapter(_realFetchGoogleUserInfo);
  console.log('[auth] google oauth registered');
}

// prc-s1.2 / D37 mandatory separate wiring task — wire the real GitHub
// repo-access-check adapter. Never wired in NODE_ENV=test (tests call
// setRepoAdapter() themselves with a mock); the throwing stub stays active
// there, matching the pattern already used by the lab-s1.3 provider
// registry and lab-s2.1 Google adapter wiring blocks above.
if (process.env.NODE_ENV !== 'test') {
  setRepoAdapter(realCheckRepoAccess);
  console.log('[products] repo adapter wired');
}

// pr-s2 / D37 mandatory separate wiring task -- wire the real GitHub
// Contents API adapter for fetching a connected repo's pipeline-state.json.
// Never wired in NODE_ENV=test (tests call setPipelineStateFetchAdapter()
// themselves with a mock); the throwing stub stays active there, matching
// the pattern already used by the prc-s1.2/prc-s2.1 adapters above.
if (process.env.NODE_ENV !== 'test') {
  setPipelineStateFetchAdapter(realFetchPipelineState);
  console.log('[pr-s2] pipeline-state fetch adapter wired');
  setPipelineStateBlobFetchAdapter(realFetchBlobBySha);
  console.log('[psbf-s1] pipeline-state blob fetch adapter wired');
}

// wugs-s1 / D37 mandatory separate wiring task -- wire the real GitHub
// Contents API adapter for fetching arbitrary repo files/folders (guardrails
// and standards content). Never wired in NODE_ENV=test (tests call
// setFetchRepoPath() themselves with a mock); the throwing stub stays active
// there, matching the pattern already used by the adapters above.
if (process.env.NODE_ENV !== 'test') {
  setFetchRepoPath(realFetchRepoPath);
  console.log('[wugs-s1] repo-path fetch adapter wired');
  // gac-s10b1c2: the organisation's rule file reader and its repository reachability check, on the same repo-path adapter.
  wireTenantRulesReader();
  console.log('[gac-s10b1c2] rule file reader wired');
  // gac-s11b: the pull requests that change the rule file (a read only GraphQL transport, the person's own token).
  wireRuleFilePullRequests();
  console.log('[gac-s11b] rule file pull request reader wired');
  setGuardrailPrAdapter(realCreateGuardrailPr);
  console.log('[wugs-s6] guardrail PR adapter wired');
}

// jae-s4 / D37 mandatory separate wiring task -- wire the real LLM-based
// field-suggestion adapter (reuses skill-turn-executor.js's own Anthropic
// call path unmodified, per ADR-026). Never wired in NODE_ENV=test (tests
// call setGenerateAiFieldSuggestion() themselves with a mock), matching the
// pattern already used by the adapters above.
if (process.env.NODE_ENV !== 'test') {
  setGenerateAiFieldSuggestion(realGenerateAiFieldSuggestion);
  console.log('[jae-s4] AI field-suggestion adapter wired');
}

// fpd-s2 / D37 mandatory separate wiring task -- wire the real caption/
// transcript adapter (derives captions/transcript from the scripted
// interaction-sequence text, no external speech-to-text provider -- see
// decisions.md). Never wired in NODE_ENV=test (tests call
// setGenerateCaptionsAndTranscript() themselves with a mock), matching the
// pattern already used by the adapters above.
if (process.env.NODE_ENV !== 'test') {
  setGenerateCaptionsAndTranscript(realGenerateCaptionsAndTranscript);
  console.log('[fpd-s2] Caption/transcript adapter wired');
}

// rb-s4 / D37 mandatory separate wiring task -- wire the real export
// data-source adapter (reuses fetchArtefact + realFetchPipelineState under
// the hood, so it is byte-identical with handleArtefactRoute's own fetch
// path -- AC4). Never wired in NODE_ENV=test (tests call
// setExportDataSource() themselves with a mock or with realExportDataSource
// directly against a mocked global.fetch); the throwing stub stays active
// there, matching the pattern already used by the adapters above.
if (process.env.NODE_ENV !== 'test') {
  setExportDataSource(realExportDataSource);
  console.log('[rb-s4] export data source adapter wired');
}

// mtrr-s1 -- wire the DB pool ownerRepoForFeature needs for its tenant-scoped
// products/journeys lookup (replaces the old single-repo env-var helper).
// Not a D37 stub-throw pair (DoR H-ADAPTER: N/A -- this isn't a swappable
// adapter, it's the pool export-data-source.js's own internal lookup needs),
// mirroring routes/auth.js's setOrganisationsPool: pool handed in once at
// startup via its own dedicated Pool instance, matching the repeated
// if(DATABASE_URL){ new Pool(...); set...(pool) } pattern every other
// Postgres-backed adapter in this file already follows (see credits/
// session-turns/user-roles wiring above).
if (process.env.DATABASE_URL) {
  const { Pool: _ExportDataSourcePool } = require('pg');
  const _exportDataSourcePool = new _ExportDataSourcePool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  require('./adapters/export-data-source').setDbPool(_exportDataSourcePool);
  console.log('[mtrr-s1] export data source DB pool wired');
}

// npwe-s1 / D37 mandatory separate wiring task -- wire the real Postgres pool
// routes/skills.js's own setDbPool/getDbPool needs for its Products-sidebar
// nav-context resolution (13 skill-chat-session render call sites). Own
// dedicated Pool instance, same if(DATABASE_URL){ new Pool(...); set...(pool) }
// pattern as every other Postgres-backed adapter in this file (mtrr-s1's
// export-data-source.js wiring immediately above is the exact precedent this
// story's DoR names). Distinct from _pshPool (assigned further below): that
// pool is threaded explicitly through server.js's own per-route dispatch
// calls for journey.js/products.js; this story deliberately avoids adding a
// 14th/15th such threaded parameter for skills.js's 13 call sites, per the
// D37 module-level pattern decisions.md records for this story.
if (process.env.DATABASE_URL) {
  const { Pool: _SkillsNavPool } = require('pg');
  const _skillsNavPool = new _SkillsNavPool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  setSkillsDbPool(_skillsNavPool);
  console.log('[npwe-s1] skills.js Products-nav DB pool wired');
}

// prc-s2.1 / D37 mandatory separate wiring task -- wire the real GitHub
// repo-creation adapter (a distinct adapter from prc-s1.2's repo-access-check
// adapter above -- setCreateRepoAdapter/getCreateRepoAdapter, not
// setRepoAdapter/getRepoAdapter, so the two stories' wiring calls never
// collide). Never wired in NODE_ENV=test (tests call setCreateRepoAdapter()
// themselves with a mock); the throwing stub stays active there.
if (process.env.NODE_ENV !== 'test') {
  setCreateRepoAdapter(realCreateRepo);
  console.log('[repo-adapter] createRepo wired');
}

// prc-s2.2 / D37 mandatory separate wiring task -- wire the real GitHub
// bootstrap adapter (Git Data API tree/blob/commit orchestration), a
// distinct adapter from prc-s2.1's repo-creation adapter above --
// setBootstrapAdapter/getBootstrapAdapter, not
// setCreateRepoAdapter/getCreateRepoAdapter, so the two stories' wiring
// calls never collide. Never wired in NODE_ENV=test (tests call
// setBootstrapAdapter() themselves with a mock); the throwing stub stays
// active there.
if (process.env.NODE_ENV !== 'test') {
  setBootstrapAdapter(realBootstrapRepo);
  console.log('[repo-bootstrap] bootstrapRepo wired');
}

// mtrr-s2 / D37 mandatory separate wiring task -- wire the real GitHub
// list-accessible-repos adapter (a third, distinct adapter from prc-s1.2's
// repo-access-check and prc-s2.1's repo-creation adapters above --
// setListReposAdapter/getListReposAdapter, so none of the three stories'
// wiring calls collide). Never wired in NODE_ENV=test (tests call
// setListReposAdapter() themselves with a mock); the throwing stub stays
// active there.
if (process.env.NODE_ENV !== 'test') {
  setListReposAdapter(realListRepos);
  console.log('[repo-adapter] listRepos wired');
}

// das-s1 / D37 mandatory separate wiring task -- wire the real GitHub
// artefact-commit adapter (a fourth, distinct adapter from prc-s1.2's
// repo-access-check, prc-s2.1's repo-creation, and mtrr-s2's list-repos
// adapters above -- setArtefactCommitAdapter/getArtefactCommitAdapter, so
// none of the four stories' wiring calls collide). Never wired in
// NODE_ENV=test (tests call setArtefactCommitAdapter() themselves with a
// mock); the throwing stub stays active there.
if (process.env.NODE_ENV !== 'test') {
  setArtefactCommitAdapter(realCommitArtefact);
  console.log('[artefact-commit-writer] commitArtefact wired');
} else if (process.env.E2E_STUB_ARTEFACT_COMMIT === 'true') {
  // lpw-s3 (D37 rule 3, wiring as its own task): the browser specs need a stage to be completable on the test
  // server (the board's Advance runs gate-confirm, which commits the artefact). Opt-in only, test mode only:
  // without E2E_STUB_ARTEFACT_COMMIT the throwing default stays active, exactly as before.
  setArtefactCommitAdapter(testCommitArtefact);
  console.log('[artefact-commit-writer] test-mode commit stub wired (E2E_STUB_ARTEFACT_COMMIT=true)');
}

// ppc-s9 Tasks 1 & 3 (D37 rule 3 -- wiring is its own task, distinct from the
// adapter/handler work itself): the two new D37 adapters this story
// introduced (nonce-store, GitHub-dispatch) must be wired to their real
// implementations the same way every other adapter in this file is -- never
// under NODE_ENV=test (tests call set*Adapter() themselves with a mock); the
// throwing stub stays active there. Without this block, every real capture
// trigger in production hits the "Adapter not wired" stub and 502s.
// Also active when WIRE_CAPTURE_ADAPTERS=true -- mirrors WIRE_SKILL_ADAPTERS
// above, so a test can exercise the real wiring closure (proving it routes
// to the real implementation, not the stub) without flipping NODE_ENV away
// from 'test' and destabilising this file's other test-mode bootstrap paths.
if (process.env.NODE_ENV !== 'test' || process.env.WIRE_CAPTURE_ADAPTERS === 'true') {
  setNonceStoreAdapter(realNonceStoreAdapter);
  setCaptureDispatchAdapter({
    dispatchCaptureWorkflow: realDispatchCaptureWorkflow,
    checkCaptureArtifact: realCheckCaptureArtifact,
    downloadCaptureArtifact: realDownloadCaptureArtifact
  });
  console.log('[capture-nonce-store] nonceStoreAdapter wired');
  console.log('[capture-dispatch-adapter] captureDispatchAdapter wired');
}

// bri-s1.2 — wire the real PostHog flags client into the bri-s1.1 adapter contract,
// using the env-appropriate project key (staging vs production). Never active under
// NODE_ENV=test (consistent with the other adapter-wiring blocks in this file); a
// missing/misconfigured key logs a clear, key-value-free error and does not crash
// the process (AC4) — it never falls back to the other environment's key.
if (process.env.NODE_ENV !== 'test') {
  const _postHogEnvName = process.env.NODE_ENV === 'staging' ? 'staging' : 'production';
  initPostHogFlagsClient(_postHogEnvName, process.env, {
    setPostHogFlagsAdapter: setPostHogFlagsAdapter,
    logger: console
  });
} else {
  // bri-s1.5 fix-forward: no real PostHog keys exist in CI/E2E environments, so the real
  // client above is never wired under NODE_ENV=test. Once bri-s1.5 added an isEnabled()
  // check to handleGetProductKanban/handleGetOrgKanban, any E2E spec that boots this server
  // (every Playwright spec does) started hitting the D37 stub-throw default (posthog-flags.js
  // AC2) the moment it reached a flag-gated route. Wire a fake adapter that defaults flags
  // open (true) so E2E specs written before the flag existed (psh-s6, psh-s7) and specs that
  // need to reach the real downstream logic (bri-s3.4 cross-tenant isolation) all still work,
  // exactly as if the flag were fully rolled out.
  setPostHogFlagsAdapter({
    evaluateFlag: async function() { return true; },
    groupIdentify: async function() {}
  });
}

// Wire skill list + session creation — active in production AND when
// WIRE_SKILL_ADAPTERS=true (used by playwright.local.config.js to test adapter
// wiring while keeping NODE_ENV=test for session seeding).
// Both operations are filesystem-only and require no GitHub token.
if (process.env.NODE_ENV !== 'test' || process.env.WIRE_SKILL_ADAPTERS === 'true') {
  const _repoRoot = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
  skillsAdapter.setListSkills(async function(_token) {
    return listAvailableSkills(_repoRoot);
  });
  skillsAdapter.setCreateSession(async function(skillName, _token, priorArtefacts) {
    const sessionPath = sessionManager.createSession('html-' + skillName);
    const id = _path.basename(sessionPath);
    registerHtmlSession(id, sessionPath, skillName, priorArtefacts ? { priorArtefacts: priorArtefacts } : undefined);
    return { id };
  });
  skillsAdapter.setGetNextQuestion(async function(skillName, sessionId, _token) {
    return htmlGetNextQuestion(skillName, sessionId);
  });
  skillsAdapter.setGetCommitPreview(async function(skillName, sessionId, _token) {
    return htmlGetCommitPreviewChecked(skillName, sessionId); // cpv-s1: 404 for an unknown or empty session
  });
  skillsAdapter.setCommitSession(async function(skillName, sessionId, token, login) {
    const name = login || 'web-ui';
    return htmlCommitSession(skillName, sessionId, token, { name, email: name + '@users.noreply.github.com' });
  });
  // scr-s1 (D37 wiring task): getCommitResult was never wired, so every redirect after a commit landed on a 500.
  skillsAdapter.setGetCommitResult(async function(skillName, sessionId, _token) {
    return htmlGetCommitResult(skillName, sessionId);
  });

  // wucp.3 — wire real fs adapter for tool execution loop (read_file / list_dir)
  const _repoRootForTools = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
  setToolExecutor(function(verb, resolvedPath) {
    var _fs = require('fs');
    if (verb === 'list_dir') {
      return _fs.readdirSync(resolvedPath).join('\n');
    }
    return _fs.readFileSync(resolvedPath, 'utf8');
  });

  // mfc.1 — wire real Copilot API executor for model-first chat turns
  const { skillTurnExecutor: realSkillTurnExecutor, skillTurnExecutorStream: realSkillTurnExecutorStream } = require('../modules/skill-turn-executor');
  const { setSkillTurnExecutorAdapter, setSkillTurnExecutorStreamAdapter, setSessionStore: _setSessionStore, _setHtmlSession: _restoreHtmlSession, startSessionEviction } = require('./routes/skills');
  setSkillTurnExecutorAdapter(realSkillTurnExecutor);
  setSkillTurnExecutorStreamAdapter(realSkillTurnExecutorStream);
  // _nextQuestionExecutorAdapter and _sectionDraftExecutorAdapter are no-ops (AC9 — mfc.1);
  // no wiring required.

  // res-s3 / D37 mandatory separate wiring task — wire the real
  // materiality-check implementation to res-s2's setMaterialityCheckHook adapter
  const { setMaterialityCheckHook } = require('./routes/skills');
  const { runMaterialityCheck } = require('./modules/materiality-check');
  setMaterialityCheckHook(runMaterialityCheck);

  // wsm.1 — wire disk session persistence adapter and restore sessions on startup
  const _diskSessionStoreAdapter = require('./adapters/session-store');
  _setSessionStore(_diskSessionStoreAdapter);
  _diskSessionStoreAdapter.loadSessions(_restoreHtmlSession);

  // wsm.2 — prune stale skill sessions from in-process _sessionStore hourly
  startSessionEviction();

  // jdsk.1 — wire journey disk adapter and reload journeys from workspace/journeys/
  const _journeyStore = require('./modules/journey-store');
  const _journeyRoot  = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
  if (process.env.DATABASE_URL) {
    // p3.1 — Postgres journey persistence (Neon free tier, see Decision 9)
    const _journeyPg = require('./adapters/journey-store-pg');
    _journeyStore.setPgAdapter(_journeyPg);
    // Auto-migrate schema on startup then load journeys (CREATE TABLE IF NOT EXISTS is idempotent)
    _journeyPg.migrateSchema()
      .then(function() { return _journeyStore.loadAllFromPg(); })
      .catch(function(err) {
        console.error('[server] Postgres startup failed:', err.message);
      });
  } else {
    const _journeyDisk = require('../modules/journey-disk');
    _journeyStore.setDiskAdapter(_journeyDisk);
    _journeyStore.loadAllFromDisk(_journeyRoot);
  }

  // bee.2 — Task 3: wire listJourneys adapter for GET /journeys (D37 separate wiring task)
  {
    const _journeyStoreForBee2 = require('./modules/journey-store');
    const _journeyRootForBee2  = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
    setListJourneys(async function(tenantId) {
      var all = _journeyStoreForBee2.listJourneys(_journeyRootForBee2);
      return tenantId ? all.filter(function(j) { return j.tenantId === tenantId; }) : all;
    });
  }

  // lab-s3.1 — Wire credits DB adapter (D37 mandatory separate wiring task)
  // lab-s3.4 — Wire webhook DB adapter to same Postgres pool (stripe_events idempotency table)
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const _creditsPool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
    _pshPool = _creditsPool; // psh-s3: wire pool for product creation routes
    setFeatureEditsPool(_pshPool); // ep2-s4 Task 5 (D37 separate wiring task) -- feature_edits attribution recording
    setCreditsAdapter(_creditsPool);
    console.log('Credits DB adapter wired');
    setWebhookDbAdapter(_creditsPool); // same pool — stripe_events in same DB as credits
    console.log('Webhook DB adapter wired (idempotency)');
    // Auto-migrate credits and stripe_events tables on startup (CREATE TABLE IF NOT EXISTS is idempotent)
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS credits (
        tenant_id  VARCHAR PRIMARY KEY,
        balance    INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).then(function() { console.log('credits table ready'); })
      .catch(function(err) { console.error('credits table migration failed:', err.message); });
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS stripe_events (
        stripe_event_id VARCHAR PRIMARY KEY
      )
    `).then(function() { console.log('stripe_events table ready'); })
      .catch(function(err) { console.error('stripe_events table migration failed:', err.message); });
    // jlc-s1 — Wire tenant plan-state DB adapter (D37 mandatory separate wiring task).
    // Same pool as credits/stripe_events — persists bri-s3.5's paid-plan bypass so it
    // survives a server restart instead of living only in an in-memory Map.
    setPlanStateAdapter(_creditsPool);
    console.log('Tenant plan-state DB adapter wired');
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS tenant_plan (
        tenant_id  VARCHAR PRIMARY KEY,
        plan       VARCHAR NOT NULL DEFAULT 'trial',
        status     VARCHAR NOT NULL DEFAULT 'active',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).then(function() { console.log('tenant_plan table ready'); })
      .catch(function(err) { console.error('tenant_plan table migration failed:', err.message); });
    // arl-s5 — Auto-migrate credit_audit_log table (immutable audit trail for admin credit
    // adjustments). No new adapter wiring — queried through the same _creditsPool already
    // wired via setCreditsAdapter above.
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS credit_audit_log (
        id              BIGSERIAL PRIMARY KEY,
        tenant_id       VARCHAR NOT NULL,
        admin_id        VARCHAR NOT NULL,
        delta           INTEGER NOT NULL,
        balance_before  INTEGER,
        balance_after   INTEGER,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `).then(function() { console.log('credit_audit_log table ready'); })
      .catch(function(err) { console.error('credit_audit_log table migration failed:', err.message); });
    // coha-s6 -- error bridge: store pool, boot migration, and the real GitHub adapter (D37 wiring, own task).
    // The adapter is wired only when its token and repo are configured and valid; otherwise the throwing stub stays and
    // the route answers 503 "not wired". createGithubAdapter's error messages never hold the token or any config value.
    setStorePool(_creditsPool);
    _errorBridgeStore.ensureTable(_creditsPool)
      .then(function() { console.log('production_error_issues table ready'); })
      .catch(function(err) { console.error('production_error_issues table migration failed:', err.message); });
    if (process.env.ERROR_BRIDGE_GITHUB_TOKEN && process.env.ERROR_BRIDGE_REPO) {
      try {
        setGithubIssueAdapter(createGithubAdapter({
          token: process.env.ERROR_BRIDGE_GITHUB_TOKEN,
          repo: process.env.ERROR_BRIDGE_REPO,
          apiBase: process.env.ERROR_BRIDGE_GITHUB_API_BASE // test-only override; unset in production
        }));
        console.log('Error bridge GitHub adapter wired');
      } catch (err) {
        console.error('Error bridge GitHub adapter NOT wired: ' + err.message);
      }
    } else {
      console.warn('Error bridge GitHub adapter NOT wired: set ERROR_BRIDGE_GITHUB_TOKEN and ERROR_BRIDGE_REPO');
    }
    // ep1-s1 — Auto-migrate customer_journeys table (D37: no new adapter wiring --
    // queried through the same _creditsPool already wired above). SQL copied
    // verbatim from scripts/migrate-schema-journeys.js (that script is not
    // present in the deployed image at all -- see Dockerfile's own explicit
    // COPY allowlist -- so this inline statement is the only way the table
    // actually gets created in a genuinely fresh real environment; staging and
    // production already have it from this session's own manual verification
    // runs, but a new environment would not without this). Named customer_journeys,
    // not journeys, to avoid colliding with the platform's own pre-existing
    // journeys table (journey-store-pg.js) -- see ep5-s3 decisions.md D4.
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS customer_journeys (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        product_id UUID REFERENCES products(product_id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).then(function() {
      return _creditsPool.query(`CREATE INDEX IF NOT EXISTS idx_customer_journeys_tenant_id ON customer_journeys(tenant_id)`);
    }).then(function() {
      // jcx-s4 -- new end-customer persona concept (distinct from this
      // platform's own pipeline-discovery personas), confirmed via an
      // ADR-026 reuse-check. Nullable -- a journey with no persona set yet
      // falls through to the suggestion-editor UI, not an error.
      return _creditsPool.query(`ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS persona_name TEXT`);
    }).then(function() {
      return _creditsPool.query(`ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS persona_role TEXT`);
    }).then(function() {
      return _creditsPool.query(`ALTER TABLE customer_journeys ADD COLUMN IF NOT EXISTS persona_goal TEXT`);
    }).then(function() { console.log('customer_journeys table ready'); })
      .catch(function(err) { console.error('customer_journeys table migration failed:', err.message); });
    // csb-s1 — Auto-migrate customer_journey_stages table (D37: no new adapter
    // wiring -- queried through the same _creditsPool already wired above).
    // SQL copied verbatim from scripts/migrate-schema-journeys.js (not present
    // in the deployed image -- see the customer_journeys comment above for why
    // this inline statement is the only way the table gets created in a
    // genuinely fresh environment). This table is ep1-s2's own dependency --
    // that story shipped without wiring it, relying on ep5-s3's one-time
    // manual script run against staging/production instead.
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS customer_journey_stages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        journey_id UUID NOT NULL REFERENCES customer_journeys(id) ON DELETE CASCADE,
        tenant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        position INTEGER NOT NULL,
        description TEXT,
        customer_actions TEXT,
        touchpoints TEXT,
        channel TEXT,
        emotion TEXT,
        pain_points TEXT,
        opportunities TEXT,
        moment_of_truth BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).then(function() {
      return _creditsPool.query(`CREATE INDEX IF NOT EXISTS idx_customer_journey_stages_journey_id ON customer_journey_stages(journey_id)`);
    }).then(function() {
      return _creditsPool.query(`CREATE INDEX IF NOT EXISTS idx_customer_journey_stages_tenant_id ON customer_journey_stages(tenant_id)`);
    }).then(function() {
      // ic-hotfix1 -- ic-s2 added position_x/position_y via
      // scripts/migrate-schema-journeys.js, which is never copied into the
      // deployed image (see the Dockerfile's own COPY allowlist -- scripts/
      // is not in it, same reason the customer_journeys/customer_journey_stages
      // CREATE TABLE statements above are duplicated inline rather than left
      // to only live in that script). That script's own ADD COLUMN statements
      // were never mirrored here, so every deployed environment's
      // customer_journey_stages table was missing these two columns,
      // breaking every GET /journeys/:id canvas page view with a real
      // "column position_x does not exist" error (confirmed live on
      // wuce-staging.fly.dev, 2026-10-11). Column definitions copied verbatim
      // from scripts/migrate-schema-journeys.js to stay identical.
      return _creditsPool.query(`ALTER TABLE customer_journey_stages ADD COLUMN IF NOT EXISTS position_x DOUBLE PRECISION`);
    }).then(function() {
      return _creditsPool.query(`ALTER TABLE customer_journey_stages ADD COLUMN IF NOT EXISTS position_y DOUBLE PRECISION`);
    }).then(function() { console.log('customer_journey_stages table ready'); })
      .catch(function(err) { console.error('customer_journey_stages table migration failed:', err.message); });
    // ic-hotfix1 -- feature_customer_journey_stage_mappings (ep2-s3) has the
    // exact same gap as position_x/position_y above: it is only ever created
    // in scripts/migrate-schema-journeys.js, never mirrored into this file's
    // own inline migration path, so a genuinely fresh deployed environment
    // (one that never had that script run against it manually) would 500
    // every GET /journeys/:id canvas page view with "relation
    // feature_customer_journey_stage_mappings does not exist" the moment it
    // reached ep2-s3's own mappings query -- the very next failure after the
    // position_x one this fix addresses. Column/index definitions copied
    // verbatim from scripts/migrate-schema-journeys.js.
    _creditsPool.query(`
      CREATE TABLE IF NOT EXISTS feature_customer_journey_stage_mappings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        journey_stage_id UUID NOT NULL REFERENCES customer_journey_stages(id) ON DELETE CASCADE,
        journey_id UUID NOT NULL REFERENCES customer_journeys(id) ON DELETE CASCADE,
        tenant_id TEXT NOT NULL,
        feature_slug TEXT NOT NULL,
        metric_keys JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).then(function() {
      return _creditsPool.query(`CREATE INDEX IF NOT EXISTS idx_fjs_mappings_stage_id ON feature_customer_journey_stage_mappings(journey_stage_id)`);
    }).then(function() {
      return _creditsPool.query(`CREATE INDEX IF NOT EXISTS idx_fjs_mappings_tenant_id ON feature_customer_journey_stage_mappings(tenant_id)`);
    }).then(function() {
      // jcx-s1 -- distinguishes an intentional placeholder (operator-named
      // feature slot, not yet built) from a real, linked mapping. Existing
      // rows implicitly mean "linked" (default), matching their own
      // pre-jcx-s1 meaning exactly -- no backfill needed.
      return _creditsPool.query(`ALTER TABLE feature_customer_journey_stage_mappings ADD COLUMN IF NOT EXISTS mapping_state TEXT NOT NULL DEFAULT 'linked'`);
    }).then(function() {
      // jcx-s2 -- links a placeholder mapping to the real feature slug its
      // own trigger created, so the conversion-check (handleGetJourneyCanvas)
      // can find "this mapping's own discovery.md" without guessing. Set by
      // handleTriggerPlaceholderFeature at trigger time; read (never
      // written) by the conversion-check. Null for every mapping that was
      // never triggered (a real/linked mapping, or a placeholder never
      // clicked).
      return _creditsPool.query(`ALTER TABLE feature_customer_journey_stage_mappings ADD COLUMN IF NOT EXISTS triggered_feature_slug TEXT`);
    }).then(function() { console.log('feature_customer_journey_stage_mappings table ready'); })
      .catch(function(err) { console.error('feature_customer_journey_stage_mappings table migration failed:', err.message); });
    // tab-s3: the legacy user-role-adapter wiring and arl-s4's admin-login-list
    // admin-seeding block that used to live here were removed entirely (AC1) --
    // the real admin-bootstrap mechanism is tab-s1's login-time grant plus
    // tab-s2's one-time backfill, not this legacy path. _userRolesPool itself
    // stays: it is the shared real Postgres pool reused by tir-s1/tir-s2/
    // story-1-organisation-entity below, not solely a user_roles concern.
    const _userRolesPool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
    // user_roles table bootstrap stays in place -- the table itself is not
    // dropped (tab-s3 Out of Scope), only the wiring/seeding that used it.
    const _userRolesMigrationPromise = _userRolesPool.query(`
      CREATE TABLE IF NOT EXISTS user_roles (
        tenant_id VARCHAR PRIMARY KEY,
        role VARCHAR NOT NULL DEFAULT 'user'
      )
    `).then(function() {
      console.log('user_roles table ready');
    }).catch(function(err) { console.error('user_roles table migration failed:', err.message); });

    // tir-s1 — Wire the person/team-scoped role adapter (D37 mandatory separate
    // wiring task, AC6). Replaces the legacy tenant-wide user_roles query above
    // as the real production implementation. (tab-s3: the legacy user-role
    // adapter wiring this comment used to describe as "kept, unused" has
    // since been removed entirely.)
    //
    // tir-s7 (fix-forward, AC5) — the original tir-s1 wiring above called
    // resolveRoleForTenant(pool, tenantId) directly, which queries
    // team_memberships filtered by tenant_id ONLY (LIMIT 1): once a tenant has
    // 2+ people with different roles, login resolved an arbitrary row's role
    // for whoever logged in, not their own. Fixed by resolving the
    // authenticating identity to a personId first (tir-s2's
    // resolvePersonForIdentity, via resolveRoleForPerson in user-roles.js)
    // before scoping the team_memberships lookup by BOTH person_id AND
    // tenant_id.
    //
    // tir-s9 (fix-forward) — tir-s7's query logic above was correct, but this
    // wiring collapsed BOTH resolveRoleForPerson arguments into the SAME
    // value (tenantId, tenantId), discarding any distinct identityKey a
    // caller might supply. That is harmless for a solo tenant or an
    // email/password login (tenantId already equals that one person's own
    // identity) but reproduces tir-s7's original bug one layer removed once
    // TENANT_ORG_ALLOWLIST is configured: every teammate on a shared
    // GitHub-org tenant login then called resolveRoleForPerson with the SAME
    // shared org name as identityKey, so every teammate's login could resolve
    // an arbitrary OTHER teammate's role. Fixed by accepting the identityKey
    // argument getRoleForTenant now forwards (routes/auth.js passes each
    // person's own GitHub login / Google sub) and using it in place of
    // tenantId, falling back to tenantId only when a caller omits it
    // (auth-email.js's unmodified single-argument call sites).
    setGetRoleForTenant(function(tenantId, identityKey, provider) {
      return resolveRoleForPerson(_userRolesPool, identityKey || tenantId, tenantId, provider);
    });
    console.log('[tir-s1/tir-s7/tir-s9] team_memberships adapter wired (getRoleForTenant, person-scoped, per-person identityKey)');

    // sec-perf-s2 (AC5) — wire requireAdmin's live per-request role re-check to the SAME
    // getRoleForTenant adapter just wired above (not a second, parallel resolution path),
    // so a mid-session role change (e.g. an admin demoted via addOrUpdateTeammate) is
    // reflected on the very next requireAdmin-gated request instead of staying cached in
    // req.session.role until the person logs out and back in.
    //
    // lrtc-s1 (fix-forward): accepts and forwards identityKey, mirroring
    // tir-s9's fix for the login-time call site above. Without it, a shared
    // TENANT_ORG_ALLOWLIST tenant's live re-check fell back to an arbitrary
    // tenant-mate's role for every requester (found live while implementing
    // rbg-s1's own admin-gated-route regression test).
    setGetCurrentRole(function(tenantId, identityKey) {
      return getRoleForTenant(tenantId, identityKey);
    });
    console.log('[sec-perf-s2/lrtc-s1] requireAdmin live-role adapter wired (getCurrentRole -> getRoleForTenant, identity-aware)');

    // tir-s1 — Auto-migrate people/team_memberships schema + backfill every
    // legacy user_roles row (AC1, AC2). Chained after the user_roles table
    // creation AND the arl-s4 admin seeding settle, so the backfill picks up
    // admin-seeded rows too.
    _userRolesMigrationPromise.then(function() {
      return runMigrationOnce(_userRolesPool, 'migrateTeamSchema', function() { return migrateTeamSchema(_userRolesPool); });
    }).then(function() {
      // tir-s2 — Auto-migrate person_identities schema. Chained after
      // people/team_memberships exists (FK dependency: person_identities.person_id
      // references people(id)).
      return runMigrationOnce(_userRolesPool, 'migrateIdentityLinksSchema', function() { return migrateIdentityLinksSchema(_userRolesPool); });
    }).catch(function(err) { console.error('[tir-s1] people/team_memberships migration failed:', err.message); });

    // story-1-organisation-entity — Auto-migrate the organisations table (AC1),
    // then run the one-time backfill (AC2) for every pre-existing tenant_id
    // known to this codebase (reuses credits.getValidTenantIds() -- ADR-026:
    // reuse before introducing a new "known tenants" query), then wire the
    // pool into auth.js's OAuth-callback resolution step (AC3). Reuses
    // _userRolesPool (same reuse pattern as tir-s2/c1 above) rather than
    // opening a new Postgres connection.
    runMigrationOnce(_userRolesPool, 'migrateOrganisationsSchema', function() { return migrateOrganisationsSchema(_userRolesPool); }).then(function() {
      console.log('[story-1-organisation-entity] organisations table ready');
      return getValidTenantIds();
    }).then(function(tenantIds) {
      return backfillStandaloneOrganisations(_userRolesPool, tenantIds);
    }).then(function(createdCount) {
      console.log('[story-1-organisation-entity] organisations backfill complete (' + createdCount + ' row(s) created)');
      setOrganisationsPool(_userRolesPool);
      console.log('[story-1-organisation-entity] organisations pool wired to auth.js OAuth-callback resolution step');
      // Follow-up (2026-07-31): also wire auth-email.js's resolution step, closing
      // the gap where brand-new email/password signups had no organisations row
      // until the next server-restart backfill sweep (see decisions.md).
      setEmailOrganisationsPool(_userRolesPool);
      console.log('[story-1-organisation-entity] organisations pool wired to auth-email.js signup/login resolution step');
    }).catch(function(err) {
      console.error('[story-1-organisation-entity] organisations migration/backfill failed:', err.message);
    });

    // tab-s1 — Auto-migrate tenant_admin_bootstrap table, then wire the pool
    // into auth.js's and auth-email.js's bootstrap call sites. Reuses
    // _userRolesPool (same reuse pattern as organisations/tir-s2 above) --
    // this table's own writes always happen alongside a team_memberships
    // write in the SAME transaction (bootstrapTenantAdminIfNeeded), so it
    // must be the same pool/database as team_memberships.
    runMigrationOnce(_userRolesPool, 'migrateTenantAdminBootstrapSchema', function() { return migrateTenantAdminBootstrapSchema(_userRolesPool); }).then(function() {
      console.log('[tab-s1] tenant_admin_bootstrap table ready');
      setTenantAdminBootstrapPool(_userRolesPool);
      console.log('[tab-s1] tenant admin bootstrap pool wired to auth.js OAuth-callback bootstrap step');
      setEmailTenantAdminBootstrapPool(_userRolesPool);
      console.log('[tab-s1] tenant admin bootstrap pool wired to auth-email.js signup bootstrap step');
    }).catch(function(err) {
      console.error('[tab-s1] tenant_admin_bootstrap migration/wiring failed:', err.message);
    });

    // ep1-s1 — Auto-migrate pods/pod_members schema.
    runMigrationOnce(_userRolesPool, 'migratePodsSchema', function() { return migratePodsSchema(_userRolesPool); }).then(function() {
      console.log('[ep1-s1] pods/pod_members schema ready');
    }).catch(function(err) { console.error('[ep1-s1] pods schema migration failed:', err.message); });

    // ep1-s2 — Auto-migrate pod_assignments schema.
    runMigrationOnce(_userRolesPool, 'migratePodAssignmentsSchema', function() { return migratePodAssignmentsSchema(_userRolesPool); }).then(function() {
      console.log('[ep1-s2] pod_assignments schema ready');
    }).catch(function(err) { console.error('[ep1-s2] pod_assignments schema migration failed:', err.message); });

    // ep1-s3 — Auto-migrate feature_collaborators schema.
    runMigrationOnce(_userRolesPool, 'migrateFeatureCollaboratorsSchema', function() { return migrateFeatureCollaboratorsSchema(_userRolesPool); }).then(function() {
      console.log('[ep1-s3] feature_collaborators schema ready');
    }).catch(function(err) { console.error('[ep1-s3] feature_collaborators schema migration failed:', err.message); });

    // ep4-s1 — Auto-migrate feature_collaborator_removals schema.
    runMigrationOnce(_userRolesPool, 'migrateFeatureCollaboratorRemovalsSchema', function() { return migrateFeatureCollaboratorRemovalsSchema(_userRolesPool); }).then(function() {
      console.log('[ep4-s1] feature_collaborator_removals schema ready');
    }).catch(function(err) { console.error('[ep4-s1] feature_collaborator_removals schema migration failed:', err.message); });

    // gac-s4 -- wire the database-backed gate_check_results store (D37: its own wiring, separate from the confirm
    // handler in routes/journey.js) and create its table. The store is set at once; the migration is idempotent.
    wireGateCheckResults(_userRolesPool).then(function() {
      console.log('[gac-s4] gate check results store wired (gate_check_results table ready)');
    }).catch(function(err) { console.error('[gac-s4] gate_check_results migration failed:', err.message); });

    // story-6-conversion-to-independent — wire the conversion route handlers
    // (reuses the organisations table + user-roles.js's resolveRoleForPerson
    // directly -- no new schema, no new D37 adapter). Reuses _userRolesPool,
    // same reuse pattern as every other pool-closure wired in this block.
    _orgConversionHandlers = createOrgConversionHandlers(_userRolesPool);
    console.log('[story-6-conversion-to-independent] org-conversion handlers wired');

    // story-asa-s1 — wire the activation route handlers (closes the missing
    // agency-activation gap in 2026-07-30-agency-client-organisations).
    // Same reuse pattern as org-conversion.js immediately above: reuses
    // _userRolesPool, no new schema, no new D37 adapter.
    _orgActivationHandlers = createOrgActivationHandlers(_userRolesPool);
    console.log('[story-asa-s1] org-activation handlers wired');

    // story-2-relationship-grants-enforcement — Auto-migrate
    // agency_client_relationships + shared_access_grants (AC1). Reuses
    // _userRolesPool, same reuse pattern as story-1's organisations
    // migration immediately above. No live URL dispatch wiring for the new
    // route handlers yet (see products.js's own scope note and
    // decisions.md) -- Story 3/4 own the real user-facing routes; this
    // wiring only ensures the tables exist so the data model + grant-check
    // adapter are usable once those stories land.
    runMigrationOnce(_userRolesPool, 'migrateAgencyClientGrantsSchema', function() { return migrateAgencyClientGrantsSchema(_userRolesPool); }).then(function() {
      console.log('[story-2-relationship-grants-enforcement] agency_client_relationships / shared_access_grants tables ready');
    }).catch(function(err) {
      console.error('[story-2-relationship-grants-enforcement] schema migration failed:', err.message);
    });

    // dsa-s1 -- Auto-migrate artefact_comments schema.
    runMigrationOnce(_userRolesPool, 'migrateArtefactCommentsSchema', function() { return migrateArtefactCommentsSchema(_userRolesPool); }).then(function() {
      console.log('[dsa-s1] artefact_comments schema ready');
    }).catch(function(err) { console.error('[dsa-s1] artefact_comments schema migration failed:', err.message); });

    // story-3-self-service-provisioning — Auto-migrate client_invitations
    // (mirrors story-1/story-2's own migration-wiring precedent immediately
    // above, reusing _userRolesPool). Then wire the 5 real user-facing routes
    // (handlers factory) and register the ONE shared Passport.js +
    // passport-magic-login strategy instance (AC3) -- Story 4 (dual-path
    // authentication) reuses this SAME registered instance via
    // setVerifyCallback() rather than calling registerMagicLinkStrategy()
    // again (see decisions.md 2026-07-31 ARCH entry, and
    // auth/magic-link-strategy.js's own module header for the full writeup).
    runMigrationOnce(_userRolesPool, 'migrateClientInvitationsSchema', function() { return migrateClientInvitationsSchema(_userRolesPool); }).then(function() {
      console.log('[story-3-self-service-provisioning] client_invitations table ready');

      _agencyProvisioningHandlers = createAgencyProvisioningHandlers(_userRolesPool);
      console.log('[story-3-self-service-provisioning] agency-provisioning handlers wired');

      // AC3: the registered verify() callback delegates to
      // modules/client-invitations.js's redeemInvitation() -- the domain
      // logic that resolves the invitationId carried inside the redeemed
      // JWT payload, atomically marks the invitation redeemed (rejecting a
      // second redemption of an already-used token -- AC3 edge case), and
      // creates the Client-org user account + team_memberships(role='admin')
      // row. Closed over _userRolesPool, same reuse pattern as every other
      // pool-closure wired in this block.
      async function _verifyInvitationRedemption(payload, callback) {
        try {
          var result = await redeemInvitation(_userRolesPool, payload);
          if (!result.ok) {
            callback(null, false, { message: result.reason });
            return;
          }
          callback(null, result.user);
        } catch (err) {
          callback(err);
        }
      }

      registerMagicLinkStrategy({
        // Reuses the existing required SESSION_SECRET env var (ADR-026:
        // reuse before introducing a new required env var) as the JWT
        // signing secret for invitation/magic-link tokens.
        secret: process.env.SESSION_SECRET || 'dev-only-insecure-magic-link-secret',
        callbackUrl: '/invite/redeem',
        sendMagicLink: function(destination, href, code) {
          var _invitationEmail = require('./modules/invitation-email');
          return _invitationEmail.sendInvitationEmail(destination, href, code);
        },
        verify: _verifyInvitationRedemption
      });
      console.log('[story-3-self-service-provisioning] shared Passport.js + passport-magic-login strategy registered (callbackUrl=/invite/redeem) -- Story 4 extends via setVerifyCallback(), never re-registers');

      // AC5 (D37): wire sendInvitationEmail to the real Resend SDK. Only
      // wired when RESEND_API_KEY is configured -- mirrors this codebase's
      // existing "never blocks the caller's flow for an optional external
      // service" convention (e.g. GOOGLE_CLIENT_ID-gated Google OAuth wiring
      // above). If unwired, the D37 stub still throws (AC5) rather than
      // silently no-opping -- the invite-send route will surface a real
      // error instead of pretending an email was sent.
      if (process.env.RESEND_API_KEY) {
        var Resend = require('resend').Resend;
        var _resendClient = new Resend(process.env.RESEND_API_KEY);
        var _invitationEmailModule = require('./modules/invitation-email');
        setSendInvitationEmail(_invitationEmailModule.createResendSendInvitationEmail(_resendClient, process.env.RESEND_FROM_EMAIL));
        console.log('[story-3-self-service-provisioning] sendInvitationEmail wired to the real Resend SDK');
      } else {
        console.warn('[story-3-self-service-provisioning] RESEND_API_KEY not set -- sendInvitationEmail remains unwired (throws if the invite flow is used)');
      }

      // story-4-dual-path-authentication: extend the SAME shared strategy
      // registered immediately above via registerMagicLinkStrategy() --
      // NEVER call registerMagicLinkStrategy() a second time (see
      // auth/magic-link-strategy.js's module header and decisions.md,
      // 2026-07-31 ARCH entry, Stories 3+4). Placed in this SAME .then()
      // callback, after registerMagicLinkStrategy() above, so ordering is
      // guaranteed synchronously -- setVerifyCallback() throws if the
      // strategy hasn't been registered yet.
      //
      // AC5 (D37): the send-side adapter (sendInvitationEmail, wired above)
      // is reused unchanged for login links too -- Story 4 introduces no
      // second send adapter, only a new verify() dispatcher.
      //
      // AC2/AC3/AC4: the registered verify() callback below dispatches by
      // payload shape -- payload.invitationId present means Story 3's
      // invitation redemption (_verifyInvitationRedemption, defined above,
      // unchanged); its absence means Story 4's own Client-org login
      // resolution (modules/client-login.js's resolveLoginToken).
      async function _verifyClientLogin(payload, callback) {
        try {
          var result = await clientLoginModule.resolveLoginToken(_userRolesPool, payload);
          if (!result.ok) {
            callback(null, false, { message: result.reason });
            return;
          }
          callback(null, result.user);
        } catch (err) {
          callback(err);
        }
      }

      // wsi-s2: the registered verify() callback delegates to
      // modules/team-invitations.js's redeemTeamInvitation() -- resolves the
      // teamInvitationId carried inside the redeemed JWT payload, atomically
      // marks the invite redeemed, and creates/updates the invitee's
      // team_memberships row with the invite's own stored tenant_id and role
      // (never accept-time request input -- ADR-025).
      async function _verifyTeamInviteRedemption(payload, callback) {
        try {
          var result = await redeemTeamInvitation(_userRolesPool, payload);
          if (!result.ok) {
            callback(null, false, { message: result.reason });
            return;
          }
          callback(null, result.user);
        } catch (err) {
          callback(err);
        }
      }

      function _combinedMagicLinkVerify(payload, callback, req) {
        if (payload && payload.teamInvitationId) {
          return _verifyTeamInviteRedemption(payload, callback, req);
        }
        if (payload && payload.invitationId) {
          return _verifyInvitationRedemption(payload, callback, req);
        }
        return _verifyClientLogin(payload, callback, req);
      }

      setVerifyCallback(_combinedMagicLinkVerify);
      console.log('[story-4-dual-path-authentication] combined verify() dispatcher wired via setVerifyCallback() (Story 3 invitation redemption + Story 4 Client-org login), extending the shared strategy -- never re-registering it');

      runMigrationOnce(_userRolesPool, 'migrateClientLoginTokensSchema', function() { return clientLoginModule.migrateClientLoginTokensSchema(_userRolesPool); }).then(function() {
        console.log('[story-4-dual-path-authentication] client_login_tokens table ready');
        _clientLoginHandlers = createClientLoginHandlers(_userRolesPool);
        console.log('[story-4-dual-path-authentication] client-login handlers wired');
      }).catch(function(err) {
        console.error('[story-4-dual-path-authentication] client_login_tokens migration/wiring failed:', err.message);
      });
    }).catch(function(err) {
      console.error('[story-3-self-service-provisioning] client_invitations migration/wiring failed:', err.message);
    });

    // wsi-s1 — Auto-migrate team_invitations (sibling migration to
    // client_invitations above, same _userRolesPool reuse pattern). The
    // handler that writes to this table is wired below as part of
    // _teamManagementHandlers (tir-s3's factory, extended with
    // handleCreateInvite), so no separate handler-wiring step is needed here.
    runMigrationOnce(_userRolesPool, 'migrateTeamInvitationsSchema', function() { return migrateTeamInvitationsSchema(_userRolesPool); }).then(function() {
      console.log('[wsi-s1] team_invitations table ready');
    });

    // tir-s2 — Wire the /settings/link-account callback handlers to the same
    // Postgres pool (same reuse pattern as arl-s1/tir-s1 above). No new D37
    // adapter (H-ADAPTER): createLinkCallbackHandlers is a plain factory, not
    // a throw-on-unwired setter/getter pair.
    const _linkCallbackHandlers = createLinkCallbackHandlers(_userRolesPool);
    _handleGoogleLinkCallback = _linkCallbackHandlers.handleGoogleLinkCallback;
    _handleGithubLinkCallback = _linkCallbackHandlers.handleGithubLinkCallback;
    console.log('[tir-s2] account-linking callback handlers wired');

    // c1 — Wire the /settings page handler to the same Postgres pool (same
    // reuse pattern as tir-s2/tir-s3 above). No new D37 adapter (H-ADAPTER):
    // createSettingsHandlers is a plain factory, not a throw-on-unwired
    // setter/getter pair.
    const _settingsHandlers = createSettingsHandlers(_userRolesPool);
    _handleGetSettings = _settingsHandlers.handleGetSettings;
    // si-s2: same factory, same pool -- handlePostLocalePreference reuses
    // handleGetSettings's exact identity-resolution mechanism (Architecture
    // Constraints), so no separate wiring step is needed beyond this.
    _handlePostLocalePreference = _settingsHandlers.handlePostLocalePreference;
    console.log('[c1] settings page handler wired');

    // tir-s3 — Wire the /team/members add-teammate handlers to the same
    // Postgres pool (same reuse pattern as tir-s1/tir-s2 above). No new D37
    // adapter (H-ADAPTER): createTeamManagementHandlers is a plain factory,
    // not a throw-on-unwired setter/getter pair.
    _teamManagementHandlers = createTeamManagementHandlers(_userRolesPool);
    console.log('[tir-s3] team-management handlers wired');

    // d1 — Wire the /admin/impersonate search + start handlers to the same
    // Postgres pool as team_memberships/person_identities (tir-s1/tir-s2),
    // since listImpersonationCandidates reads from those tables. No new D37
    // adapter for the handlers themselves (H-ADAPTER): createImpersonationHandlers
    // is a plain factory, not a throw-on-unwired setter/getter pair -- the
    // D37 adapter here is setImpersonationAuditAdapter (wired below, against
    // _creditsPool, matching credit_audit_log's own precedent).
    _impersonationHandlers = createImpersonationHandlers(_userRolesPool);
    console.log('[d1] impersonation handlers wired');

    // tir-s5 — Wire the /api/team/bulk-add-github-org handler to the same
    // Postgres pool, reusing tir-s3's addOrUpdateTeammate as the write path.
    // tir-s8: the read path is now getOrgMembers (D37: setFetchOrgMembers),
    // NOT getFetchOrgs -- getFetchOrgs lists the orgs a token belongs to and
    // was never the right data source for "members of this specific org".
    _githubOrgBulkAddHandlers = createGithubOrgBulkAddHandlers(_userRolesPool, getOrgMembers);
    console.log('[tir-s5/tir-s8] github-org-bulk-add handlers wired');
    // psh-s1: products table
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS products (
      product_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id VARCHAR NOT NULL,
      name VARCHAR NOT NULL,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      created_by VARCHAR NOT NULL DEFAULT 'system',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`).then(function() {
      console.log('[psh-s1] products table ready');
      // psh-s3: add context columns if they were not present at initial table creation
      return Promise.all([
        _creditsPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS mission TEXT'),
        _creditsPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS roadmap TEXT'),
        _creditsPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS tech_stack TEXT'),
        _creditsPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS constraints TEXT'),
        _creditsPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS architecture_guardrails TEXT')
      ]);
    }).then(function() {
      console.log('[psh-s3] products context columns ready');
    }).catch(function(err) {
      console.error('[psh-s1] products migration failed:', err.message);
    });

    // wugs-s3: tenant_org_repo table — one designated org-level repo per
    // tenant (no FK to products; tenant_id-scoped like every other
    // tenant-scoped table here, ADR-025).
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS tenant_org_repo (
      tenant_id VARCHAR PRIMARY KEY,
      repo_owner VARCHAR NOT NULL,
      repo_name VARCHAR NOT NULL,
      seeded_at TIMESTAMPTZ DEFAULT NOW()
    )`).then(function() {
      console.log('[wugs-s3] tenant_org_repo table ready');
    }).catch(function(err) {
      console.error('[wugs-s3] tenant_org_repo migration failed:', err.message);
    });

    // prc-s1.1: repo association columns on products (repo_provider/repo_owner/repo_name)
    runMigrationOnce(_creditsPool, 'migrateProductRepoColumns', function() { return migrateProductRepoColumns(_creditsPool); }).catch(function(err) {
      console.error('[prc-s1.1] products repo-column migration failed:', err.message);
    });

    // idp-s1: wire the real Postgres-backed ideas store (D37 mandatory
    // separate wiring task) -- replaces workspace/ideas.json, which was
    // silently wiped on every redeploy (no Fly volume mounted). Reuses the
    // already-open _creditsPool, same pattern as products/credits above.
    _ideasStorePg.migrateIdeasSchema(_creditsPool).then(function() {
      setIdeasStore({
        listIdeas:  function()       { return _ideasStorePg.listIdeas(_creditsPool); },
        createIdea: function(fields) { return _ideasStorePg.createIdea(_creditsPool, fields); },
        deleteIdea: function(id)     { return _ideasStorePg.deleteIdea(_creditsPool, id); }
      });
      console.log('[idp-s1] ideas store wired to Postgres');
    }).catch(function(err) {
      console.error('[idp-s1] ideas schema migration failed:', err.message);
    });

    // pr-s1: register skills-framework itself as a product row for the
    // dogfooding rollup case. Skips gracefully if PLATFORM_TENANT_ID or
    // GITHUB_REPO_OWNER/GITHUB_REPO_NAME are not configured -- optional
    // seed, not a hard startup requirement.
    registerSelfAsProduct(_creditsPool, {
      tenantId: process.env.PLATFORM_TENANT_ID,
      repoOwner: process.env.GITHUB_REPO_OWNER,
      repoName: process.env.GITHUB_REPO_NAME,
      name: 'skills-framework'
    }).catch(function(err) {
      console.error('[pr-s1] platform self-registration failed:', err.message);
    });

    // wugs-s12: standards/standard_product_optouts tables removed -- their
    // only real consumers (smug-s1's routes) were removed in wugs-s11, and
    // this feature's decisions.md ARCH entry #4 commits to a clean
    // supersession, not carrying a dead data concept. Explicit DROP (not
    // just stopping the CREATE) so existing deployed databases actually
    // lose the tables, not just skip creating them on fresh installs.
    // standard_product_optouts dropped first -- it has an ON DELETE CASCADE
    // FK to standards.standard_id.
    _creditsPool.query(`DROP TABLE IF EXISTS standard_product_optouts`).then(function() {
      console.log('[wugs-s12] standard_product_optouts table dropped');
    }).catch(function(err) {
      console.error('[wugs-s12] standard_product_optouts drop failed:', err.message);
    });

    _creditsPool.query(`DROP TABLE IF EXISTS standards`).then(function() {
      console.log('[wugs-s12] standards table dropped');
    }).catch(function(err) {
      console.error('[wugs-s12] standards drop failed:', err.message);
    });

    // wugs-s7: guardrail_pending_prs table — tracks PRs opened by wugs-s6's
    // write adapter so their live status can be surfaced on each view render.
    // product_id nullable (NULL = org-level entry, matching wugs-s3's
    // target.productId=null convention); no FK, same tenant-scoped pattern
    // as tenant_org_repo.
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS guardrail_pending_prs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id VARCHAR NOT NULL,
      product_id UUID,
      path VARCHAR NOT NULL,
      pr_number INTEGER NOT NULL,
      pr_url VARCHAR NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`).then(function() {
      console.log('[wugs-s7] guardrail_pending_prs table ready');
    }).catch(function(err) {
      console.error('[wugs-s7] guardrail_pending_prs migration failed:', err.message);
    });

    // wugs-s8: guardrail_promotion_requests table — tracks a tech lead's
    // request to promote a product-level guardrail/standard to org level.
    // content_snapshot taken at request time (not re-read at approval),
    // per the story's own Architecture Constraints -- immune to the
    // product-level file changing between request and approval.
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS guardrail_promotion_requests (
      request_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id VARCHAR NOT NULL,
      product_id UUID NOT NULL,
      file_path VARCHAR NOT NULL,
      content_snapshot TEXT NOT NULL,
      status VARCHAR NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      requested_by VARCHAR NOT NULL,
      requested_at TIMESTAMPTZ DEFAULT NOW()
    )`).then(function() {
      console.log('[wugs-s8] guardrail_promotion_requests table ready');
    }).catch(function(err) {
      console.error('[wugs-s8] guardrail_promotion_requests migration failed:', err.message);
    });

    // wugs-s9: extend guardrail_promotion_requests with resolution tracking.
    // Separate ALTER (not part of wugs-s8's original CREATE) since this
    // story adds columns to an existing table -- idempotent, safe to run on
    // every startup per this file's own established pattern (see psh-s3's
    // ALTER TABLE products ADD COLUMN IF NOT EXISTS block above).
    _creditsPool.query(`ALTER TABLE guardrail_promotion_requests ADD COLUMN IF NOT EXISTS resolved_by VARCHAR`)
      .then(function() { return _creditsPool.query(`ALTER TABLE guardrail_promotion_requests ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ`); })
      .then(function() { return _creditsPool.query(`ALTER TABLE guardrail_promotion_requests ADD COLUMN IF NOT EXISTS pr_number INTEGER`); })
      .then(function() { console.log('[wugs-s9] guardrail_promotion_requests resolution columns ready'); })
      .catch(function(err) { console.error('[wugs-s9] guardrail_promotion_requests ALTER failed:', err.message); });

    // pr-s2: cache table for the computed product rollup (DoD-status counts
    // today; Epic 2 stories add more columns for health/test-coverage/AC-
    // coverage/taxonomy). One row per product_id -- ON CONFLICT (product_id)
    // DO UPDATE keeps a sync idempotent and always reflects the latest fetch.
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS product_rollups (
      product_id UUID PRIMARY KEY REFERENCES products(product_id) ON DELETE CASCADE,
      dod_status_counts JSONB NOT NULL DEFAULT '{}',
      synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(function() {
      console.log('[pr-s2] product_rollups table ready');
    }).catch(function(err) {
      console.error('[pr-s2] product_rollups migration failed:', err.message);
    });

    // pr-s4: add the health-count rollup column. Idempotent — safe to run on
    // every server start, matching the products-table context-column migration
    // pattern already used elsewhere in this file.
    _creditsPool.query(`ALTER TABLE product_rollups ADD COLUMN IF NOT EXISTS health_counts JSONB NOT NULL DEFAULT '{}'`).then(function() {
      console.log('[pr-s4] product_rollups.health_counts column ready');
    }).catch(function(err) {
      console.error('[pr-s4] health_counts migration failed:', err.message);
    });

    // pr-s5: add the blended test-coverage rollup column. Idempotent, same
    // pattern as the health_counts migration above.
    _creditsPool.query(`ALTER TABLE product_rollups ADD COLUMN IF NOT EXISTS test_coverage JSONB NOT NULL DEFAULT '{}'`).then(function() {
      console.log('[pr-s5] product_rollups.test_coverage column ready');
    }).catch(function(err) {
      console.error('[pr-s5] test_coverage migration failed:', err.message);
    });

    // pr-s6: add the blended AC-coverage rollup column. Idempotent, same
    // pattern as the health_counts/test_coverage migrations above.
    _creditsPool.query(`ALTER TABLE product_rollups ADD COLUMN IF NOT EXISTS ac_coverage JSONB NOT NULL DEFAULT '{}'`).then(function() {
      console.log('[pr-s6] product_rollups.ac_coverage column ready');
    }).catch(function(err) {
      console.error('[pr-s6] ac_coverage migration failed:', err.message);
    });

    // pr-s7: add the epic/feature taxonomy rollup column. Idempotent, same
    // pattern as the other product_rollups column migrations.
    _creditsPool.query(`ALTER TABLE product_rollups ADD COLUMN IF NOT EXISTS taxonomy JSONB NOT NULL DEFAULT '{}'`).then(function() {
      console.log('[pr-s7] product_rollups.taxonomy column ready');
    }).catch(function(err) {
      console.error('[pr-s7] taxonomy migration failed:', err.message);
    });

    // css-s2/css-s3: sync_log table -- shared reconciliation-gap/conflict log for
    // cross-surface-state-sync (pipeline-state.json <-> web-UI journeys). css-s2
    // writes 'gap' entries when a pipeline-state.json write fails after its own
    // internal retries are exhausted; css-s3 will reuse this same table for
    // 'conflict' entries (entry_type discriminator), per the ADR-026 reuse-check
    // already logged in decisions.md at /definition -- one shared table, not two
    // near-identical ones.
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS sync_log (
      id SERIAL PRIMARY KEY,
      feature_slug VARCHAR NOT NULL,
      tenant_id VARCHAR,
      entry_type VARCHAR NOT NULL,
      pipeline_state_value JSONB,
      journey_value JSONB,
      resolved_value JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(function() {
      console.log('[css-s2] sync_log table ready');

      // css-s4: sync_log.resolved_at -- tracks whether a logged reconciliation
      // gap (entry_type='gap') has since been resolved by the reconciliation
      // safety net (src/sync/reconciliation.js). NULL = still open. Conflict
      // entries (entry_type='conflict') never use this column -- they are
      // already-final audit records, not open items awaiting resolution.
      //
      // Chained inside this .then() rather than fired as a second,
      // independent _creditsPool.query() call -- pg.Pool checks out a
      // separate client per query, so two unchained queries race for their
      // own connection; on a genuinely fresh database (first boot, sync_log
      // table doesn't exist yet from any prior deploy) this ALTER TABLE
      // could reach Postgres before the CREATE TABLE's DDL committed on its
      // own separate connection, failing with "relation \"sync_log\" does
      // not exist" (same race pattern as a1's product_modules /
      // journeys.module_id migration above).
      return _creditsPool.query(`ALTER TABLE sync_log ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ`).then(function() {
        console.log('[css-s4] sync_log.resolved_at column ready');
      }).catch(function(err) {
        console.error('[css-s4] sync_log.resolved_at migration failed:', err.message);
      });
    }).catch(function(err) {
      console.error('[css-s2] sync_log migration failed:', err.message);
    });

    // psh-s1: journeys.product_id FK column
    _creditsPool.query(`ALTER TABLE journeys ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES products(product_id) ON DELETE SET NULL`).then(function() {
      console.log('[psh-s1] journeys.product_id column ready');
    }).catch(function(err) {
      console.error('[psh-s1] journeys product_id migration failed:', err.message);
    });

    // a1: product_modules table -- curated, per-product Modules taxonomy
    // layered above epics. Fully operator-curated, zero defaults (see
    // decisions.md, discovery /clarify) -- every product starts with zero rows.
    //
    // journeys.module_id (below) has a REFERENCES product_modules(id) FK, so
    // it MUST run only after this CREATE TABLE has actually completed -- it
    // is chained inside this .then() rather than fired as a second,
    // independent _creditsPool.query() call. pg.Pool checks out a separate
    // client per query, so two unchained queries race for their own
    // connection; on a genuinely fresh database (first boot, no pre-existing
    // product_modules row/table from a prior deploy) the ALTER TABLE could
    // reach Postgres before the CREATE TABLE's DDL committed, failing with
    // "relation \"product_modules\" does not exist" -- confirmed live on a
    // fresh wuce-staging deploy, fixed here (decisions.md, SEC/fix-forward entry).
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS product_modules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
      tenant_id VARCHAR NOT NULL,
      name VARCHAR NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(function() {
      console.log('[a1] product_modules table ready');

      // a1: journeys.module_id -- originally the storage layer A2 (reassign
      // epics between modules) wrote to directly. Superseded by tmc-s1's
      // unification revision: reassignEpic now writes through
      // feature_module_assignments (keyed by journeys.feature_slug) instead,
      // and this column is backfilled once below then left inert -- kept in
      // the DB for rollback safety, not dropped this story (see decisions.md
      // REVISION entry). The ALTER stays IF NOT EXISTS/idempotent regardless.
      return _creditsPool.query(`ALTER TABLE journeys ADD COLUMN IF NOT EXISTS module_id UUID REFERENCES product_modules(id) ON DELETE SET NULL`);
    }).then(function() {
      console.log('[a1] journeys.module_id column ready');

      // tmc-s1: feature_module_assignments -- persists module classification
      // for taxonomy-sourced features (identified by feature_slug, not
      // journey_id -- taxonomy items are never rows in journeys, only
      // ephemeral JSONB recomputed from pipeline-state.json on every
      // /product-sync run; see decisions.md ARCH entry). Has a FK to
      // product_modules(id), so it is chained here -- after product_modules
      // is confirmed created -- rather than fired as an independent
      // _creditsPool.query() call, per this epic's own already-documented
      // migration-race incident (a1's product_modules/journeys.module_id
      // migration, repeated at d2/d3's impersonation_audit_log.ended_at).
      return _creditsPool.query(`CREATE TABLE IF NOT EXISTS feature_module_assignments (
        product_id UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
        tenant_id VARCHAR NOT NULL,
        feature_slug VARCHAR NOT NULL,
        module_id UUID REFERENCES product_modules(id) ON DELETE SET NULL,
        assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (product_id, feature_slug)
      )`);
    }).then(function() {
      console.log('[tmc-s1] feature_module_assignments table ready');

      // tmc-s1 (AC8, unification revision): journeys.module_id and
      // feature_module_assignments are now ONE mechanism -- journeys already
      // carries a NOT NULL feature_slug (journey-store-pg.js), so any
      // pre-existing journeys.module_id assignment is backfilled here, keyed
      // by that same feature_slug, before reassignEpic/deleteModule stop
      // writing to journeys.module_id directly. Idempotent (ON CONFLICT DO
      // NOTHING -- never overwrites a feature_module_assignments row that
      // already has its own value, e.g. from a re-run of this same startup
      // migration on every deploy).
      return _creditsPool.query(`
        INSERT INTO feature_module_assignments (product_id, tenant_id, feature_slug, module_id, assigned_at)
        SELECT product_id, tenant_id, feature_slug, module_id, NOW()
        FROM journeys
        WHERE module_id IS NOT NULL AND product_id IS NOT NULL
        ON CONFLICT (product_id, feature_slug) DO NOTHING
      `);
    }).then(function() {
      console.log('[tmc-s1] journeys.module_id backfilled into feature_module_assignments');
    }).catch(function(err) {
      console.error('[a1/tmc-s1] product_modules/journeys.module_id/feature_module_assignments migration failed:', err.message);
    });

    // a1 D37 wiring: wire the real Postgres modules adapter, reusing the same
    // _creditsPool already wired for products/credits above -- a genuinely
    // new data-access layer for a genuinely new table, not an existing
    // adapter repurposed for a new query shape.
    setModulesAdapter(_creditsPool);
    console.log('[a1] modules adapter wired');

    // d1: impersonation_audit_log table -- one immutable row per impersonation
    // session start (AC3/AC4/AC6). No FK to team_memberships/people -- admin
    // and target identities are captured as plain strings/ids at write time
    // so the audit trail survives a person/tenant being later renamed or
    // removed, matching credit_audit_log's own precedent above.
    //
    // d3's ended_at column (below) is chained inside this .then() rather than
    // fired as a second, independent _creditsPool.query() call -- an earlier
    // instance of exactly this unchained pattern (a1's product_modules /
    // journeys.module_id migrations) caused a real, confirmed live failure on
    // a fresh wuce-staging deploy ("relation ... does not exist", since
    // pg.Pool checks out a separate client per query and unchained queries
    // race for their own connection). Fixed here proactively before it could
    // repeat (see decisions.md, a1 FIX-FORWARD entry for the original incident).
    _creditsPool.query(`CREATE TABLE IF NOT EXISTS impersonation_audit_log (
      id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      admin_id          VARCHAR,
      admin_login       VARCHAR,
      admin_tenant_id   VARCHAR NOT NULL,
      target_id         VARCHAR,
      target_login      VARCHAR NOT NULL,
      target_tenant_id  VARCHAR NOT NULL,
      reason            TEXT NOT NULL,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(function() {
      console.log('[d1] impersonation_audit_log table ready');

      // d3: impersonation_audit_log has no end-timestamp column in D1's
      // original schema -- AC1/AC2 need one to distinguish completed vs
      // in-progress sessions. Additive, idempotent, nullable -- D3 never
      // writes to it (only reads); D2's exit flow is expected to write it on
      // session exit (see decisions.md ARCH entry, "d3 implementation, Task
      // 0 investigation").
      return _creditsPool.query(`ALTER TABLE impersonation_audit_log ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ`);
    }).then(function() {
      console.log('[d3] impersonation_audit_log.ended_at column ready');
    }).catch(function(err) {
      console.error('[d1/d3] impersonation_audit_log migration failed:', err.message);
    });

    // d2: exit (AC4) sets ended_at on the SAME row d1 inserted at session
    // start (never a new row), satisfying the story's Audit NFR. The column
    // itself is added by d3's chained migration above (d2 originally added
    // its own second, independent ALTER TABLE here, unchained from d1's
    // CREATE TABLE -- found and removed during d4's NFR-security review: on a
    // genuinely fresh database this independent query races the CREATE TABLE
    // for its own pg.Pool connection, the exact anti-pattern already fixed
    // twice in this feature (a1's product_modules/journeys.module_id; d3's
    // own chaining fix). See decisions.md, d4 AC5 finding.)

    // d1 D37 wiring: wire the real Postgres impersonation audit adapter,
    // reusing the same _creditsPool already wired for products/credits/modules
    // above -- a genuinely new data-access layer for a genuinely new table,
    // not an existing adapter repurposed for a new query shape.
    setImpersonationAuditAdapter(_creditsPool);
    console.log('[d1] impersonation audit adapter wired');

    // psh-s5 D37 wiring: wire real Postgres product context adapter
    {
      setProductContextAdapter(async function(productId) {
        var r = await _creditsPool.query(
          'SELECT name, description, mission, roadmap, tech_stack, constraints, architecture_guardrails FROM products WHERE product_id = $1',
          [productId]
        );
        if (!r.rows.length) return null;
        var row = r.rows[0];
        return {
          mission: row.mission || row.description || '',
          techStack: row.tech_stack || '',
          constraints: row.constraints || '',
          roadmap: row.roadmap || '',
          architectureGuardrails: row.architecture_guardrails || ''
        };
      });
      console.log('[psh-s5] product context adapter wired');
    }
  }

  // lab-s3.2 — Wire real Stripe SDK adapter (D37 mandatory separate wiring task)
  if (process.env.STRIPE_SECRET_KEY) {
    const _stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    setStripeAdapter(_stripe);
    console.log('Stripe adapter wired');
  }

  // lab-s2.2 — Wire bcrypt adapter for email/password auth (D37 mandatory separate wiring task)
  setPasswordAdapter(require('bcrypt'));
  console.log('[auth-email] bcrypt adapter wired');

  // ep1-s1 (weeb-ui-learnings-and-improvements) — Wire real fs-backed file-read
  // adapter for the signals aggregator (D37 mandatory separate wiring task)
  {
    const _signalsAggregator = require('./modules/signals-aggregator');
    _signalsAggregator.setFileReadAdapter(_signalsAggregator.createFsFileReadAdapter());
    console.log('[ep1-s1] signals-aggregator file-read adapter wired');
  }

  // sptu-s4 (signals-panel-triage-ux) — Wire real fs-backed adapter for the
  // dismissed-signals store (D37 mandatory separate wiring task)
  {
    const _dismissedSignalsStore = require('./modules/dismissed-signals-store');
    const _dismissedSignalsPath = _path.join(
      process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..'),
      'workspace',
      'dismissed-signals.json'
    );
    _dismissedSignalsStore.setDismissedSignalsStore(_dismissedSignalsStore.createFsDismissedSignalsStoreAdapter(_dismissedSignalsPath));
    console.log('[sptu-s4] dismissed-signals-store file-backed adapter wired');
  }

  // lab-s2.2 — Wire users DB adapter (D37 mandatory separate wiring task)
  if (process.env.DATABASE_URL) {
    const { Pool: _UsersPool } = require('pg');
    const _usersPool = new _UsersPool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
    setUserDb(_usersPool);
    console.log('[auth-email] users DB adapter wired');
    // lab-s2.2/s2.3 — Auto-migrate users table on startup (CREATE TABLE IF NOT EXISTS is idempotent).
    // Schema is derived from usage: id (RETURNING id + first_login lookups), email (UNIQUE — signup
    // relies on the 23505 duplicate-key path), password_hash, and first_login (read by user-flags adapter).
    _usersPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id            SERIAL PRIMARY KEY,
        email         VARCHAR UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        first_login   BOOLEAN NOT NULL DEFAULT true,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `).then(function() {
      // Defensive: ensure first_login exists if the table pre-dated this column.
      return _usersPool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS first_login BOOLEAN NOT NULL DEFAULT true');
    }).then(function() { console.log('users table ready'); })
      .catch(function(err) { console.error('users table migration failed:', err.message); });
  }

  // lab-s2.3 — Wire real user-flags DB adapter (D37 mandatory separate wiring task).
  // arl-s4 fix: GitHub OAuth users are never rows in the `users` table (that table is only
  // populated by email/password signup, keyed by an unrelated SERIAL id — see auth-email.js).
  // Looking up a GitHub numeric user id there always returned zero rows, so every GitHub
  // login was treated as first-login and bounced to /welcome (plan-selection/billing) forever.
  // Fix: track GitHub OAuth first-login state in its own table, keyed by GitHub user id.
  // Falls back to a no-op adapter (everyone treated as returning user) when DATABASE_URL is absent.
  if (process.env.DATABASE_URL) {
    const { Pool: _FlagsPool } = require('pg');
    const _flagsPool = new _FlagsPool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
    _flagsPool.query(`
      CREATE TABLE IF NOT EXISTS github_first_login (
        github_user_id VARCHAR PRIMARY KEY,
        first_login    BOOLEAN NOT NULL DEFAULT true
      )
    `).then(function() { console.log('github_first_login table ready'); })
      .catch(function(err) { console.error('github_first_login table migration failed:', err.message); });
    setUserFlagsAdapter({
      getFirstLoginFlag: async function(userId) {
        const result = await _flagsPool.query(
          'SELECT first_login FROM github_first_login WHERE github_user_id = $1',
          [String(userId)]
        );
        if (!result.rows.length) return true; // never seen this GitHub user before → genuinely first login
        return result.rows[0].first_login === true;
      },
      clearFirstLoginFlag: async function(userId) {
        await _flagsPool.query(
          `INSERT INTO github_first_login (github_user_id, first_login) VALUES ($1, false)
           ON CONFLICT (github_user_id) DO UPDATE SET first_login = false`,
          [String(userId)]
        );
      }
    });
    console.log('User-flags DB adapter wired');
  } else {
    // No DATABASE_URL — wire a no-op adapter (treat everyone as returning user).
    // First-login detection is effectively disabled without a DB.
    setUserFlagsAdapter({
      getFirstLoginFlag:   async function() { return false; },
      clearFirstLoginFlag: async function() {}
    });
  }

  // dsh-s1 D37 wiring: wire the durable session-turns adapter (separate task
  // from the completion hook, per CLAUDE.md's Injectable adapter rule).
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const _sessionTurnsPool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 10000 });
    require('./adapters/session-turns-pg').setSessionTurnsStore(_sessionTurnsPool);
    console.log('Session-turns DB adapter wired');
  }

  // psh-s3 D37 wiring: wire AI draft generator for product creation
  {
    setGenerateProductDraft(async function(fields) {
      const name = fields.name || 'this product';
      const description = fields.description || '';

      // rlld-s2 fix-forward: this call previously checked only whether
      // ANTHROPIC_API_KEY was set, never mockLlmGateway.isMockGatewayEnabled()
      // -- unlike every skill-turn path in this codebase, which always checks
      // the mock gateway first. On any environment where MOCK_LLM_GATEWAY=true
      // AND a real ANTHROPIC_API_KEY happens to also be configured (true on
      // wuce-staging), this made a genuine, unconditional real call to
      // api.anthropic.com on every product creation -- discovered via rlld-s1's
      // diagnostic logging, which traced the leak documented but never
      // root-caused in rlcc-s1 (2026-07-25) directly to this call.
      const _mockLlmGateway = require('./modules/mock-llm-gateway');
      if (_mockLlmGateway.isMockGatewayEnabled()) {
        return {
          mission:                'Mock-generated mission for ' + name + '.',
          roadmap:                '- Mock roadmap item 1\n- Mock roadmap item 2',
          techStack:              'Mock tech stack for ' + name + '.',
          constraints:            'Mock constraints.',
          architectureGuardrails: 'Mock architecture guardrails.'
        };
      }

      const apiKey = process.env.ANTHROPIC_API_KEY;

      if (!apiKey) {
        return { mission: '', roadmap: '', techStack: '', constraints: '', architectureGuardrails: '' };
      }

      const prompt = 'Generate product context files for a software product called "' + name + '".' +
        (description ? '\n\nProduct description: ' + description : '') +
        '\n\nReturn ONLY a JSON object (no markdown, no explanation) with exactly these 5 keys:\n' +
        '- mission: 2-3 sentences on what the product does and for whom\n' +
        '- roadmap: 3-5 bullet points on near-term priorities and strategic direction\n' +
        '- techStack: current or intended technology decisions and constraints (language, frameworks, infra)\n' +
        '- constraints: hard limits — budget, regulatory, team capability, timeline\n' +
        '- architectureGuardrails: key architectural decisions that must be respected (e.g. no monolith, API-first, etc.)\n\n' +
        'Each value should be a concise markdown string (1-5 sentences or bullet points). Return only the JSON.';

      const body = JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }]
      });

      const raw = await new Promise(function(resolve, reject) {
        const req = https.request({
          hostname: 'api.anthropic.com',
          path: '/v1/messages',
          method: 'POST',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body)
          }
        }, function(res) {
          let buf = '';
          res.on('data', function(c) { buf += c; });
          res.on('end', function() { resolve(buf); });
        });
        req.on('error', reject);
        req.write(body);
        req.end();
      });

      try {
        const parsed = JSON.parse(raw);
        const text = parsed.content && parsed.content[0] && parsed.content[0].text || '';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const draft = JSON.parse(jsonMatch[0]);
          return {
            mission:                draft.mission || '',
            roadmap:                draft.roadmap || '',
            techStack:              draft.techStack || '',
            constraints:            draft.constraints || '',
            architectureGuardrails: draft.architectureGuardrails || ''
          };
        }
      } catch (_e) {}

      return { mission: '', roadmap: '', techStack: '', constraints: '', architectureGuardrails: '' };
    });
    console.log('[psh-s3] generateProductDraft adapter wired');
  }

  // p3.2 — Upstash Redis session persistence (see Decision 9)
  if (process.env.UPSTASH_REDIS_REST_URL) {
    const _sessionRedis = require('./adapters/session-redis');
    const { setRedisAdapter, loadSessionsFromRedis } = require('./middleware/session');
    setRedisAdapter(_sessionRedis);
    _sessionRedis.logKeyStatus(console); // sps-s1: one warning if SESSION_ENCRYPTION_KEY is missing (logins then end on each deploy)
    loadSessionsFromRedis().catch(function(err) {
      console.error('[server] loadSessionsFromRedis failed:', err.message);
    });

    // wsm.2 — Skill session Redis persistence: turns survive Fly.io deploys
    const _skillSessionRedis = require('./adapters/skill-session-redis');
    const { setSkillSessionRedisAdapter, readSessionFromRedis, mergeRedisSessionData } = require('./routes/skills');
    const { setReadSessionFromRedis, setMergeRedisSessionData } = require('./routes/journey');
    setSkillSessionRedisAdapter(_skillSessionRedis);
    setReadSessionFromRedis(readSessionFromRedis);
    setMergeRedisSessionData(mergeRedisSessionData);
  }
}

// sec-perf AC1 — rate limiter for SSE turn endpoint (30 turns/min per tenant)
// Declared at module scope so it is accessible inside the request router (outside the wiring if-block).
const { createRateLimiter } = require('./middleware/rate-limiter');
const _turnStreamRateLimiter = createRateLimiter({ maxRequests: 30, windowMs: 60000 });

// Wire real GitHub pipeline-state fetcher for production (non-test) mode.
// Fetches .github/pipeline-state.json from the given owner/repo using the user's token.
if (process.env.NODE_ENV !== 'test') {
  // Wire real GitHub Contents API for listing artefacts in a feature directory.
  setFetchArtefactDirectory(async (owner, repo, featureSlug, token) => {
    const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/artefacts/${featureSlug}`;
    let response;
    try {
      response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept':        'application/vnd.github.v3+json'
        }
      });
    } catch (err) {
      console.error('[artefact-list] network error fetching artefact directory', err.message);
      return null;
    }
    if (!response.ok) {
      console.warn('[artefact-list] artefact directory fetch failed', response.status, owner, repo, featureSlug);
      return null;
    }
    return response.json();
  });

  setFetchPipelineState(async (owner, repo, token) => {
    // Local-first: read from disk when running locally so in-flight branch work is visible.
    const _fs        = require('fs');
    const _repoRoot  = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
    const _localPath = _path.join(_repoRoot, '.github', 'pipeline-state.json');
    if (_fs.existsSync(_localPath)) {
      try {
        const _localState = JSON.parse(_fs.readFileSync(_localPath, 'utf8'));
        // sarm-s2a: `features` stays the active list (the feature list shows active work only). An archived
        // feature is found by slug through findFeature, which is not part of the data (not enumerable).
        const _stateLookup = require('../enforcement/state-archive-lookup');
        Object.defineProperty(_localState, 'findFeature', {
          enumerable: false,
          value: function (slugOrId) {
            try { return _stateLookup.findFeature(_repoRoot, slugOrId); } catch (_) { return null; }
          }
        });
        return _localState;
      } catch (e) {
        console.warn('[feature-list] local pipeline-state parse error, falling back to GitHub API', e.message);
      }
    }

    // Remote fallback: fetch from GitHub API (used in production / remote repos)
    const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/.github/pipeline-state.json`;
    let response;
    try {
      response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept':        'application/vnd.github.v3+json'
        }
      });
    } catch (err) {
      console.error('[feature-list] network error fetching pipeline-state', err.message);
      return null;
    }
    if (!response.ok) {
      console.warn('[feature-list] pipeline-state fetch failed', response.status, owner, repo);
      return null;
    }
    const data = await response.json();
    const decoded = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
    return JSON.parse(decoded);
  });
}

// p1.1: Wire real GitHub org-fetch for tenant resolution (D37 rule 3 — separate wiring task)
if (process.env.NODE_ENV !== 'test') {
  setFetchOrgs(async function(accessToken, page) {
    const url = GITHUB_API_BASE + '/user/orgs?per_page=100&page=' + (page || 1);
    const response = await fetch(url, {
      headers: {
        'Authorization': 'token ' + accessToken,
        'Accept':        'application/json',
        'User-Agent':    'skills-pipeline-web-ui'
      }
    });
    if (!response.ok) {
      throw new Error('GitHub orgs fetch failed: ' + response.status);
    }
    const orgs = await response.json();
    const link = response.headers.get('link') || '';
    const nextMatch = link.match(/<[^>]+[?&]page=(\d+)[^>]*>;\s*rel="next"/);
    const nextPage = nextMatch ? parseInt(nextMatch[1], 10) : null;
    return { orgs: orgs, nextPage: nextPage };
  });
}

// tir-s8: Wire real GitHub org-MEMBERS fetch for bulk-add (D37 rule 3 — separate wiring
// task). Distinct from setFetchOrgs above (GET /user/orgs -- orgs a token belongs to);
// this calls GET /orgs/{org}/members -- the actual members of one specific org, given its
// name. Reuses the exact same link-header rel="next" pagination-parsing pattern as
// setFetchOrgs's own wiring, per the DoR contract (don't invent a new parser).
if (process.env.NODE_ENV !== 'test') {
  setFetchOrgMembers(async function(orgName, accessToken, page) {
    const url = GITHUB_API_BASE + '/orgs/' + encodeURIComponent(orgName) + '/members?per_page=100&page=' + (page || 1);
    const response = await fetch(url, {
      headers: {
        'Authorization': 'token ' + accessToken,
        'Accept':        'application/json',
        'User-Agent':    'skills-pipeline-web-ui'
      }
    });
    if (!response.ok) {
      throw new Error('GitHub org members fetch failed: ' + response.status);
    }
    const members = await response.json();
    const link = response.headers.get('link') || '';
    const nextMatch = link.match(/<[^>]+[?&]page=(\d+)[^>]*>;\s*rel="next"/);
    const nextPage = nextMatch ? parseInt(nextMatch[1], 10) : null;
    return { members: members, nextPage: nextPage };
  });
}

// owle.6 / wsd-s2: Wire pipeline-state auto-writer (runs on every gate-confirm success).
// Selects between the local-fs writer (real, git-backed checkouts -- local dev, CLI) and
// the GitHub-API writer (the production container, where `.dockerignore` excludes `.git/`
// so the local-fs writer's own isRealCheckout guard always throws) using the same signal
// pipeline-state-writer.js's factory already computes internally -- duplicated here so
// server.js can choose a factory without pipeline-state-writer.js needing to expose it.
{
  const repoRootForAdapter = process.env.COPILOT_REPO_PATH || _path.resolve(__dirname, '../..');
  if (process.env.NODE_ENV === 'test') {
    setPipelineStateWriter(function() {}); // no-op in test mode
  } else {
    const chosenFactory = selectPipelineStateWriterFactory(repoRootForAdapter, {
      localFs:   pipelineStateWriterFactory,
      githubApi: pipelineStateGithubWriterFactory,
    });
    setPipelineStateWriter(chosenFactory(repoRootForAdapter));
  }
}

// cdg.4: Wire validate adapter — DoR gate-confirm enforcement (D37 mandatory separate wiring)
{
  if (process.env.NODE_ENV === 'test') {
    setValidate(function() { return { exitCode: 0 }; }); // no-op in test mode
  } else {
    setValidate(require('../enforcement/cli-outer-loop').validate);
  }
}

// cdg.5: Wire writeTrace adapter -- gate-confirm chain-hash trace emission (D37 mandatory separate wiring)
{
  if (process.env.NODE_ENV === 'test') {
    setWriteTrace(function() {}); // no-op in test mode
  } else {
    setWriteTrace(require('../enforcement/governance-package').writeTrace);
  }
}

// mgfd-s1: bri-s3.1 built the mock LLM gateway as its own D37 adapter
// (mock-llm-gateway.js's _mockGatewayClient), and isMockGatewayEnabled()'s own
// documented contract is NODE_ENV=test OR MOCK_LLM_GATEWAY=true (hard-blocked
// whenever NODE_ENV=production) — but the ONLY place that ever called
// wireDefaultMockGatewayClient() was nested inside a NODE_ENV==='test'-only
// block below, so a MOCK_LLM_GATEWAY=true staging process (NODE_ENV='staging',
// per fly.staging.toml) never actually wired the adapter: isMockGatewayEnabled()
// correctly returned true, but getMockResponse() still threw "Adapter not
// wired: mockGatewayClient" for every turn, silently swallowed by
// htmlSubmitTurn's try/catch into an empty {"done":false,"response":""}
// response. This is the second, distinct root cause found while live-verifying
// the Dockerfile/tests-directory fix in the same story — moving the wiring
// call here (gated only on isMockGatewayEnabled(), not on NODE_ENV==='test'
// specifically) makes it run whenever the adapter is actually meant to be
// active, matching the module's own documented activation rule instead of a
// narrower one. See artefacts/2026-07-23-mock-gateway-fixtures-deploy-fix/
// decisions.md.
{
  const _mockLlmGateway = require('./modules/mock-llm-gateway');
  if (_mockLlmGateway.isMockGatewayEnabled()) {
    _mockLlmGateway.wireDefaultMockGatewayClient();
  }
}

// ── dss-s1: narrow, staging-only bypass for the 4 /test/* routes the
// @mocked smoke suite needs against real wuce-staging ───────────────────────
// Reuses a1-staging-safe-auth-stub's own double-gate philosophy and its
// established secret (E2E_STAGING_AUTH_STUB_SECRET, already a Fly secret on
// wuce-staging AND a GitHub Actions repo secret) rather than minting a new
// one -- see serlb-s1 (routes/auth-email.js) for the same reuse precedent.
// A distinct header name per mechanism, matching that same precedent
// (x-e2e-stub-secret for a1, x-e2e-rate-limit-bypass for serlb-s1, this one
// for the 4 named /test/* routes only -- see decisions.md and the ADR-018
// addendum in architecture-guardrails.md for the full rationale). Deliberately
// self-contained here rather than a shared cross-module helper, matching
// auth-email.js's own convention.
const TEST_ENDPOINT_BYPASS_SECRET_ENV_VAR = 'E2E_STAGING_AUTH_STUB_SECRET';
const TEST_ENDPOINT_BYPASS_HEADER_NAME = 'x-e2e-test-endpoint-bypass';

function _testEndpointBypassSecretConfigured() {
  return !!process.env[TEST_ENDPOINT_BYPASS_SECRET_ENV_VAR];
}

/** Constant-time comparison of the request-supplied header against the configured secret. */
function _testEndpointBypassHeaderMatches(req) {
  const expected = process.env[TEST_ENDPOINT_BYPASS_SECRET_ENV_VAR] || '';
  const supplied = (req.headers && req.headers[TEST_ENDPOINT_BYPASS_HEADER_NAME]) || '';
  const suppliedBuf = Buffer.from(String(supplied));
  const expectedBuf = Buffer.from(expected);
  if (suppliedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(suppliedBuf, expectedBuf);
}

/**
 * True when either the existing NODE_ENV=test gate is satisfied (unchanged,
 * local-harness behaviour), OR the staging-only secret is configured AND the
 * request presents a matching bypass header. Used ONLY by the 4 named
 * /test/* routes this story scopes -- every other /test/* route keeps its
 * original, narrower NODE_ENV=test-only condition untouched (AC7).
 * @param {object} req
 * @returns {boolean}
 */
function _isTestEndpointAllowed(req) {
  return process.env.NODE_ENV === 'test' ||
    (_testEndpointBypassSecretConfigured() && _testEndpointBypassHeaderMatches(req));
}

// ── Test-mode infrastructure (NODE_ENV=test only) ─────────────────────────
// Pre-seed a well-known test session and override the artefact fetcher with
// fixture files so E2E tests can authenticate and render artefacts without
// hitting the real GitHub API.
//
// E2E_SESSION_ID is a 64-char hex string that Playwright's auth fixture
// injects as the `session_id` cookie.  The session has an accessToken so
// the authGuard passes on every protected route.
//
// SECURITY: The seeded token ('e2e-test-access-token') is not a real GitHub
// credential.  The test fetcher is never active outside NODE_ENV=test.
if (process.env.NODE_ENV === 'test') {
  const { seedTestSession }          = require('./middleware/session');
  const { setFetcher }               = require('./routes/artefact');
  const { ArtefactNotFoundError }    = require('./adapters/artefact-fetcher');
  const _fs   = require('fs');
  const _path = require('path');

  // stis-s1: no-op git-commit adapter in test mode. The shared e2e webServer
  // subprocess drives handlePostTurnStreamHtml through completed mock-gateway
  // artefact turns (discovery/design/definition/etc. success fixtures all
  // contain ---ARTEFACT-START---/---ARTEFACT-END--- markers) with no way for
  // an HTTP-driven Playwright spec to call setSkillTurnGitCommitAdapter()
  // directly. Without this, every e2e run that completes a stage would fire
  // a real git commit into this checkout — reproducing the exact defect this
  // story exists to fix. See decisions.md (stis-s1 finding, beyond original
  // DoR-contract scope — found by this story's own exhaustive AC3 search).
  const { setSkillTurnGitCommitAdapter } = require('./routes/skills');
  setSkillTurnGitCommitAdapter(function stisS1NoOpGitCommitTestMode() { /* no-op in test mode */ });

  // Well-known session ID shared between server and auth fixture.
  const E2E_SESSION_ID = 'e2e' + '0'.repeat(60) + '1';
  seedTestSession(E2E_SESSION_ID, {
    accessToken: 'e2e-test-access-token',
    userId:      9999,
    login:       'e2e-tester',
    tenantId:    'e2e-tester', // bri-s3.5: tenant-scoped billing/plan-state routes need this
  });

  // bri-s3.4: wire the GET /journeys (bee.2) aggregate-list D37 adapter in
  // test mode too. It previously only got wired inside the
  // WIRE_SKILL_ADAPTERS-gated block further up this file, so /journeys threw
  // "Adapter not wired: _listJourneys" for every NODE_ENV=test run -- a
  // pre-existing gap this story's cross-tenant-isolation E2E spec surfaced
  // (AC2 needs to confirm the aggregate journey list never leaks tenant B
  // rows). No external dependency here (same journey-store module already
  // used by the production wiring; falls back to its in-memory map when no
  // disk/pg adapter is set, which is always the case in NODE_ENV=test) --
  // safe to wire unconditionally.
  {
    const _journeyStoreForTest = require('./modules/journey-store');
    setListJourneys(async function(tenantId) {
      var all = _journeyStoreForTest.listJourneys();
      return tenantId ? all.filter(function(j) { return j.tenantId === tenantId; }) : all;
    });
  }

  // Fixture fetcher: serves <type>-sample.md for the canonical test slug;
  // throws ArtefactNotFoundError for any other slug (exercises the 404 path).
  const FIXTURE_DIR  = _path.join(__dirname, '../../tests/fixtures/markdown');
  const TEST_SLUG    = '2026-05-02-web-ui-copilot-execution-layer';
  setFetcher(function e2eTestFetcher(slug, artefactType) {
    if (slug !== TEST_SLUG) {
      return Promise.reject(new ArtefactNotFoundError(slug, artefactType));
    }
    const fixturePath = _path.join(FIXTURE_DIR, artefactType + '-sample.md');
    if (!_fs.existsSync(fixturePath)) {
      return Promise.reject(new ArtefactNotFoundError(slug, artefactType));
    }
    return Promise.resolve(_fs.readFileSync(fixturePath, 'utf8'));
  });

  // ── Stub skill turn stream adapter (NODE_ENV=test) ───────────────────────
  // Wires a canned streaming response so the definition canvas can be driven
  // from the browser without a real model API call or GitHub token.
  // Submit any turn in the chat and the stub returns a fixed definition artefact.
  const { setSkillTurnExecutorStreamAdapter } = require('./routes/skills');
  const _STUB_ARTEFACT = [
    '# Definition — Stub Feature',
    '',
    '**Slicing strategy:** vertical',
    '',
    '## Epic 1 — Platform Core',
    '',
    '### s.1 — Set up repository',
    '',
    'Complexity: 1',
    '',
    '### s.2 — Configure CI pipeline',
    '',
    'Complexity: 2',
    '',
    '## Epic 2 — Operator Tools',
    '',
    '### s.3 — Build operator dashboard',
    '',
    'Complexity: 2',
    '',
    '### s.4 — Add export feature',
    '',
    'Complexity: 1',
    '',
    // csd-s3/csd-s4 (found post-DoD, see decisions.md): this stub is
    // skill-agnostic (no skill name is passed to the adapter function
    // below), so both diagram marker types are included -- whichever
    // session (/design or /definition) drives a turn locally sees both,
    // exercising the same canvas-rendering path either fixture would.
    '---CANVAS-JSON: {"type":"system-architecture","title":"System Architecture","content":{"mermaid":"flowchart TD\\n    WEBUI[Web UI]\\n    STUBSVC[Stub Service]\\n    POSTGRES[(Postgres)]\\n    WEBUI --> STUBSVC\\n    STUBSVC --> POSTGRES"}}---',
    '',
    '---CANVAS-JSON: {"type":"program-design","title":"Program Design","content":{"mermaid":"flowchart LR\\n    ROUTE[routes/stub-feature.js]\\n    STORE[adapters/stub-feature-store.js]\\n    ROUTE --> STORE"}}---',
    '',
    '---ARTEFACT-COMPLETE---',
    '',
    // lpw-s5: end on a question. The chat page auto-continues any turn that is not done and has no "?" in its text,
    // with no bound, so a stub that ended without one made every fresh chat page re-send hidden "continue" turns
    // forever and left the send button disabled (the model-session specs timed out on that, not on a missing model).
    'Does this structure look right to you?',
  ].join('\n');

  setSkillTurnExecutorStreamAdapter(function stubSkillTurnStream(_sys, _hist, _user, _token, onChunk) {
    // Stream the stub artefact in small chunks to exercise the chunked display path
    const words = _STUB_ARTEFACT.split(' ');
    let i = 0;
    return new Promise(function(resolve) {
      function next() {
        if (i >= words.length) { resolve(_STUB_ARTEFACT); return; }
        const chunk = (i === 0 ? '' : ' ') + words[i++];
        onChunk(chunk);
        setTimeout(next, 8);
      }
      next();
    });
  });

  // lab-s3.3: plenty of credit in test mode so existing E2E tests are not blocked by the guard
  // crd-s1: a store that really counts, so charging and refusal behave as they do against Postgres
  setCreditsAdapter(require('./modules/test-credit-store').createTestCreditStore(9999));

  // lab-s3.4: no-op webhook DB in test mode — rowCount=1 so each event appears as new (not a duplicate)
  // The check-lab-s3.4-stripe-webhook.js unit tests inject their own mock directly via setWebhookDbAdapter().
  setWebhookDbAdapter({ query: async function() { return { rows: [], rowCount: 1 }; } });

  // jlc-s1: fake, in-process Postgres-shaped adapter for tenant_plan in test mode. Unlike the
  // credits stub above (stateless — always returns a fixed balance), this one must be stateful:
  // the @mocked/@billing E2E spec (bri-s3.5-billing-journey.spec.js) drives real upgrade →
  // payment-failure → cancellation transitions across multiple HTTP requests within the same
  // server process and asserts the plan state actually changed between them. A Map-backed fake
  // that understands the same INSERT/SELECT/DELETE shapes tenant-plan.js issues against a real
  // Postgres pool preserves that behavior without needing a real DB in this test variant.
  (function() {
    var _testPlanRows = new Map();
    setPlanStateAdapter({
      query: async function(sql, params) {
        if (sql.indexOf('INSERT INTO tenant_plan') !== -1) {
          _testPlanRows.set(params[0], { plan: params[1], status: params[2] });
          return { rows: [], rowCount: 1 };
        }
        if (sql.indexOf('SELECT plan, status FROM tenant_plan') !== -1) {
          var row = _testPlanRows.get(params[0]);
          return { rows: row ? [{ plan: row.plan, status: row.status }] : [] };
        }
        if (sql.indexOf('DELETE FROM tenant_plan') !== -1) {
          _testPlanRows.clear();
          return { rows: [], rowCount: 0 };
        }
        return { rows: [] };
      }
    });
  })();

  // bri-s3.5: fake Stripe adapter in test mode so the @mocked/@billing E2E spec can
  // drive POST /webhook/stripe with synthetic event payloads. No real Stripe secret
  // is ever available in this variant, so a real signature cannot be constructed —
  // constructEvent simply parses the raw request body as the event object, mirroring
  // the same synthetic-event pattern check-lab-s3.4-stripe-webhook.js's unit tests
  // already use via monkeypatched adapters. checkout/portal session creation still
  // throw — the E2E spec never calls /billing/checkout, so this only guards against
  // an accidental real-looking call slipping through unnoticed (AC5).
  setStripeAdapter({
    webhooks: {
      constructEvent: function(rawBody) { return JSON.parse(rawBody.toString()); }
    },
    checkout: { sessions: { create: async function() {
      throw new Error('Real Stripe Checkout must not be invoked in NODE_ENV=test');
    } } },
    billingPortal: { sessions: { create: async function() {
      throw new Error('Real Stripe Billing Portal must not be invoked in NODE_ENV=test');
    } } }
  });

  // lab-s2.3: wire user-flags adapter in test mode — per-user in-memory tracking that
  // mirrors the real github_first_login table semantics (bri-s3.6): an id never seen
  // before is first-login=true; clearFirstLoginFlag marks it false for all subsequent
  // logins. This lets the E2E auth journey spec browser-drive both the first-time
  // (/welcome) and returning (/dashboard) paths using the same synthetic identity,
  // exactly as its own verification script's Scenario 1/2 do. No existing E2E spec
  // calls getFirstLoginFlag (only reachable via the real /auth/github/callback route),
  // so this replaces the prior blanket 'always false' stub without affecting other specs.
  const _bri36FirstLoginCleared = new Set();
  setUserFlagsAdapter({
    getFirstLoginFlag:   async function(userId) { return !_bri36FirstLoginCleared.has(String(userId)); },
    clearFirstLoginFlag: async function(userId) { _bri36FirstLoginCleared.add(String(userId)); }
  });

  // bri-s3.6: deterministic GitHub OAuth exchange stub (test mode only) — lets the E2E
  // auth journey spec drive the real /auth/github -> /auth/github/callback redirect
  // chain without ever contacting github.com. The authorisation `code` value IS the
  // synthetic GitHub login name, so a spec can reuse the same code across two logins
  // (first-time, then returning) to exercise both AC1 and AC2 with one identity.
  // AC5: this is the "provider exchange stubbed" half of the @mocked contract — the
  // real gitHubProviderAdapter (which calls fetch() against github.com) is replaced,
  // so a global.fetch/network spy during the E2E run records zero real calls.
  setProviderAdapter({
    exchangeCode: async function(code) { return 'e2e-oauth-token-' + code; },
    getUserIdentity: async function(token) {
      const login = String(token).replace(/^e2e-oauth-token-/, '');
      let id = 0;
      for (let i = 0; i < login.length; i++) { id = (id * 31 + login.charCodeAt(i)) % 900000; }
      return { id: 900000000 + id, login: login };
    }
  });

  // bri-s3.3: wire org fetch for TENANT_ORG_ALLOWLIST mode in test
  // (returns the allowlist orgs as if the user is a member of all of them).
  // In production, this is wired above (NODE_ENV !== 'test').
  setFetchOrgs(async function() {
    const allowlist = process.env.TENANT_ORG_ALLOWLIST || '';
    const orgs = allowlist.split(',').map(function(s) { return s.trim(); }).filter(Boolean).map(function(name) { return { login: name }; });
    return { orgs: orgs, nextPage: null };
  });

  // bri-s3.2: wire the real bcrypt password adapter and the real (non-streaming)
  // skill-turn executor even in NODE_ENV=test. Both blocks below normally live
  // behind the `WIRE_SKILL_ADAPTERS=true` gate (see the big conditional near
  // the top of this file) because most of what that gate wires needs a real
  // DB/Stripe/GitHub token. These two do not: bcrypt is pure crypto with no
  // external dependency, and the real skillTurnExecutor's `meta.stage` routing
  // is exactly what lets it defer to S3.1's mock LLM gateway (isMockGatewayEnabled()
  // is already true in NODE_ENV=test) instead of a real provider — so wiring it
  // here does not risk a real network call. This lets the @mocked signup ->
  // onboarding -> first-feature journey spec (bri-s3.2) exercise the REAL
  // signup and chat-turn handlers without needing WIRE_SKILL_ADAPTERS at all.
  setPasswordAdapter(require('bcrypt'));
  {
    const { setSkillTurnExecutorAdapter: _setRealTurnExecutor } = require('./routes/skills');
    const { skillTurnExecutor: _realTurnExecutorForTest } = require('../modules/skill-turn-executor');
    _setRealTurnExecutor(_realTurnExecutorForTest);
  }
  // bri-s3.2: wire the real generateProductDraft adapter too — it already
  // no-ops (returns a blank draft, zero network calls) when ANTHROPIC_API_KEY
  // is unset, which it deliberately is not set to in the shared E2E webServer
  // env. Needed so POST /products/new (the "Generate context files" step)
  // does not throw "Adapter not wired" for the bri-s3.2 product-creation spec.
  setGenerateProductDraft(async function(fields) {
    if (!process.env.ANTHROPIC_API_KEY) {
      return { mission: '', roadmap: '', techStack: '', constraints: '', architectureGuardrails: '' };
    }
    // Real-key path intentionally left unimplemented here — this test-mode
    // wiring only exists to satisfy the D37 "must be wired" adapter contract
    // when ANTHROPIC_API_KEY is absent, which is always true in E2E CI.
    return { mission: '', roadmap: '', techStack: '', constraints: '', architectureGuardrails: '' };
  });

  // bri-s3.2: in-memory fake users/products DB for NODE_ENV=test when no real
  // DATABASE_URL is configured. Lets the REAL email/password signup
  // (routes/auth-email.js) and REAL product-creation/dashboard handlers
  // (routes/products.js) run end-to-end in the @mocked Playwright suite
  // without needing a live Postgres instance. No-op when DATABASE_URL is set
  // (that branch already wires the real Pool above and takes precedence).
  if (!process.env.DATABASE_URL) {
    const { createFakeTestDb } = require('./adapters/fake-test-db');
    const _fakeTestDb = createFakeTestDb();
    setUserDb(_fakeTestDb);
    _pshPool = _fakeTestDb;
    setFeatureEditsPool(_pshPool); // ep2-s4 Task 5 -- fake-test-db already supports feature_edits (see adapters/fake-test-db.js)
    console.log('[bri-s3.2] fake in-memory users/products DB wired (NODE_ENV=test, no DATABASE_URL)');

    // gac-s4: the same results store, backed by the fake database in test mode.
    wireGateCheckResults(_fakeTestDb).then(function() {
      console.log('[gac-s4] gate check results store wired (fake database, NODE_ENV=test)');
    });

    // bmau-s1: modulesAdapter was previously only ever wired inside the
    // `if (process.env.DATABASE_URL)` block above (a1's own gap, predating
    // this story) -- every module/bulk-assign call in the standard local/CI
    // harness (NODE_ENV=test, no DATABASE_URL) threw "Adapter not wired"
    // with no fake-test-db fallback at all. Wired here, same fake db
    // instance already backing products/users above.
    setModulesAdapter(_fakeTestDb);
    console.log('[bmau-s1] fake in-memory modules adapter wired (NODE_ENV=test, no DATABASE_URL)');

    // lpw-s3: export-data-source's ownerRepoForFeature (the repository a completed stage's artefact is committed to)
    // was only wired in the DATABASE_URL block above (mtrr-s1), so in the test server it threw "pool not wired" and
    // every stage completion of a product-linked feature answered 502. Same fake db instance as products/journeys.
    require('./adapters/export-data-source').setDbPool(_fakeTestDb);
    console.log('[lpw-s3] fake in-memory pool wired for ownerRepoForFeature (NODE_ENV=test, no DATABASE_URL)');

    // rbg-s1: the arl-s1/tir-s1/tir-s7/tir-s9/sec-perf-s2 role adapters
    // (setGetRoleForTenant, setGetCurrentRole) were previously only ever
    // wired inside the `if (process.env.DATABASE_URL)` block above -- the
    // same gap bmau-s1 found and fixed for setModulesAdapter just above.
    // With no fake-db fallback, every role lookup in the standard local/CI
    // harness (NODE_ENV=test, no DATABASE_URL) threw "Adapter not wired",
    // caught by both call sites (routes/auth.js at login, require-admin.js's
    // live re-check) and silently defaulted to non-admin -- meaning no E2E
    // test could ever verify real admin-role-gated behaviour locally. Wired
    // here, same fake db instance already backing team_memberships/
    // person_identities via _pshPool above (bri-s3.3's own seed-multi-user-
    // roles test endpoint writes through that same instance).
    setGetRoleForTenant(function(tenantId, identityKey, provider) {
      return resolveRoleForPerson(_fakeTestDb, identityKey || tenantId, tenantId, provider);
    });
    // lrtc-s1: accepts and forwards identityKey too, mirroring the fix just
    // above for the real-DATABASE_URL branch -- without it, this fake-db
    // branch reproduced the exact same tenant-mate-collapse bug the real
    // branch had, just against in-memory data instead of Postgres.
    setGetCurrentRole(function(tenantId, identityKey) {
      return getRoleForTenant(tenantId, identityKey);
    });
    console.log('[rbg-s1/lrtc-s1] fake in-memory team_memberships role adapter wired, identity-aware (NODE_ENV=test, no DATABASE_URL)');

    // s1.1: bridge the in-memory journey-store's async write-through to this
    // SAME fake db instance, test-mode only. Without this, real journeys
    // (created via the real disk-backed journey-store) are invisible to the
    // kanban board's own _pshPool-backed queries and to the new board-advance
    // endpoint's tenant-ownership check -- the two stores would silently
    // diverge in local E2E runs (a real advance would mutate the in-memory
    // journey but never be reflected on the next board render). Wiring
    // journey-store's existing setPgAdapter() extension point (the SAME one
    // production uses for the real Postgres adapter above) at this fake db
    // makes a real create -> real advance -> real board re-render loop
    // testable end-to-end locally, without a live Postgres instance.
    // NOTE: re-requires './modules/journey-store' rather than reusing the
    // `_journeyStore` const from the WIRE_SKILL_ADAPTERS-guarded block above
    // -- that const is block-scoped to an `if` this code path does not run
    // under in the standard E2E webServer config (no WIRE_SKILL_ADAPTERS=true),
    // so it would be out of scope here. require() returns the same cached
    // singleton module either way.
    require('./modules/journey-store').setPgAdapter({
      saveJourney: function(journey) {
        return _fakeTestDb._upsertJourney({
          journey_id: journey.journeyId,
          tenant_id: journey.tenantId || null,
          product_id: journey.productId || null,
          feature_slug: journey.featureSlug,
          stage: journey.activeSkill || null,
          active_session_id: journey.activeSessionId || null
        });
      }
    });

    // dsh-s3: bridge session-turns-pg.js's D37 injectable adapter to this SAME
    // fake db instance, test-mode only. Without this, writeSessionTurns/
    // getTurnsForStage (dsh-s1/dsh-s2) throw "Adapter not wired" in every
    // local E2E run, since setSessionTurnsStore is otherwise only wired above
    // when a real DATABASE_URL is configured. Mirrors the setPgAdapter bridge
    // immediately above -- same fake db, a second narrow query surface
    // (session_turns) added to fake-test-db.js's query() rather than a
    // second, independently-drifting in-memory store.
    require('./adapters/session-turns-pg').setSessionTurnsStore(_fakeTestDb);
  }

}

// dss-s1: moved outside the NODE_ENV=test block -- see decisions.md. This
// instrumentation has no side effects on the underlying call (always
// forwards to the original https.request unmodified) and is the only way
// the widened GET /test/real-llm-call-count route (staging-safe below) can
// report a true, non-trivial count rather than always reading 0 on staging.
//
// bri-s3.2 AC5: real-LLM-call counter. Wraps https.request so an @mocked E2E
// spec can assert zero real calls were made to the Anthropic or Copilot
// Chat Completions APIs during the whole spec file's run, via
// GET /test/real-llm-call-count. Only counts calls whose hostname matches
// a real LLM provider — never affects the call itself (always forwards to
// the original https.request).
{
  let _realLlmCallCount = 0;
  const _origHttpsRequest = https.request;
  https.request = function(options) {
    const hostname = (options && (options.hostname || options.host)) || '';
    if (hostname === 'api.anthropic.com' || String(hostname).indexOf('githubcopilot.com') !== -1) {
      _realLlmCallCount++;
    }
    return _origHttpsRequest.apply(https, arguments);
  };
  global.__BRI_S3_2_REAL_LLM_CALL_COUNT__ = function() { return _realLlmCallCount; };
}

// dsa-s1 -- small JSON-response helper, matching routes/products.js's own
// local _sendJson (there is no shared one at this module's scope yet).
function _dsaS1SendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Parse query parameters from a URL into a plain object. */
function parseQuery(searchParams) {
  const result = {};
  for (const [key, val] of searchParams.entries()) {
    result[key] = val;
  }
  return result;
}

/**
 * Route and handle an incoming request.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
async function router(req, res) {
  const parsed   = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsed.pathname;

  req.query = parseQuery(parsed.searchParams);

  // ── Test-mode session-seed endpoint ───────────────────────────────────────
  // Must be handled BEFORE sessionMiddleware to avoid a double Set-Cookie.
  // Playwright's withAuth fixture calls this to re-seed the test session
  // (handles cases where a prior test consumed/mutated it, e.g. via logout).
  // bjs-s1: widened from NODE_ENV=test-only to _isTestEndpointAllowed(req) --
  // dss-s1's existing staging-safe gate -- since bri-s3.5 depends on this
  // route and was otherwise unreachable on real wuce-staging. Unlike the 4
  // routes dss-s1 already covers, this one MINTS a fully-authenticated
  // session for a caller-chosen tenantId, so a stricter guard applies below:
  // any explicitly-supplied tenantId must be unmistakably synthetic (e2e-
  // prefixed), so a leaked secret can never mint a session for a real tenant.
  if (pathname === '/test/session' && req.method === 'GET' && _isTestEndpointAllowed(req)) {
    const { seedTestSession } = require('./middleware/session');
    // bri-s3.5: optional ?sessionId=&tenantId= overrides let a spec seed an isolated
    // session (its own cookie, its own tenant) instead of the shared default — used
    // by the billing journey spec's usage-gate scenario so a per-tenant journey cap
    // doesn't collide with other spec files that share the default e2e-tester tenant.
    // Callers that omit both query params get the original, unchanged default session.
    const sessionId = (req.query && req.query.sessionId) || ('e2e' + '0'.repeat(60) + '1');
    const tenantId  = (req.query && req.query.tenantId) || 'e2e-tester';
    if (!/^e2e-/i.test(tenantId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'tenantId must start with "e2e-"' }));
      return;
    }
    // fix-forward (post-launch): this route's own gate (_isTestEndpointAllowed
    // above) already validates the staging-safe bypass secret+header, but
    // seedTestSession() had its own separate, unconditional NODE_ENV=test
    // check that always threw on real staging regardless -- allowOutsideTest
    // asserts that this specific call site has already passed an equivalent
    // gate, so it is safe to bypass seedTestSession's own internal check here.
    seedTestSession(sessionId, {
      accessToken: 'e2e-test-access-token',
      userId:      9999,
      login:       'e2e-tester',
      tenantId:    tenantId,
    }, { allowOutsideTest: true });
    // Return Set-Cookie so Playwright's APIRequestContext (page.request) stores
    // the session cookie in its own cookie jar. Without this, page.request.post()
    // doesn't send the cookie because APIRequestContext has a separate cookie store
    // from the browser context that context.addCookies() fills.
    // No Secure flag — we run on HTTP in test mode; SameSite=Lax allows API calls.
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': `session_id=${sessionId}; HttpOnly; SameSite=Lax; Path=/`,
    });
    res.end(JSON.stringify({ sessionId: sessionId, login: 'e2e-tester' }));
    return;
  }

  // fix-forward (post-launch): staging-safe remote tenant-cap override,
  // replacing bri-s3.5's own local tenant-caps.json file write. A CI test
  // runner's local filesystem write has zero effect on a real deployed
  // server's own filesystem (a different process, a different container) --
  // this route lets a test set/clear a per-tenant cap on the ACTUAL server
  // process being tested against, in memory, taking effect immediately.
  if (pathname === '/test/tenant-cap' && req.method === 'POST' && _isTestEndpointAllowed(req)) {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const tenantId = body.tenantId;
    if (!tenantId || !/^e2e-/i.test(tenantId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'tenantId must start with "e2e-"' }));
      return;
    }

    const _tenantPlanForCap = require('./modules/tenant-plan');
    if (body.cap == null) {
      _tenantPlanForCap.clearTenantCapOverride(tenantId);
    } else {
      _tenantPlanForCap.setTenantCapOverride(tenantId, Number(body.cap));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ tenantId: tenantId, cap: body.cap == null ? null : Number(body.cap) }));
    return;
  }

  // dic-canvas E2E: seed a definition session with stub artefact content
  if (pathname === '/test/seed-definition-session' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    const { _setHtmlSession } = require('./routes/skills');
    const _uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const _sessionId = 'def-e2e-' + _uid;
    _setHtmlSession(_sessionId, {
      skillName:      'definition', ownerId: 'e2e-tester', tenantId: 'e2e-tester',
      sessionPath:    null,
      systemPrompt:   'test',
      turns:          [],
      artefactContent: [
        '# Definition — E2E Canvas Test Feature',
        '',
        '**Slicing strategy:** vertical',
        '',
        '## Epic 1 — Platform Core',
        '',
        '### s.1 — Set up repo',
        '',
        'Complexity: 1',
        '',
        '### s.2 — Configure CI',
        '',
        'Complexity: 2',
        '',
        '## Epic 2 — Operator Tools',
        '',
        '### s.3 — Build dashboard',
        '',
        'Complexity: 2',
        '',
      ].join('\n'),
      artefactPath:   null,
      done:           false,
      journeyId:      null,
      phaseModel:     [{ name: 'Phase 1 (current)', isCurrent: true }],
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ sessionId: _sessionId }));
    return;
  }

  // wnl-s2 E2E: seed a "done" skill-session chat with an active journey gate
  // (session.done + session.journeyId both set), so the Playwright spec can
  // drive the real GET /skills/:name/sessions/:id/chat render path and
  // observe the live .sw-journey-gate control's own sticky-scroll behaviour
  // -- mirrors seed-definition-session's own _setHtmlSession pattern above,
  // parameterised on skillName/turnCount since this story's own AC1 needs a
  // page taller than the viewport to distinguish "stayed sticky" from
  // "nothing to scroll past".
  if (pathname === '/test/seed-journey-gate-session' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    const { _setHtmlSession } = require('./routes/skills');
    let body = '';
    for await (const chunk of req) body += chunk;
    let parsed = {};
    try { parsed = JSON.parse(body || '{}'); } catch (_) { parsed = {}; }
    const skillName = parsed.skillName || 'discovery';
    const turnCount = Number.isInteger(parsed.turnCount) ? parsed.turnCount : 1;
    const _uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const _sessionId = 'wnl-s2-e2e-' + _uid;
    const turns = [];
    for (let i = 0; i < turnCount; i++) {
      turns.push({ role: 'user', content: 'Test question ' + i + ' — ' + 'padding '.repeat(40) });
      turns.push({ role: 'assistant', content: 'Test answer ' + i + ' — ' + 'padding '.repeat(40) });
    }
    _setHtmlSession(_sessionId, {
      skillName:      skillName, ownerId: 'e2e-tester', tenantId: 'e2e-tester',
      sessionPath:    null,
      systemPrompt:   'test',
      turns:          turns,
      artefactContent: '# Test artefact\n\nContent.',
      artefactPath:   'artefacts/wnl-s2-e2e-test/' + skillName + '.md',
      done:           true,
      journeyId:      'wnl-s2-e2e-journey-' + _uid,
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ sessionId: _sessionId }));
    return;
  }

  // csd-s1 E2E (AC2): seed an /ideate session with a hand-authored data-model
  // diagram block pre-populated in session.canvasBlocks, so the Playwright
  // spec can drive the real GET /skills/ideate/sessions/:id/chat render path
  // (canvasBlocksInitScript's initial-hydration appendCanvasBlock() calls,
  // a4's own mechanism) without needing a real/mocked model turn at all —
  // the fixture content is hand-authored, not agent-generated (out of scope
  // per the story), so no LLM round trip is needed to prove rendering works.
  if (pathname === '/test/seed-ideate-canvas-session' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    const { _setHtmlSession } = require('./routes/skills');
    let _body = '';
    req.on('data', chunk => { _body += chunk; });
    req.on('end', () => {
      let _parsed = {};
      try { _parsed = JSON.parse(_body || '{}'); } catch (_) { _parsed = {}; }
      const _uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const _sessionId = 'ideate-e2e-' + _uid;
      _setHtmlSession(_sessionId, {
        skillName:      'ideate', ownerId: 'e2e-tester', tenantId: 'e2e-tester',
        sessionPath:    null,
        systemPrompt:   'test',
        turns:          [],
        artefactContent: null,
        artefactPath:   null,
        done:           false,
        journeyId:      null,
        assumptionCardsEnabled: true,
        canvasBlocks:   Array.isArray(_parsed.canvasBlocks) ? _parsed.canvasBlocks : []
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ sessionId: _sessionId }));
    });
    return;
  }

  // ── /test/canvas — one-shot browser shortcut (NODE_ENV=test only) ──────────
  // GET this URL in the browser to:
  //   1. authenticate as e2e-tester (no GitHub OAuth needed)
  //   2. seed a definition session with stub artefact content
  //   3. redirect straight to the canvas chat page
  // The stub skill-turn adapter (wired above) returns a canned definition
  // artefact when you submit any turn, so the full drag/add/apply flow is
  // testable without a real model API call or GitHub token.
  if (pathname === '/test/canvas' && req.method === 'GET' && process.env.NODE_ENV === 'test') {
    const { seedTestSession } = require('./middleware/session');
    const { _setHtmlSession } = require('./routes/skills');
    const E2E_SESSION_ID = 'e2e' + '0'.repeat(60) + '1';
    seedTestSession(E2E_SESSION_ID, {
      accessToken: 'e2e-test-access-token',
      userId:      9999,
      login:       'e2e-tester',
      tenantId:    'e2e-tester', // bri-s3.5: tenant-scoped billing/plan-state routes need this
    });
    const _uid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const _defSessionId = 'def-e2e-' + _uid;
    _setHtmlSession(_defSessionId, {
      skillName:      'definition', ownerId: 'e2e-tester', tenantId: 'e2e-tester',
      sessionPath:    null,
      systemPrompt:   'test',
      turns:          [],
      artefactContent: [
        '# Definition — Stub Canvas Feature',
        '',
        '**Slicing strategy:** vertical',
        '',
        '## Epic 1 — Platform Core',
        '',
        '### s.1 — Set up repository',
        '',
        'Complexity: 1',
        '',
        '### s.2 — Configure CI pipeline',
        '',
        'Complexity: 2',
        '',
        '## Epic 2 — Operator Tools',
        '',
        '### s.3 — Build operator dashboard',
        '',
        'Complexity: 2',
        '',
        '### s.4 — Add export feature',
        '',
        'Complexity: 1',
        '',
      ].join('\n'),
      artefactPath:   null,
      done:           false,
      journeyId:      null,
      phaseModel:     [{ name: 'Phase 1 (current)', isCurrent: true }],
    });
    res.writeHead(302, {
      'Location':   `/skills/definition/sessions/${_defSessionId}/chat`,
      'Set-Cookie': `session_id=${E2E_SESSION_ID}; HttpOnly; SameSite=Lax; Path=/`,
    });
    res.end();
    return;
  }

  // bri-s3.5 AC5 — test-only Stripe call-count spy read. Lets the @mocked/@billing
  // E2E spec assert zero real Stripe API calls happened during the billing journey
  // (NODE_ENV=test guard mirrors every other /test/* endpoint above).
  if (pathname === '/test/stripe-call-count' && req.method === 'GET' && _isTestEndpointAllowed(req)) {
    const { getCheckoutCallCount } = require('./modules/stripe-client');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ count: getCheckoutCallCount() }));
    return;
  }

  // Attach session before routing
  await sessionMiddleware(req, res);

  // oiso-s1: refuse other tenants by journey or session ID before any handler, body read or credit reservation.
  const _refusal = await refusalFor(pathname, req.session, {
    getJourney: _gateJourneys.getJourney, getSession: _getSessionOrRestore, journeyStore: _gateJourneys,
    resolveFeature: (name) => resolveFeatureSlugForRequest(req, name, _pshPool) // oiso-s2
  });
  if (_refusal) {
    console.warn(JSON.stringify({ event: 'access_refused', method: req.method, route: pathname, sessionTenantId: req.session.tenantId || null, resourceTenantId: _refusal.resourceTenantId }));
    const _refusalJson = pathname.startsWith('/api/');
    res.writeHead(_refusal.status, { 'Content-Type': _refusalJson ? 'application/json' : 'text/html; charset=utf-8' });
    res.end(_refusalJson ? JSON.stringify({ error: _refusal.status === 403 ? 'FORBIDDEN' : 'Not found' }) : '<!doctype html><title>Not found</title><p>Not found.</p>');
    return;
  }

  // bri-s3.2 AC1: test-only onboarding-gate bypass (NODE_ENV=test only).
  // The real plan-selection step at /welcome requires a live Stripe Checkout
  // round-trip — out of scope for this journey-testing spec (owned by
  // lab-s3.2's billing story) and unsafe to exercise for real in CI. This
  // lets the @mocked signup->dashboard spec simulate "plan selected" for the
  // just-created session without touching Stripe. Mirrors the existing
  // /test/session and /test/seed-definition-session test-infrastructure
  // pattern above — gated identically, never reachable outside NODE_ENV=test.
  if (pathname === '/test/complete-onboarding' && req.method === 'POST' && _isTestEndpointAllowed(req)) {
    if (req.session) { req.session.firstLogin = false; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // s1.1: seed a real, board-visible journey with a controllable session
  // `done` state, for the board-advance E2E specs. Bypasses the slow real
  // chat-turn flow (mirrors /test/seed-definition-session's precedent above)
  // -- creates a REAL in-memory journey via journey-store.js (the same store
  // handlePostGateConfirm/handlePostBoardAdvance operate on), links a REAL
  // HTML session to it, and (via the setPgAdapter bridge wired above) the
  // journey becomes visible to the kanban board's own product-scoped queries
  // and to the board-advance endpoint's tenant-ownership check.
  // Body: { featureSlug, productId, tenantId, stage, done }. tenantId/productId
  // default to the caller's own session tenant / a fixed test product id so a
  // spec can omit them for the common case.
  if (pathname === '/test/seed-board-journey' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const _journeyStoreForSeed = require('./modules/journey-store');
    const _skillsForSeed = require('./routes/skills');

    const featureSlug = body.featureSlug || ('s1-1-e2e-feature-' + Date.now());
    const tenantId = body.tenantId || (req.session && req.session.tenantId) || 'e2e-tester';
    const productId = body.productId || 'e2e-board-product';
    const stage = body.stage || 'discovery';
    const done = body.done !== false; // default ready (done: true) unless explicitly false

    const journeyObj = _journeyStoreForSeed.createJourney(featureSlug, 'default');
    const journeyId = journeyObj.journeyId;
    _journeyStoreForSeed.setStoryList(journeyId, [featureSlug + '-story']);
    _journeyStoreForSeed.setJourneyFields(journeyId, { tenantId: tenantId, productId: productId, ownerId: 'e2e-tester' });

    const sessionId = 'seed-sid-' + journeyId;
    _skillsForSeed._setHtmlSession(sessionId, {
      skillName: stage,
      sessionPath: null,
      systemPrompt: 'test',
      turns: [],
      artefactContent: '# seeded artefact for ' + featureSlug,
      // lpw-s3: a real relative path (under a git-ignored folder), so confirming this stage can write the artefact
      // and run the commit step the way a real stage does; null made gate-confirm read the repository root as a file.
      artefactPath: 'artefacts/e2e-board-seed/' + featureSlug + '/' + stage + '.md',
      done: done,
      journeyId: journeyId
    });
    _journeyStoreForSeed.setActiveSession(journeyId, sessionId, stage);

    // lpw-s3 (issue #1141): completed: true records the stage as completed by this session and saves its artefact, as
    // the real auto-save does when a session finishes. That record is what lets the board show the card as ready (and
    // Advance work) after the in-memory session is gone, i.e. after a restart or deploy.
    if (body.completed === true) {
      const _seedArtefactPath = 'artefacts/e2e-board-seed/' + featureSlug + '/' + stage + '.md';
      const _seedAbs = _path.join(require('./adapters/repo-root').getRepoRoot(req), _seedArtefactPath);
      require('fs').mkdirSync(_path.dirname(_seedAbs), { recursive: true });
      require('fs').writeFileSync(_seedAbs, '# seeded artefact for ' + featureSlug, 'utf8');
      _journeyStoreForSeed.completeStage(journeyId, stage, _seedArtefactPath, null, sessionId);
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ journeyId: journeyId, sessionId: sessionId, productId: productId, tenantId: tenantId, stage: stage }));
    return;
  }

  // ep2-s3: seed a REAL journey (via journey-store.js) + REAL HTML session
  // with a controllable `done` state, for the Sign Off E2E spec -- mirrors
  // /test/seed-board-journey's precedent immediately above, but deliberately
  // OMITS productId. Investigation finding (decisions.md, 2026-09-18): in
  // this codebase's actual E2E config, DATABASE_URL is unset for the
  // Playwright webServer (playwright.config.js sets no DATABASE_URL, and the
  // whole `if (process.env.DATABASE_URL) { setDbPool(...) }` block in this
  // file is therefore skipped), so export-data-source.js's ownerRepoForFeature
  // always throws ("database pool not wired"). handlePostGateConfirm's own
  // acdg-s1 guard (routes/journey.js) treats that throw as a hard 502 block
  // whenever journey.productId is truthy -- it is only treated as a
  // legitimate silent skip when productId is unset. /test/seed-board-journey
  // always defaults productId to the truthy string 'e2e-board-product', so
  // ANY journey seeded through it can never successfully complete a real
  // gate-confirm in this environment -- confirmed empirically by running
  // tests/e2e/s1.1-board-advance-action.spec.js directly: its own AC1
  // ("advance moves the card to its next column") already fails for exactly
  // this reason. That is a pre-existing bug unrelated to this story (see
  // decisions.md for the full note) -- NOT fixed here, since it is a
  // separate, substantial concern outside ep2-s3's scope. Leaving productId
  // unset on the journey created here (createJourney() never sets it by
  // default) lands in acdg-s1's own designed-for "genuinely no product link"
  // skip branch instead, so this endpoint's journeys really do reach
  // completeStage() and a real 303 redirect to the next stage. ownerId is
  // set to the caller's own session login so requireJourneyAccess's owner
  // check (middleware/journey-access.js) grants access outright, independent
  // of tenant matching.
  if (pathname === '/test/seed-approval-journey' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const _journeyStoreForApproval = require('./modules/journey-store');
    const _skillsForApproval = require('./routes/skills');

    const featureSlug = body.featureSlug || ('ep2-s3-e2e-feature-' + Date.now());
    const stage = body.stage || 'discovery';
    const ownerLogin = (req.session && req.session.login) || 'e2e-tester';

    const journeyObj = _journeyStoreForApproval.createJourney(featureSlug, 'default');
    const journeyId = journeyObj.journeyId;
    _journeyStoreForApproval.setJourneyFields(journeyId, {
      tenantId: (req.session && req.session.tenantId) || 'e2e-tester',
      ownerId: ownerLogin
      // productId intentionally omitted -- see comment above.
    });

    const sessionId = 'seed-approval-sid-' + journeyId;
    const artefactRelPath = 'artefacts/' + featureSlug + '/' + stage + '.md';
    _skillsForApproval._setHtmlSession(sessionId, {
      skillName: stage,
      sessionPath: null,
      systemPrompt: 'test',
      turns: [],
      artefactContent: '# Seeded ' + stage + ' artefact for ep2-s3 E2E (' + featureSlug + ').',
      artefactPath: artefactRelPath,
      done: true,
      journeyId: journeyId
    });
    _journeyStoreForApproval.setActiveSession(journeyId, sessionId, stage);

    // dsa-s2 Task 3 (AC7) -- optional real completed-stage entries, added
    // via the real completeStage() (journey-store.js), for the dashboard's
    // "Recent sessions" list (_deriveDashboardJourneyData reads
    // journey.completedStages, not the active-session state set above).
    // Body: completedStages?: Array<{skillName: string, artefactPath?: string}>.
    // Does NOT call markJourneyComplete -- journey.complete stays false
    // (createJourney()'s own default), so a journey seeded here also
    // contributes to the dashboard's real in-progress-session count for
    // free, matching what a genuinely in-progress feature with some
    // completed stages looks like in production.
    const completedStages = Array.isArray(body.completedStages) ? body.completedStages : [];
    completedStages.forEach(function(cs) {
      const csSkillName = (cs && cs.skillName) || stage;
      const csArtefactPath = (cs && cs.artefactPath) || ('artefacts/' + featureSlug + '/' + csSkillName + '.md');
      _journeyStoreForApproval.completeStage(journeyId, csSkillName, csArtefactPath, undefined, sessionId);
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ journeyId: journeyId, sessionId: sessionId, featureSlug: featureSlug, stage: stage, completedStagesCount: completedStages.length }));
    return;
  }

  // dsa-s2 Task 3 (AC5) -- the real getPendingActions() adapter (called
  // directly by products.js's handleGetDashboard, no injectable seam in
  // products.js itself -- see decisions.md) can only ever return a non-empty
  // items[] when (a) WUCE_REPOSITORIES lists at least one "owner/repo" (
  // config/repo-list.js's getRepoList() reads process.env fresh on every
  // call; unset in this webServer's own env -- confirmed empirically, and
  // relied upon by tests/e2e/action-queue.spec.js's own "AC2: no repos
  // configured" assertion) AND (b) all 3 of action-queue.js's real
  // network-calling steps (_validateRepositoryAccess, _getArtefactDescriptors,
  // _fetchArtefact) succeed against a real GitHub repo -- neither is true in
  // this harness, so products.js's real dashboard call always degrades to
  // { items: [], bannerMessage: null } here with no seeding. This endpoint
  // reuses action-queue.js's own existing injectable seams (already used by
  // tests/check-wuce5-action-queue.js) via HTTP, since the E2E test process
  // cannot otherwise reach into the webServer subprocess's module state.
  // MUST be paired with a { clear: true } call before the owning test ends --
  // leaving the override in place is real, global (this whole process)
  // state that would otherwise break action-queue.spec.js's own "no repos
  // configured" assertion (and any other spec's default empty-pending-
  // actions expectation) for the rest of this webServer process's life.
  if (pathname === '/test/seed-pending-action' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const _actionQueueForSeed = require('./adapters/action-queue');

    if (body.clear) {
      _actionQueueForSeed.resetToDefaults();
      delete process.env.WUCE_REPOSITORIES;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ cleared: true }));
      return;
    }

    const featureName  = body.featureName  || 'dsa-s2-e2e-feature';
    const artefactType = body.artefactType || 'discovery';
    const daysPending   = body.daysPending != null ? body.daysPending : 3;

    process.env.WUCE_REPOSITORIES = 'e2e-dsa-s2-owner/e2e-dsa-s2-repo';
    _actionQueueForSeed.setValidateRepositoryAccess(async function() { return true; });
    _actionQueueForSeed.setGetArtefactDescriptors(async function() {
      return [{
        featureName:  featureName,
        artefactType: artefactType,
        artefactUrl:  '/artefact/' + featureName + '/' + artefactType,
        createdAt:    new Date(Date.now() - daysPending * 24 * 60 * 60 * 1000).toISOString()
      }];
    });
    _actionQueueForSeed.setFetchArtefact(async function() {
      // dsa-s2 E2E fixture markdown -- deliberately has NO "Approved by"
      // heading anywhere (not even inside a comment/description) so
      // hasPendingSignOff() (action-queue.js) genuinely evaluates true.
      return '# Seeded artefact for dsa-s2 E2E.\n\nStill pending sign-off.';
    });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ featureName: featureName, artefactType: artefactType, daysPending: daysPending }));
    return;
  }

  // lpw-s4: E2E fixture-seeding shortcut for the pod specs. The pod manager's roster is the real team roster
  // (GET /api/team/members, rtri-s1), which is empty in test mode, and adding a real teammate looks the identity up
  // on GitHub. This writes a person, identity and membership straight into the fake test database for the caller's
  // own tenant, once per identity. Same inline NODE_ENV=test guard as the sibling seed routes; _pshPool is the fake
  // database in test mode, so a missing _seedTeamMember (a real pool) answers 404 and writes nothing.
  // Body: { identity, role }. identity is a plain login-style string; role one of the real team roles.
  if (pathname === '/test/seed-team-member' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }
    const _seedIdentity = body.identity;
    const _seedRole = body.role || 'engineer';
    const _validRoles = require('./modules/team-management').VALID_ROLES;
    if (typeof _seedIdentity !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,38}$/.test(_seedIdentity) || _validRoles.indexOf(_seedRole) === -1) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'identity must be a plain login (letters, digits, . _ -) and role one of ' + _validRoles.join(', ') }));
      return;
    }
    if (!_pshPool || typeof _pshPool._seedTeamMember !== 'function') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not available' }));
      return;
    }
    const _seedTenant = (req.session && req.session.tenantId) || 'e2e-tester';
    const _seeded = _pshPool._seedTeamMember(_seedTenant, _seedIdentity, _seedRole);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(_seeded));
    return;
  }

  // bmau-s1: E2E fixture-seeding shortcut -- creating a product's first
  // real feature (POST /products/:id/features) requires a connected GitHub
  // repo (das-s2's gate), and connecting one for real
  // (POST /products/:id/repo/create or PUT /products/:id with owner/repo)
  // both require a real GitHub accessToken, which the synthetic withAuth
  // test session never has. Mirrors /test/seed-board-journey's own
  // inline NODE_ENV=test guard exactly above -- sets repo_owner/repo_name
  // directly via the exact same UPDATE query product-repo.js's
  // _applyRepoChange issues, so this is not a second, parallel repo-
  // connection mechanism, just a test-only way to reach the same end state
  // without a real GitHub token.
  if (pathname === '/test/seed-product-repo' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const productId = body.productId;
    const owner = body.owner || 'e2e-test-owner';
    const repo = body.repo || 'e2e-test-repo';
    if (!productId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'productId is required' }));
      return;
    }

    await _pshPool.query(
      'UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4',
      ['github', owner, repo, productId]
    );

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ productId: productId, owner: owner, repo: repo }));
    return;
  }

  // ppc-s5 (Task 8): seed a REAL, DoD-complete journey (via journey-store.js)
  // for the video lazy-load / no-layout-shift E2E spec
  // (tests/e2e/ppc-s5-video-lazy-load.spec.js), scoped to the caller's own
  // tenantId + an arbitrary productId -- mirrors /test/seed-board-journey's
  // established pattern immediately above, but for playback-evidence.js's
  // OWN resolution path (_resolveJourney -> getJourneyByTenantProductSlug +
  // isDodComplete), which is deliberately separate from getJourneyByFeatureSlug
  // (see playback-evidence.js's header comment on the cross-tenant leak risk).
  // No real product row or GitHub repo is created -- handleGetPlaybackEvidence's
  // fast path (a Postgres-journeys-row already DoD-complete) never touches
  // _pshPool/ownerRepo at all, so a synthetic productId string is sufficient.
  //
  // _getDodAcList (playback-evidence.js) resolves its AC list via
  // journey-store.js's getArtefactsForJourney(), which only returns real rows
  // when a PG adapter is wired -- unwired in this E2E webServer process
  // (NODE_ENV=test with no DATABASE_URL). setPgAdapterForTesting() is
  // journey-store.js's own D37 test-injection seam (already used by
  // tests/check-ppc-s5-video-capture.js's unit fixtures); wiring it here,
  // once, in the real server process is the same seam used for its intended
  // purpose, not a new mechanism. getArtefactsForJourney looks up
  // _ppcS5DodContentByJourney by journeyId (module-level Map declared near
  // _pshPool above) so each journey seeded through this route only ever sees
  // its OWN DoD content, independent of any other journey seeded in the same
  // process.
  //
  // Body: { featureSlug?, tenantId?, productId?, acId?, acDescription?,
  // videoRelPath? }. When videoRelPath is given, a small real (non-empty)
  // fixture file is written to disk at that repo-relative path and linked
  // into the journey's captureVideos for acId -- mirrors
  // tests/check-ppc-s5-video-capture.js's own fixtures writing fake-but-real
  // bytes directly to disk, needed here only because handleGetCaptureVideo
  // reads the file from disk if the browser ever actually requests it; see
  // this story's own decisions.md for why preload="none" means that request
  // is not expected to happen at page-load time.
  if (pathname === '/test/seed-ppc-s5-journey' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const _journeyStoreForPpcS5 = require('./modules/journey-store');
    const _repoRootForPpcS5 = require('./adapters/repo-root');
    const _fsForPpcS5 = require('fs');

    const featureSlug = body.featureSlug || ('ppc-s5-e2e-feature-' + Date.now());
    const tenantId = body.tenantId || (req.session && req.session.tenantId) || 'e2e-tester';
    const productId = body.productId || 'e2e-ppc-s5-product';
    const acId = body.acId || 'AC1';
    const acDescription = body.acDescription || 'Shows the dashboard widget';
    const videoRelPath = body.videoRelPath || null;

    const journeyObj = _journeyStoreForPpcS5.createJourney(featureSlug);
    const journeyId = journeyObj.journeyId;
    _journeyStoreForPpcS5.setJourneyFields(journeyId, { tenantId: tenantId, productId: productId });

    const artefactPath = 'artefacts/' + featureSlug + '/dod/' + featureSlug + '-dod.md';
    const dodContent = [
      '## AC Coverage',
      '',
      '| AC | Satisfied? | Evidence |',
      '|----|------------|----------|',
      '| ' + acId + ' — ' + acDescription + ' | Yes | screenshot |'
    ].join('\n');
    _ppcS5DodContentByJourney.set(journeyId, [{ skill_name: 'definition-of-done', artefact_path: artefactPath, content: dodContent }]);
    // NOTE (code-quality review, Task 8): this wires a module-level,
    // process-lifetime PG adapter stub -- there is no matching
    // setPgAdapterForTesting(null)/reset after this request, so it stays
    // wired for every later request this E2E webServer process ever
    // handles, including requests from OTHER spec files. Currently safe
    // only because: (a) this stub's own getArtefactsForJourney looks up
    // by journeyId and returns [] for any journey it didn't seed, so it
    // never returns wrong data for another spec's journeys; and (b)
    // server.js unconditionally wires a disk adapter in this
    // NODE_ENV=test/no-DATABASE_URL environment, which journey-store.js's
    // listJourneys() consults BEFORE this PG adapter, so this stub's
    // reachable surface is narrower than it looks. If that disk-adapter
    // precedence ever changes, or another spec later wires its own
    // incompatible setPgAdapterForTesting() stub, this becomes a silent
    // cross-spec contamination source -- whoever touches that precedence
    // should grep for setPgAdapterForTesting across tests/e2e/ first.
    _journeyStoreForPpcS5.setPgAdapterForTesting({
      saveJourney: _fakeDbSaveJourney,
      getArtefactsForJourney: async function(jid) { return _ppcS5DodContentByJourney.get(jid) || []; }
    });

    _journeyStoreForPpcS5.completeStage(journeyId, 'definition-of-done', artefactPath, null);

    if (videoRelPath) {
      const repoRootForSeed = _repoRootForPpcS5.getRepoRoot(req);
      const videoAbsPath = _path.join(repoRootForSeed, videoRelPath);
      _fsForPpcS5.mkdirSync(_path.dirname(videoAbsPath), { recursive: true });
      _fsForPpcS5.writeFileSync(videoAbsPath, Buffer.from('fake webm bytes for ppc-s5 E2E fixture -- never expected to be fetched while preload=none'));
      var videos = {};
      videos[acId] = videoRelPath;
      _journeyStoreForPpcS5.setJourneyFields(journeyId, { captureVideos: videos });

      // Every real video capture (handlePostCaptureTrigger/handlePostCaptureAll,
      // Tasks 1-7) always runs the screenshot capture for the same AC first and
      // persists it to journey.captureScreenshots -- a video-only AC with no
      // screenshot never occurs in production. _renderPlaybackEvidenceHtml's
      // <video poster="..."> attribute always points at the screenshots route
      // for the same acId regardless; seeding a video without a matching
      // screenshot here would make the poster image 404 and log a real but
      // UNRELATED console error (confirmed empirically while building this
      // spec), contaminating AC6's "no console error" assertion with a
      // fixture gap rather than a real AC6/AC7 regression. Also written here,
      // not left to a separate seed call, so every caller of this route gets
      // a production-realistic fixture automatically.
      const screenshotRelPath = videoRelPath.replace('/video/', '/screenshots/').replace(/\.webm$/, '.png');
      const screenshotAbsPath = _path.join(repoRootForSeed, screenshotRelPath);
      _fsForPpcS5.mkdirSync(_path.dirname(screenshotAbsPath), { recursive: true });
      _fsForPpcS5.writeFileSync(screenshotAbsPath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      var screenshots = {};
      screenshots[acId] = screenshotRelPath;
      _journeyStoreForPpcS5.setJourneyFields(journeyId, { captureScreenshots: screenshots });
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ journeyId: journeyId, featureSlug: featureSlug, tenantId: tenantId, productId: productId, acId: acId }));
    return;
  }

  // actr-s2: seed a REAL journey (via journey-store.js) for the live-browser
  // render check on the auto-resolved capture target feature
  // (tests/e2e/actr-s2-auto-resolve-live.spec.js). Mirrors
  // /test/seed-ppc-s5-journey immediately above: isDodComplete is satisfied
  // directly via completedStages (no real Postgres row needed), and
  // pipelineStateStorySlugs drives _getDodAcList's storySlugs-loop branch so
  // the returned AC row carries a storySlug (the field
  // _resolveAutoCaptureTarget's own guard requires -- see that function's
  // header comment and decisions.md's 2026-10-29 entry).
  //
  // _getDodAcList's own DoD-list read still goes through _fetchArtefact
  // (the GitHub Contents API, unchanged by actr-s2's redesign -- only the
  // test-plan.md/spec-file read moved off it) -- there is no real GitHub
  // token for the synthetic E2E session (tests/e2e/fixtures/auth.js), so
  // playback-evidence.js's own setFetcherModule test seam is wired here,
  // scoped by featureSlug via _actrS2DodContentByFeatureSlug, delegating to
  // the real fetchArtefact for any artefactType this route didn't seed so
  // other E2E specs relying on the real fetcher are unaffected (safer than
  // throwing by default, since this is the first caller of this particular
  // seam from server.js and there is no other wiring to collide with).
  //
  // The feature actually under test -- _resolveAutoCaptureTarget's own
  // test-plan.md + spec-file read -- is deliberately NOT stubbed: it reads
  // for real via getRepoRoot(req), which resolves to this server process's
  // own cwd (no WUCE_TENANT_ROOT_BASE/CLAUDE_REPO_PATH/COPILOT_REPO_PATH set
  // in playwright.config.js's webServer.env -- same resolution ep2-s3's own
  // spec already relies on and documents), so this route writes a real
  // test-plan.md fixture directly onto this checkout's own artefacts/ tree,
  // exactly as /test/seed-ppc-s5-journey writes a real video fixture file
  // above. Body: { featureSlug?, tenantId?, productId?, storySlug?, acId?,
  // acDescription?, specFile? }.
  if (pathname === '/test/seed-actr-s2-journey' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const _journeyStoreForActrS2 = require('./modules/journey-store');
    const _repoRootForActrS2 = require('./adapters/repo-root');
    const _fsForActrS2 = require('fs');
    const _peForActrS2 = require('./routes/playback-evidence');
    const _fetcherForActrS2 = require('./adapters/artefact-fetcher');

    const featureSlug = body.featureSlug || ('actr-s2-e2e-feature-' + Date.now());
    const tenantId = body.tenantId || (req.session && req.session.tenantId) || 'e2e-tester';
    const storySlug = body.storySlug || 'actr-s2-e2e-story';
    const acId = body.acId || 'AC1';
    const acDescription = body.acDescription || 'Shows the auto-detected capture target';
    const specFile = body.specFile || 'tests/e2e/actr-s2-capture-target-fixture.spec.js';
    const noE2eSection = !!body.noE2eSection;

    // _getDodAcList's storySlugs-loop branch (playback-evidence.js) only
    // runs once _resolveOwnerRepo(productId, tenantId, pool) resolves a
    // truthy {owner, repo} AND req.session.accessToken is truthy -- neither
    // is real here (no real GitHub token for the synthetic E2E session;
    // see tests/e2e/fixtures/auth.js), but _resolveOwnerRepo's own query
    // only needs a real products row with repo_owner/repo_name set to
    // resolve to a (fake, fine) owner/repo pair, and the setFetcherModule
    // stub below ignores the accessToken value entirely -- so a fake
    // non-empty token string is sufficient. fake-test-db.js's own
    // INSERT INTO products ignores any caller-supplied id and always
    // returns a freshly generated one (confirmed by reading it), so this
    // route creates its own product row rather than accepting a
    // caller-chosen productId.
    req.session.accessToken = req.session.accessToken || 'e2e-fake-token-for-actr-s2-fixture';
    const productRow = await _pshPool.query(
      `INSERT INTO products (tenant_id, name, description, mission, tech_stack, constraints, roadmap, architecture_guardrails, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING product_id`,
      [tenantId, 'actr-s2 E2E fixture product', '', '', '', '', '', '', tenantId]
    );
    const productId = productRow.rows[0].product_id;
    await _pshPool.query(
      'UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4',
      ['github', 'e2e-actr-s2-owner', 'e2e-actr-s2-repo', productId]
    );

    // Pre-existing gap found while building this route (unrelated to
    // actr-s2's own redesign): the s1.1-era setPgAdapter({saveJourney})
    // stub wired unconditionally above (NODE_ENV=test, no DATABASE_URL)
    // implements ONLY saveJourney -- _getDodAcList's own Postgres-row fast
    // path (getArtefactsForJourney, journey-store.js line ~159) calls
    // adapter.getArtefactsForJourney(journeyId) unconditionally whenever
    // _activePgAdapter() is truthy, so EVERY journey in this exact test
    // config throws TypeError unless some OTHER spec's own
    // setPgAdapterForTesting() stub (which takes precedence) happened to
    // run first in this process and mask it -- confirmed by reproducing it
    // with no other spec run first. Not fixed at its source (out of scope
    // for actr-s2, same call ep2-s3-approval.spec.js made for its own
    // unrelated pre-existing bug -- see that file's header comment); routed
    // around here the same way ppc-s5's own seed route already does, via
    // setPgAdapterForTesting's precedence. Logged in decisions.md.
    //
    // Both this route and /test/seed-ppc-s5-journey (above) wire the same
    // process-lifetime setPgAdapterForTesting global -- the same risk
    // ppc-s5's own code-quality comment already flags ("whoever touches
    // this precedence should grep for setPgAdapterForTesting across
    // tests/e2e/ first"). Delegating getArtefactsForJourney to
    // _ppcS5DodContentByJourney first means this route's own stub can
    // never clobber ppc-s5's seeded journeys even if the two specs run
    // concurrently against this shared webServer process; falling through
    // to [] for anything _ppcS5DodContentByJourney doesn't know about
    // (including this route's own journeys, which deliberately want []
    // here so _getDodAcList falls through to the storySlugs-loop branch).
    _journeyStoreForActrS2.setPgAdapterForTesting({
      saveJourney: _fakeDbSaveJourney,
      getArtefactsForJourney: async function(jid) { return _ppcS5DodContentByJourney.get(jid) || []; }
    });

    const journeyObj = _journeyStoreForActrS2.createJourney(featureSlug);
    const journeyId = journeyObj.journeyId;
    _journeyStoreForActrS2.setJourneyFields(journeyId, {
      tenantId: tenantId,
      productId: productId,
      completedStages: [{ skillName: 'definition-of-done', artefactPath: null, completedAt: new Date().toISOString() }],
      pipelineStateStorySlugs: [storySlug]
    });

    const dodArtefactType = 'dod/' + storySlug + '-dod';
    const dodContent = [
      '## AC Coverage',
      '',
      '| AC | Satisfied? | Evidence |',
      '|----|------------|----------|',
      '| ' + acId + ' — ' + acDescription + ' | Yes | x |'
    ].join('\n');
    _actrS2DodContentByFeatureSlug.set(featureSlug, { artefactType: dodArtefactType, content: dodContent });
    _peForActrS2.setFetcherModule(async function(fs2, artefactType, token, repoOverride) {
      const seeded = _actrS2DodContentByFeatureSlug.get(fs2);
      if (seeded && artefactType === seeded.artefactType) return seeded.content;
      return _fetcherForActrS2.fetchArtefact(fs2, artefactType, token, repoOverride);
    });

    const repoRootForSeed = _repoRootForActrS2.getRepoRoot(req);
    const testPlanRelPath = 'artefacts/' + featureSlug + '/test-plans/' + storySlug + '-test-plan.md';
    const testPlanAbsPath = _path.join(repoRootForSeed, testPlanRelPath);
    _fsForActrS2.mkdirSync(_path.dirname(testPlanAbsPath), { recursive: true });
    // noE2eSection (AC4 fixture): a test-plan.md with no "## E2E Tests"
    // section at all -- _findE2eSpecFileForAc's own documented null-return
    // case -- reproduces the manual-only-AC path over a real HTTP request.
    _fsForActrS2.writeFileSync(testPlanAbsPath, noE2eSection ? (
      '## Unit Tests\n\n' + acId + ' is unit-only.\n'
    ) : [
      '## E2E Tests',
      '',
      '### Auto-resolves the capture target',
      '- **Verifies:** ' + acId,
      '- **File:** `' + specFile + '`',
      ''
    ].join('\n'));

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      journeyId: journeyId, featureSlug: featureSlug, tenantId: tenantId, productId: productId,
      acId: acId, storySlug: storySlug, testPlanRelPath: testPlanRelPath
    }));
    return;
  }

  // ep1-s3: test-only read endpoint exposing pod-inheritance DB state for
  // E2E assertions. The first /test/* endpoint in this codebase that reads
  // rather than seeds -- ep1-s3's own real handler (handlePostProductFeature)
  // has no JSON response and wraps pod-inheritance in a non-fatal try/catch,
  // so no other mechanism exists to prove from outside the process whether
  // pod_assignments/feature_collaborators were actually written. An E2E spec
  // only has the HTML session id (from the POST /products/:id/features
  // redirect's Location header), not the journeyId directly, so this
  // resolves journeyId server-side via skillsRoute._getHtmlSession(sessionId)
  // -- the same field handleGetChatHtml and friends already read off the
  // session -- rather than requiring the spec to have require()-level access
  // to journey-store.js internals it cannot reach over HTTP. See
  // decisions.md (2026-09-17) for the full rationale.
  if (pathname.match(/^\/test\/pod-inheritance-state\/[^/]+$/) && req.method === 'GET' && process.env.NODE_ENV === 'test') {
    const sessionId = decodeURIComponent(pathname.split('/')[3]);
    const _skillsForPodState = require('./routes/skills');
    const podStateSession = _skillsForPodState._getHtmlSession(sessionId);
    const featureId = podStateSession && podStateSession.journeyId;

    if (!featureId) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'no journey linked to session ' + sessionId }));
      return;
    }

    const assignmentRows = (await _pshPool.query('SELECT COUNT(*) AS count FROM pod_assignments WHERE feature_id = $1', [featureId])).rows;
    const collaboratorRows = (await _pshPool.query('SELECT COUNT(*) AS count FROM feature_collaborators WHERE feature_id = $1', [featureId])).rows;
    const podAssignmentCount = assignmentRows[0] ? parseInt(assignmentRows[0].count, 10) : 0;
    const collaboratorCount = collaboratorRows[0] ? parseInt(collaboratorRows[0].count, 10) : 0;

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ featureId: featureId, podAssignmentCount: podAssignmentCount, collaboratorCount: collaboratorCount }));
    return;
  }

  // ep2-s1: test-only endpoint to seed a stale presence entry for E2E
  // coverage of the offline-transition AC. No other mechanism exists to
  // simulate a collaborator going offline without waiting 30+ real
  // seconds -- see /test/seed-product-repo above for the established
  // convention this follows.
  if (pathname === '/test/seed-presence' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch (_) { body = {}; }

    const journeyId = body.journeyId;
    const login = body.login;
    const ageMs = body.ageMs;
    if (!journeyId || !login || ageMs == null) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'journeyId, login, and ageMs are required' }));
      return;
    }
    const _presenceStoreForSeed = require('./modules/presence-store');
    _presenceStoreForSeed._seedStaleActivity(journeyId, login, ageMs);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // ep2-s1: test-only endpoint to seed a small, bounded, deterministic
  // fixture signals list via the real setSignalsSource() test seam already
  // exported by routes/signals-panel.js (the same seam
  // tests/check-ep2-s1-signals-panel.js uses in-process). Needed because
  // this repo's real getSignals() aggregates this repo's own real workspace
  // history -- confirmed 5,293 real signals as of this story -- and GET
  // /signals has no pagination (an explicit, reviewed MVP scope decision;
  // the real fix is a separate follow-up pagination story). A full
  // Tab-order E2E walk across every real CTA at that scale cannot complete
  // within any reasonable E2E timeout. Modelled directly on
  // /test/seed-presence's own convention immediately above: an inline
  // NODE_ENV=test guard, no auth/session requirement (fixture state only,
  // not tied to any journey/session). This was the only E2E spec exercising
  // GET /signals at the time, so the process-lifetime override here was
  // believed safe -- that stopped being true once ep2-s3's own
  // tests/e2e/ep2-s3-signals-pagination.spec.js was added, which also
  // exercises GET /signals and was affected by exactly this leak; see that
  // spec's own file-header comment and the new /test/reset-signals-source
  // endpoint, which fixes it.
  if (pathname === '/test/seed-signals' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let rawSignals = '';
    for await (const chunk of req) { rawSignals += chunk; }
    let signalsBody = {};
    try { signalsBody = rawSignals ? JSON.parse(rawSignals) : {}; } catch (_) { signalsBody = {}; }

    // spdr-s2: optional `signals` array for full custom fixture control
    // (type/timestamp mix), e.g. for Metric 1's own filter->sort->dismiss
    // timing spec. Falls back to the original uniform-count generator when
    // absent, so ep2-s1's and ep2-s3's own existing { count }-only callers
    // are completely unaffected.
    let fixtureSignals;
    if (Array.isArray(signalsBody.signals)) {
      fixtureSignals = signalsBody.signals;
    } else {
      const count = Number.isInteger(signalsBody.count) && signalsBody.count > 0 ? signalsBody.count : 24;
      fixtureSignals = [];
      for (let i = 0; i < count; i++) {
        fixtureSignals.push({
          id: 'e2e-fixture-signal-' + i,
          source: 'e2e-fixture',
          type: 'note',
          text: 'E2E fixture signal #' + i,
          timestamp: null,
          cta: { label: 'Review fixture #' + i, skill: '/improve' },
        });
      }
    }
    const _signalsPanelForSeed = require('./routes/signals-panel');
    _signalsPanelForSeed.setSignalsSource(function() { return fixtureSignals; });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, count: fixtureSignals.length }));
    return;
  }

  // ep2-s3: test-only endpoint to reset the signals source override set by
  // /test/seed-signals above back to the real getSignals() implementation.
  // Needed because Playwright's webServer process is shared across every
  // spec file in a single invocation -- ep2-s1's own existing
  // tests/e2e/ep2-s1-signals-panel.spec.js seeds a small 24-signal fixture
  // and never resets it, so without this endpoint that override could leak
  // into ep2-s3's own new AC7 spec and make it silently validate against
  // the wrong (small, fixture) data instead of real data. Same simple
  // inline NODE_ENV=test guard as /test/seed-signals immediately above --
  // not the stricter _isTestEndpointAllowed() used elsewhere.
  if (pathname === '/test/reset-signals-source' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    const _signalsPanelForReset = require('./routes/signals-panel');
    _signalsPanelForReset._resetSignalsSourceForTesting();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // dsh-s3: seed a journey with a completed stage whose conversation turns
  // exist ONLY in the durable session_turns store (via writeSessionTurns),
  // with NO in-memory HTML session ever created -- genuinely simulating
  // "server restarted, memory is gone" without an actual restart. Lets the
  // breadcrumb split-view E2E spec (Task 4) navigate straight to
  // GET /journey/:journeyId/stage/:stageName and exercise the durable-read
  // path (getTurnsForStage) exclusively. Mirrors /test/seed-board-journey's
  // inline NODE_ENV=test guard exactly above -- NOT _isTestEndpointAllowed(),
  // a different, wider convention used by a different subset of routes.
  // Body: { featureSlug, tenantId, ownerId, stageName, artefactContent, turns }
  if (pathname === '/test/seed-durable-stage' && req.method === 'POST' && process.env.NODE_ENV === 'test') {
    let rawDurable = '';
    for await (const chunk of req) { rawDurable += chunk; }
    let durableBody = {};
    try { durableBody = rawDurable ? JSON.parse(rawDurable) : {}; } catch (_) { durableBody = {}; }

    const _journeyStoreForDurable = require('./modules/journey-store');
    const _sessionTurnsForDurable = require('./adapters/session-turns-pg');
    const _fsForDurable = require('fs');
    const { getRepoRoot: _getRepoRootForDurable } = require('./adapters/repo-root');

    const durableFeatureSlug = durableBody.featureSlug || ('dsh-s3-e2e-feature-' + Date.now());
    const durableTenantId = durableBody.tenantId || (req.session && req.session.tenantId) || 'e2e-test-tenant';
    const durableOwnerId = durableBody.ownerId || 'e2e-tester';
    const durableStageName = durableBody.stageName || 'discovery';
    const durableArtefactContent = durableBody.artefactContent ||
      ('# Seeded artefact for ' + durableFeatureSlug + '\n\nSeeded by /test/seed-durable-stage.\n');
    const durableTurns = Array.isArray(durableBody.turns) ? durableBody.turns : [
      { role: 'user', content: 'Seeded question for ' + durableStageName },
      { role: 'assistant', content: 'Seeded answer for ' + durableStageName }
    ];
    // dsh-s6: when true, seed the turns via the archive tier
    // (session_turns_archive) instead of the hot tier (session_turns), so an
    // E2E spec can prove dsh-s2's read function actually falls back to and
    // rehydrates from archive storage -- not just that a hot-table row was
    // findable. The seeded row must NOT also exist in the hot table in this
    // case, which is why this is an either/or branch below, not "also write
    // to the hot table".
    const durableArchived = durableBody.archived === true;

    const durableJourney = _journeyStoreForDurable.createJourney(durableFeatureSlug, 'default');
    const durableJourneyId = durableJourney.journeyId;
    _journeyStoreForDurable.setJourneyFields(durableJourneyId, { tenantId: durableTenantId, ownerId: durableOwnerId });

    const durableArtefactRelPath = 'artefacts/' + durableFeatureSlug + '/' + durableStageName + '-seeded.md';
    const durableRepoRoot = _getRepoRootForDurable(req);
    const durableArtefactAbsPath = _path.resolve(_path.join(durableRepoRoot, durableArtefactRelPath));
    _fsForDurable.mkdirSync(_path.dirname(durableArtefactAbsPath), { recursive: true });
    _fsForDurable.writeFileSync(durableArtefactAbsPath, durableArtefactContent);

    _journeyStoreForDurable.completeStage(durableJourneyId, durableStageName, durableArtefactRelPath, null, null);

    // Deliberately no _setHtmlSession/setActiveSession call here -- the whole
    // point of this endpoint is that the seeded stage's turns exist ONLY via
    // the durable-read path (session-turns-pg.js's getTurnsForStage), with
    // zero in-memory backing.
    if (durableArchived) {
      // dsh-s6 AC4: write ONLY to session_turns_archive -- never also to
      // session_turns -- so the rendered page can only succeed if
      // getTurnsForStage's archive-tier fallback (dsh-s6) is what actually
      // served the read, proving the fallback rather than assuming it.
      await _sessionTurnsForDurable.writeSessionTurnsArchive({
        journeyId: durableJourneyId,
        tenantId: durableTenantId,
        skillName: durableStageName,
        turns: durableTurns
      });
    } else {
      await _sessionTurnsForDurable.writeSessionTurns({
        journeyId: durableJourneyId,
        tenantId: durableTenantId,
        skillName: durableStageName,
        turns: durableTurns
      });
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ journeyId: durableJourneyId, stageName: durableStageName, artefactPath: durableArtefactRelPath }));
    return;
  }

  // bri-s3.2 AC5: exposes the real-LLM-call counter (wired above) so an
  // @mocked E2E spec can assert zero real calls were made to the Anthropic or
  // Copilot Chat Completions APIs across its whole run.
  if (pathname === '/test/real-llm-call-count' && req.method === 'GET' && _isTestEndpointAllowed(req)) {
    const count = typeof global.__BRI_S3_2_REAL_LLM_CALL_COUNT__ === 'function'
      ? global.__BRI_S3_2_REAL_LLM_CALL_COUNT__()
      : 0;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ count: count }));
    return;
  }

  // bri-s3.3: Seed person_identities and team_memberships for multi-user testing
  // Allows E2E tests to set up alice/bob with different roles before they log in
  if (pathname === '/test/seed-multi-user-roles' && req.method === 'POST' && _isTestEndpointAllowed(req)) {
    try {
      var body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async function() {
        try {
          var seedData = JSON.parse(body || '{}');
          var sharedOrg = seedData.sharedOrg || 'e2e-shared-org';

          // nis-s1: sharedOrg becomes a real team_memberships.tenant_id value below
          // (a write, gated only by the same staging-only secret as every other
          // /test/* route here). Without this guard, a caller holding that secret
          // could target ANY tenant_id string, including a real customer's real
          // GitHub org name, and write a team_memberships row for it. Requiring
          // the e2e- prefix means this endpoint can only ever write to an
          // unmistakably-synthetic tenant, matching the same guard nis-s1 adds to
          // handleAuthCallback's named-identity stub (routes/auth.js).
          if (!/^e2e-/i.test(sharedOrg)) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'sharedOrg must start with "e2e-"' }));
            return;
          }

          // Use _pshPool if available (both real and fake-test-db implement the same query interface)
          // _pshPool is set by both the real Pool and by fake-test-db wiring
          if (_pshPool) {
            // e2e-alice: admin role in shared org
            await _pshPool.query('INSERT INTO person_identities (identity_key, person_id, provider) VALUES ($1, $2, $3)', ['e2e-alice', 101, 'github']).catch(function() {});
            await _pshPool.query('INSERT INTO team_memberships (person_id, tenant_id, role) VALUES ($1, $2, $3)', [101, sharedOrg, 'admin']).catch(function() {});

            // e2e-bob: engineer role in shared org
            await _pshPool.query('INSERT INTO person_identities (identity_key, person_id, provider) VALUES ($1, $2, $3)', ['e2e-bob', 102, 'github']).catch(function() {});
            await _pshPool.query('INSERT INTO team_memberships (person_id, tenant_id, role) VALUES ($1, $2, $3)', [102, sharedOrg, 'engineer']).catch(function() {});

            // e2e-viewer: viewer role in shared org
            await _pshPool.query('INSERT INTO person_identities (identity_key, person_id, provider) VALUES ($1, $2, $3)', ['e2e-viewer', 103, 'github']).catch(function() {});
            await _pshPool.query('INSERT INTO team_memberships (person_id, tenant_id, role) VALUES ($1, $2, $3)', [103, sharedOrg, 'viewer']).catch(function() {});
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ seeded: true, sharedOrg: sharedOrg }));
        } catch (e) {
          console.error('[bri-s3.3] seed-multi-user-roles error:', e);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    } catch (e) {
      console.error('[bri-s3.3] seed-multi-user-roles setup error:', e);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  // dsh-s4: evict a session from the in-memory _sessionStore only -- simulates
  // "this session is gone from memory" (the real post-restart condition)
  // without a disruptive full restart. NEVER touches Redis or Postgres.
  // Gated by _isTestEndpointAllowed(req) (not the plain NODE_ENV=test inline
  // check some other seed endpoints use) because dsh-s4's own Playwright E2E
  // spec runs against real deployed staging, not the local ephemeral server.
  if (pathname === '/test/evict-skill-session' && req.method === 'POST' && _isTestEndpointAllowed(req)) {
    try {
      var evictBody = '';
      req.on('data', chunk => { evictBody += chunk; });
      req.on('end', function() {
        try {
          var evictData = JSON.parse(evictBody || '{}');
          var { _evictHtmlSession } = require('./routes/skills');
          var evicted = _evictHtmlSession(evictData.sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ evicted: evicted }));
        } catch (e) {
          console.error('[dsh-s4] evict-skill-session error:', e);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    } catch (e) {
      console.error('[dsh-s4] evict-skill-session setup error:', e);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (pathname === '/auth/github' && req.method === 'GET') {
    await handleAuthGithub(req, res);

  } else if (pathname === '/auth/github/callback' && req.method === 'GET') {
    await handleAuthCallback(req, res);

  } else if (pathname === '/auth/google' && req.method === 'GET') {
    // lab-s2.1 — Google OAuth initiation
    await handleAuthGoogle(req, res);

  } else if (pathname === '/auth/google/callback' && req.method === 'GET') {
    // lab-s2.1 — Google OAuth callback
    await handleAuthGoogleCallback(req, res);

  } else if (pathname === '/auth/logout' && req.method === 'GET') {
    await handleLogout(req, res);

  } else if (pathname === '/auth/e2e-stub/github' && req.method === 'POST') {
    // a1-staging-safe-auth-stub: staging-only, gated by E2E_STAGING_AUTH_STUB_SECRET
    // (never set on production). See routes/auth-stub.js for the full gate.
    await handleAuthStubGithub(req, res);

  } else if (pathname === '/auth/e2e-stub/audit' && req.method === 'GET') {
    // a1-staging-safe-auth-stub: NFR-Audit read endpoint, same gate as above.
    await handleAuthStubAudit(req, res);

  } else if (pathname === '/internal/journey-sync/resolve' && req.method === 'POST') {
    // css-s1: machine-to-machine only, gated by INTERNAL_SYNC_SECRET (never a
    // per-user token) -- see routes/internal-sync.js for the full gate.
    await handleJourneySyncResolve(req, res);

  } else if (pathname === '/internal/journey-sync/update' && req.method === 'POST') {
    // css-s1: same gate as /internal/journey-sync/resolve above.
    await handleJourneySyncUpdate(req, res);

  } else if (pathname === '/internal/capture/exchange' && req.method === 'POST') {
    // ppc-s9 Task 2: machine-to-machine only, gated by CAPTURE_EXCHANGE_SECRET
    // (reachable in production, unlike auth-stub.js's own staging-only
    // convention -- see routes/capture-worker-auth.js for the full gate).
    await handleCaptureExchange(req, res);

  } else if (pathname === '/sign-off' && req.method === 'POST') {
    authGuard(req, res, () => handleSignOff(req, res));

  } else if (pathname === '/api/actions' && req.method === 'GET') {
    await handleGetActions(req, res);

  } else if (pathname === '/gates' && req.method === 'GET') {
    // gac-s2 -- the outer and inner loop diagram, drawn from governance/check-list.json
    authGuard(req, res, async () => { await handleGetGates(req, res, _pshPool); });

  } else if (pathname === '/gates/results' && req.method === 'GET') {
    // gac-s20 -- recorded check results listed by feature (read only; the organisation is the session's own)
    authGuard(req, res, async () => { await handleGetGateResults(req, res, _pshPool); });

  } else if (pathname === '/gates/repo-work' && req.method === 'GET') {
    // gac-s17b -- the work in a connected repository's pipeline state file (the tenant check and the read are in the handler)
    authGuard(req, res, async () => { await handleGetRepoWork(req, res, _pshPool); });

  } else if (pathname === '/gates/repo-work/status' && req.method === 'GET') {
    // gac-s17b -- the status page of one story of that file
    authGuard(req, res, async () => { await handleGetRepoWorkStatus(req, res, _pshPool); });

  } else if (pathname.startsWith('/gates/work/') && req.method === 'GET') {
    // gac-s5a -- the status page of one piece of work (the tenant check is in the handler)
    authGuard(req, res, async () => { req.params = { journeyId: pathname.slice('/gates/work/'.length) }; await handleGetWorkStatus(req, res, _pshPool); });

  } else if (pathname === '/gates/rule-file' && req.method === 'GET') {
    // gac-s3 -- the text of a rule file the check list cites (any other path is refused)
    authGuard(req, res, async () => { await handleGetRuleFile(req, res, _pshPool); });

  } else if (pathname === '/gates/rules/refresh' && req.method === 'POST') {
    // gac-s10b1b -- re-read a product's rule file now (CSRF guarded in the handler; a viewer is refused as gate-confirm refuses one)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostRulesRefresh(req, res, _pshPool);
    });

  } else if (pathname === '/gates/rules/check' && req.method === 'GET') {
    // gac-s11a -- the form to check a proposed rule file (read only; a viewer may use it, so authGuard only)
    authGuard(req, res, async () => { await handleGetRulesCheck(req, res, _pshPool); });

  } else if (pathname === '/gates/rules/check' && req.method === 'POST') {
    // gac-s11a -- the result of the check (bounded body and CSRF guarded in the handler; nothing is stored or sent to the repository)
    authGuard(req, res, async () => { await handlePostRulesCheck(req, res, _pshPool); });

  } else if (pathname === '/dashboard') {
    if (_pshPool) {
      authGuard(req, res, async () => { await _handleGetDashboard(req, res, null, _pshPool); });
    } else {
      await handleDashboard(req, res);
    }

  } else if (pathname.match(/^\/artefact\/[^/]+\/[^/]+$/) && req.method === 'GET') {
    const parts = pathname.split('/').filter(Boolean);
    const slug  = parts[1];
    // adlr-s1: link generation now percent-encodes the artefact's full
    // relative path (which may contain '/', encoded as %2F) into this single
    // URL segment -- decode it back before it reaches fetchArtefact. A plain
    // bare type name (no '%' sequences) decodes to itself unchanged, so this
    // is fully backward-compatible with every existing link shape.
    let artefactType;
    try {
      artefactType = decodeURIComponent(parts[2]);
    } catch (_) {
      artefactType = parts[2];
    }
    await handleArtefactRoute(req, res, slug, artefactType, _pshPool);

  } else if (pathname === '/api/artefact-comments' && req.method === 'POST') {
    // dsa-s1 -- create a comment on an artefact. CSRF-guarded, matching
    // every other mutating route in this codebase (e.g. the existing
    // /api/agency/comments POST route).
    authGuard(req, res, async () => {
      var csrfOk = await _gcwCsrf.csrfGuard(req, res);
      if (!csrfOk) return;
      var body = req.body || {};
      var resourceType = body.resourceType || 'artefact';
      var resourceId = body.resourceId;
      var commentBody = body.body;
      var userId = (req.session && req.session.login) || '';
      if (!resourceId || !commentBody) {
        _dsaS1SendJson(res, 400, { error: 'resourceId and body are required' });
        return;
      }
      // oiso-s2: a comment belongs to its writer's tenant, so a session without one cannot write.
      var tenantId = req.session && req.session.tenantId;
      if (!tenantId) {
        _dsaS1SendJson(res, 403, { error: 'FORBIDDEN' });
        return;
      }
      var comment = await createArtefactComment(_pshPool, resourceType, resourceId, userId, commentBody, tenantId);
      _dsaS1SendJson(res, 200, {
        success: true,
        comment: {
          commentId: comment.comment_id,
          resourceType: comment.resource_type,
          resourceId: comment.resource_id,
          userId: comment.user_id,
          body: comment.body,
          createdAt: comment.created_at
        }
      });
    });

  } else if (pathname === '/api/artefact-comments' && req.method === 'GET') {
    // dsa-s1 -- list comments on an artefact.
    authGuard(req, res, async () => {
      var resourceType = (req.query && req.query.resourceType) || 'artefact';
      var resourceId = req.query && req.query.resourceId;
      if (!resourceId) {
        _dsaS1SendJson(res, 400, { error: 'resourceId is required' });
        return;
      }
      var comments = await listArtefactComments(_pshPool, resourceType, resourceId, req.session && req.session.tenantId);
      _dsaS1SendJson(res, 200, {
        comments: comments.map(function(c) {
          return {
            commentId: c.comment_id,
            resourceType: c.resource_type,
            resourceId: c.resource_id,
            userId: c.user_id,
            body: c.body,
            createdAt: c.created_at
          };
        })
      });
    });

  } else if (pathname.match(/^\/api\/export\/[^/]+$/) && req.method === 'GET') {
    // rb-s4: machine-to-machine export for the bootstrap CLI's --from-saas
    // flow -- gated by a per-request Bearer credential, never req.session.
    const parts = pathname.split('/').filter(Boolean);
    const slug  = parts[2];
    await handleExportRoute(req, res, slug);

  } else if (pathname === '/health') {
    healthCheckHandler(req, res);

  } else if (pathname === '/version') {
    versionHandler(req, res);

  } else if (pathname === '/vendor/mermaid.min.js' && req.method === 'GET') {
    // csd-s1: unauthenticated static asset (mermaid client bundle) — same
    // trust level as any other client-side JS shipped with the page, no
    // session/tenant data involved.
    handleMermaidAsset(req, res);

  } else if (pathname === '/vendor/drawflow.min.js' && req.method === 'GET') {
    // ic-s1: unauthenticated static asset (drawflow client bundle), same
    // trust level as /vendor/mermaid.min.js (csd-s1) -- no session/tenant
    // data involved.
    handleDrawflowJsAsset(req, res);

  } else if (pathname === '/vendor/drawflow.min.css' && req.method === 'GET') {
    // ic-s1: unauthenticated static asset (drawflow's companion stylesheet),
    // same trust level as its sibling /vendor/drawflow.min.js route above --
    // no session/tenant data involved.
    handleDrawflowCssAsset(req, res);

  } else if (pathname === '/api/as-built-diagrams/data-model' && req.method === 'GET') {
    // csd-s5: as-built Data Model diagram, statically parsed from this
    // repo's real scripts/migrate-schema-*.js files (ADR-027 — ordinary
    // application code, not a skill; ADR-026 — reuses the existing canvas
    // content-block shape, no parallel rendering path).
    authGuard(req, res, () => handleGetAsBuiltDataModel(req, res));

  } else if (pathname === '/api/as-built-diagrams/system-architecture' && req.method === 'GET') {
    // csd-s7: as-built System Architecture diagram, statically detected via
    // a fixed require()-allowlist scan of this repo's real src/ tree
    // (decisions.md 2026-07-26 ARCH entry; ADR-027 — ordinary application
    // code, not a skill; ADR-026 — reuses the existing canvas content-block
    // shape, no parallel rendering path).
    authGuard(req, res, () => handleGetAsBuiltSystemArchitecture(req, res));

  } else if (pathname === '/api/ideas' && req.method === 'GET') {
    authGuard(req, res, () => handleGetIdeas(req, res));

  } else if (pathname === '/api/ideas' && req.method === 'POST') {
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostIdea(req, res);
    });

  } else if (pathname.match(/^\/api\/ideas\/[^/]+$/) && req.method === 'DELETE') {
    const ideaId = decodeURIComponent(pathname.slice('/api/ideas/'.length));
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      return handleDeleteIdea(req, res, ideaId);
    });

  } else if (pathname.startsWith('/features/') && req.method === 'GET') {
    const featureSlug = pathname.slice('/features/'.length);
    authGuard(req, res, async () => {
      await handleGetFeatureArtefacts(req, res, featureSlug, _pshPool);
    });

  } else if (pathname === '/playback' && req.method === 'GET') {
    // fpd-s3
    authGuard(req, res, async () => {
      await handleGetPlaybackList(req, res, _pshPool);
    });

  } else if (pathname.startsWith('/playback/') && req.method === 'GET') {
    // fpd-s3
    const playbackFeatureSlug = pathname.slice('/playback/'.length);
    authGuard(req, res, async () => {
      await handleGetPlaybackReview(req, res, playbackFeatureSlug, _pshPool);
    });

  } else if (pathname.startsWith('/playback-media/') && req.method === 'GET') {
    // fpd-s4 -- requestedPath is decoded once here; handleGetPlaybackMedia
    // owns the path-traversal guard (CLAUDE.md mandatory rule, ougl)
    const requestedMediaPath = decodeURIComponent(pathname.slice('/playback-media/'.length));
    authGuard(req, res, async () => {
      await handleGetPlaybackMedia(req, res, requestedMediaPath);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+$/) && req.method === 'GET') {
    // ppc-s1 (AC1) -- tenant-scoped surface, deliberately NOT /playback or
    // /features/:slug (see playback-evidence.js header comment: journey-store's
    // getJourneyByFeatureSlug has no tenant filtering).
    var _peEvidenceParts = pathname.split('/');
    req.params = { productId: _peEvidenceParts[2], featureSlug: decodeURIComponent(_peEvidenceParts[4]) };
    authGuard(req, res, async () => { await handleGetPlaybackEvidence(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/targets\/[^/]+$/) && req.method === 'POST') {
    // ppc-s1 (AC2) -- handlePostCaptureTarget does its own CSRF check
    // internally (routes/playback-evidence.js), matching journey.js's
    // handlePostGateConfirm/journeys.js's handlePostJourneyStage precedent:
    // when a handler already calls _csrf.csrfGuard itself, server.js does
    // not redundantly re-check via _gcwCsrf.
    var _peCaptureTargetParts = pathname.split('/');
    req.params = { productId: _peCaptureTargetParts[2], featureSlug: decodeURIComponent(_peCaptureTargetParts[4]), acId: decodeURIComponent(_peCaptureTargetParts[6]) };
    authGuard(req, res, async () => { await handlePostCaptureTarget(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/capture\/[^/]+$/) && req.method === 'POST') {
    // ppc-s1 (AC3) -- handlePostCaptureTrigger does its own CSRF check
    // internally; see note on the targets route above.
    var _peCaptureTriggerParts = pathname.split('/');
    req.params = { productId: _peCaptureTriggerParts[2], featureSlug: decodeURIComponent(_peCaptureTriggerParts[4]), acId: decodeURIComponent(_peCaptureTriggerParts[6]) };
    authGuard(req, res, async () => { await handlePostCaptureTrigger(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/capture-all$/) && req.method === 'POST') {
    // ppc-s2 (AC1, AC2) -- handlePostCaptureAll does its own CSRF check
    // internally; see note on the targets/capture routes above.
    var _peCaptureAllParts = pathname.split('/');
    req.params = { productId: _peCaptureAllParts[2], featureSlug: decodeURIComponent(_peCaptureAllParts[4]) };
    authGuard(req, res, async () => { await handlePostCaptureAll(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/sign-off$/) && req.method === 'POST') {
    // ppc-s7 (AC2) -- handlePostSignOff does its own CSRF check internally;
    // see note on the targets/capture routes above.
    var _peSignOffParts = pathname.split('/');
    req.params = { productId: _peSignOffParts[2], featureSlug: decodeURIComponent(_peSignOffParts[4]) };
    authGuard(req, res, async () => { await handlePostSignOff(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/screenshots\/[^/]+$/) && req.method === 'GET') {
    // ppc-s1 (AC5) -- tenant-scoped screenshot serving, deliberately NOT a
    // reuse of the existing /playback-media/ route above (confirmed to have
    // no tenant check at all, same class of gap as getJourneyByFeatureSlug).
    var _peScreenshotParts = pathname.split('/');
    req.params = { productId: _peScreenshotParts[2], featureSlug: decodeURIComponent(_peScreenshotParts[4]), acId: decodeURIComponent(_peScreenshotParts[6]) };
    authGuard(req, res, async () => { await handleGetCaptureScreenshot(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/playback-evidence\/[^/]+\/video\/[^/]+$/) && req.method === 'GET') {
    // ppc-s5 (AC2) -- tenant-scoped video serving, mirroring the
    // screenshots route immediately above.
    var _peVideoParts = pathname.split('/');
    req.params = { productId: _peVideoParts[2], featureSlug: decodeURIComponent(_peVideoParts[4]), acId: decodeURIComponent(_peVideoParts[6]) };
    authGuard(req, res, async () => { await handleGetCaptureVideo(req, res, null, _pshPool); });

  } else if (pathname.startsWith('/api/artefacts/') && pathname.endsWith('/annotations') && req.method === 'POST') {
    // vrne-s4 — viewer-role write-block gate (AC3)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostAnnotation(req, res);
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/execute$/) && req.method === 'POST') {
    const skillNameParam = pathname.split('/')[3];
    req.params = { name: skillNameParam };
    // vrne-s2 — viewer-role write-block gate (AC3)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handleExecuteSkill(req, res);

  } else if (pathname === '/skills' && req.method === 'GET') {
    authGuard(req, res, async () => {
      await handleGetSkillsHtml(req, res);
    });

  } else if (pathname === '/signals' && req.method === 'GET') {
    // shot-s1: signals include recorded decisions, so they are for the platform operator only.
    authGuard(req, res, async () => {
      await requireOperator(req, res, async () => { await handleGetSignalsPanelHtml(req, res); });
    });

  } else if (pathname === '/signals/dismiss' && req.method === 'POST') {
    // shot-s1: signals include recorded decisions, so they are for the platform operator only.
    authGuard(req, res, async () => {
      await requireOperator(req, res, async () => { await handlePostDismissSignal(req, res); });
    });

  } else if (pathname === '/signals/undismiss' && req.method === 'POST') {
    // shot-s1: signals include recorded decisions, so they are for the platform operator only.
    authGuard(req, res, async () => {
      await requireOperator(req, res, async () => { await handlePostUndismissSignal(req, res); });
    });

  } else if (pathname.match(/^\/skills\/[^/]+\/sessions\/[^/]+\/commit-preview$/) && req.method === 'GET') {
    const parts = pathname.split('/');
    req.params = { name: parts[2], id: parts[4] };
    authGuard(req, res, async () => { await handleGetCommitPreviewHtml(req, res); });

  } else if (pathname.match(/^\/skills\/[^/]+\/sessions\/[^/]+\/complete$/) && req.method === 'GET') {
    // dsq.3 — post-session /clarify gate page
    const parts = pathname.split('/');
    const skillName = decodeURIComponent(parts[2]);
    const sessionId = decodeURIComponent(parts[4]);
    authGuard(req, res, async () => {
      // npwe-s1: htmlGetCompletePage itself stays synchronous (see its own
      // doc comment) -- nav context is resolved here, where async is already
      // available, and passed in as a plain object.
      const _nav = await _getSkillsNavContext(req, sessionId);
      const html = htmlGetCompletePage(skillName, sessionId, _nav);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });

  } else if (pathname.match(/^\/skills\/[^/]+\/sessions\/[^/]+\/result$/) && req.method === 'GET') {
    const parts = pathname.split('/');
    req.params = { name: parts[2], id: parts[4] };
    authGuard(req, res, async () => { await handleGetResultHtml(req, res); });

  } else if (pathname.match(/^\/skills\/[^/]+\/sessions\/[^/]+\/chat$/) && req.method === 'GET') {
    // mfc.1 — model-first chat page (replaces /next form flow)
    const parts = pathname.split('/');
    req.params = { name: parts[2], id: parts[4] };
    authGuard(req, res, async () => {
      await handleGetChatHtml(req, res);
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/turn$/) && req.method === 'POST') {
    // mfc.1 — model turn endpoint
    // lab-s3.3: creditsGuard mounted between authGuard and handler — balance check fires before Anthropic call
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    authGuard(req, res, async () => {
      // vrne-s2 — viewer-role write-block gate (AC2)
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      let _cgOk = false;
      await creditsGuard(req, res, () => { _cgOk = true; });
      if (!_cgOk) return;
      // crd-s1: refunds the reserved credit on every way out that did not keep a model response
      try { await handlePostTurnHtml(req, res); } finally { await settleCredits(req); }
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/turn-stream$/) && req.method === 'POST') {
    // mfc.3 — streaming model turn endpoint (SSE)
    // sec-perf AC1: rate-limited to 30 turns/min per tenant to prevent Anthropic API abuse
    // lab-s3.3: creditsGuard mounted between authGuard and handler — balance check fires before Anthropic call
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    authGuard(req, res, async () => {
      // vrne-s2 — viewer-role write-block gate (AC2)
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      let _cgOk = false;
      await creditsGuard(req, res, () => { _cgOk = true; });
      if (!_cgOk) return;
      let _rlOk = false;
      // crd-s1: as above; a rate-limited request is refunded too
      try {
        _turnStreamRateLimiter(req, res, () => { _rlOk = true; });
        if (!_rlOk) return;
        await handlePostTurnStreamHtml(req, res);
      } finally { await settleCredits(req); }
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/canvas-edit$/) && req.method === 'POST') {
    // dic.5 — canvas-edit dispatch endpoint
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    authGuard(req, res, async () => {
      // vrne-s2 — viewer-role write-block gate (AC5)
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostCanvasEditHtml(req, res);
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/assumption\/[^/]+\/confirm$/) && req.method === 'POST') {
    // iwu.4 — confirm/flag assumption card endpoint
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5], cardId: parts[7] };
    authGuard(req, res, async () => {
      // vrne-s2 — viewer-role write-block gate (AC5)
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostAssumptionConfirm(req, res);
    });

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/materiality-action$/) && req.method === 'POST') {
    // res-s4 — record the operator's flag/leave-as-is choice on a materiality suggestion
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostMaterialityAction(req, res);
    });

  } else if (pathname.match(/^\/skills\/[^/]+\/sessions\/[^/]+\/next$/) && req.method === 'GET') {
    // backward-compat: redirect /next to /chat
    const parts = pathname.split('/');
    const skillNameBc = decodeURIComponent(parts[2]);
    const sessionIdBc = decodeURIComponent(parts[4]);
    res.writeHead(303, { Location: '/skills/' + encodeURIComponent(skillNameBc) + '/sessions/' + encodeURIComponent(sessionIdBc) + '/chat' });
    res.end();

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/answer$/) && req.method === 'POST') {
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    // sub-s1: retired. handlePostAnswerHtml called an adapter (submitAnswer) that was never wired, so this route always
    // answered 500; wiring it would bypass the credits, owner, lock and body checks /turn has. A signed-in caller gets a 410 page.
    authGuard(req, res, async () => { await handleAnswerRetiredHtml(req, res); });

  } else if (pathname === '/api/skills' && req.method === 'GET') {
    await handleGetSkills(req, res);

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions$/) && req.method === 'POST') {
    const skillNameParam = pathname.split('/')[3];
    req.params = { name: skillNameParam };
    const ct = (req.headers['content-type'] || '');
    if (ct.includes('application/x-www-form-urlencoded')) {
      authGuard(req, res, async () => {
        // vrne-s2 — viewer-role write-block gate (AC1)
        let _rnvOk = false;
        await requireNonViewer(req, res, () => { _rnvOk = true; });
        if (!_rnvOk) return;
        await handlePostSkillSessionHtml(req, res);
      });
    } else {
      await handlePostSession(req, res);
    }

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/answers$/) && req.method === 'POST') {
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    await handlePostAnswer(req, res);

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/state$/) && req.method === 'GET') {
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    await handleGetSessionState(req, res);

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/commit$/) && req.method === 'POST') {
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    const ct = (req.headers['content-type'] || '');
    if (ct.includes('application/x-www-form-urlencoded')) {
      authGuard(req, res, async () => {
        // vrne-s2 — viewer-role write-block gate (AC3)
        let _rnvOk = false;
        await requireNonViewer(req, res, () => { _rnvOk = true; });
        if (!_rnvOk) return;
        await handlePostCommitHtml(req, res);
      });
    } else {
      await handleCommitArtefact(req, res);
    }

  } else if (pathname.match(/^\/api\/skills\/[^/]+\/sessions\/[^/]+\/resume$/) && req.method === 'GET') {
    const parts = pathname.split('/');
    req.params = { name: parts[3], id: parts[5] };
    await handleResumeSession(req, res);

  } else if (pathname === '/journey/wizard' && req.method === 'POST') {
    // wucp.4 — wizard feature selection POST
    await handlePostWizardSelection(req, res);

  } else if (pathname === '/journey/wizard' && req.method === 'GET') {
    // bri-s1.5 — live GET route for the session-start wizard, wired to the
    // bootstrapped entry point (bri-s1.3's handleGetWizardBootstrapped) so the
    // wizard-ui flag is resolved server-side before the gated wizard-canvas
    // element is rendered. This route previously had no live GET registration
    // at all (see decisions.md, "handleGetWizard/handleGetWizardBootstrapped
    // are not currently reachable via any live HTTP route") — wiring it here is
    // this story's AC1 completion: the wizard-ui flag now gates a real,
    // reachable page, not just a directly-testable handler function.
    authGuard(req, res, async function() { await handleGetWizardBootstrapped(req, res, undefined, _pshPool); });

  } else if (pathname === '/journeys' && req.method === 'GET') {
    // bee.2 — first-run empty-state experience
    authGuard(req, res, async function() { await handleJourneys(req, res); });

  } else if (pathname === '/journey' && req.method === 'GET') {
    // jdsk.1 — journey home screen (replaces old wizard-first routing)
    {
      await handleGetJourney(req, res, null, _pshPool);
    }

  } else if (pathname.match(/^\/journey\/[^/]+$/) && req.method === 'GET') {
    // s3.4 — shareable/detail journey URL; newly wired as the confirmed
    // destination for kanban card navigation (handleGetJourneyById existed
    // but had no live route registration before this story — see
    // decisions.md). Must be registered after the /journey and /journey/wizard
    // exact-match branches above (both are single-segment paths that would
    // otherwise also satisfy this regex) and before any /journey/:id/xxx
    // sub-route below (those require 2+ segments so order doesn't affect them,
    // but this keeps the single-segment routes grouped together).
    // No authGuard wrapper -- handleGetJourneyById does its own session check
    // and 302-redirects to /auth/github itself (same convention as the other
    // /journey/:id/* handlers below, none of which are authGuard-wrapped).
    req.params = { journeyId: pathname.split('/')[2] };
    await handleGetJourneyById(req, res, _pshPool);

  } else if (pathname.match(/^\/journey\/[^/]+\/resume$/) && req.method === 'GET') {
    // step4 — resume journey: create new session for current stage
    req.params = { featureSlug: pathname.split('/')[2] };
    await handleGetJourneyResume(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/stage-review$/) && req.method === 'GET') {
    // step5 — artefact review panel before gate-confirm
    req.params = { journeyId: pathname.split('/')[2] };
    await handleGetStageReview(req, res, _pshPool);

  } else if (pathname.match(/^\/journey\/[^/]+\/stage\/[^/]+\/reopen$/) && req.method === 'GET') {
    // res-s1 — resolve or create a live session for a specific completed
    // stage (not necessarily the journey's active stage) and redirect to it.
    req.params = { journeyId: pathname.split('/')[2], skillName: decodeURIComponent(pathname.split('/')[4]) };
    await handleGetJourneyStageReopen(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/stage\/[^/]+\/confirm-back$/) && req.method === 'GET') {
    // ep1-s4 — confirm-before-navigate interstitial for /journey's stage-dot
    // backward-navigation links.
    req.params = { journeyId: pathname.split('/')[2], stageName: decodeURIComponent(pathname.split('/')[4]) };
    await handleGetStageConfirmBack(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/stage\/[^/]+$/) && req.method === 'GET') {
    // jsvr-s1 — step6 — read-only view of a completed stage's artefact.
    // handleGetJourneyStageView already existed (built alongside step4/step5
    // in the original p0.1/p0.2 commit) and is already unit-tested by
    // check-p0.2-journey-guard-wiring.js, but this route was never
    // registered here -- every breadcrumb "view a completed stage" link in
    // the app (skills.js's chat-page nav strip, and this handler's own nav
    // strip) pointed at a URL the server could not actually answer, so it
    // silently fell through to the final else branch's sign-in page instead
    // of the artefact view. See decisions.md.
    req.params = { journeyId: pathname.split('/')[2], stageName: decodeURIComponent(pathname.split('/')[4]) };
    await handleGetJourneyStageView(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/stage\/[^/]+\/artefact$/) && req.method === 'POST') {
    // jsvr-s1 — save inline-edited artefact content from the stage-view page
    // above. Same wiring gap as handleGetJourneyStageView.
    req.params = { journeyId: pathname.split('/')[3], stageName: decodeURIComponent(pathname.split('/')[5]) };
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostJourneyStageArtefact(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/reference$/) && req.method === 'GET') {
    // step7 — reference docs list + upload form
    req.params = { journeyId: pathname.split('/')[2] };
    await handleGetReference(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/reference$/) && req.method === 'POST') {
    // step7 — save reference doc
    req.params = { journeyId: pathname.split('/')[3] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostReference(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/reference-modal$/) && req.method === 'GET') {
    // sdg.1 — strategy grounding modal (new-product upload gate)
    req.params = { journeyId: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetReferenceModal(req, res, _pshPool); });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/reference-upload$/) && req.method === 'POST') {
    // sdg.1 — reference file upload handler (JSON body: {files:[{name,size,contentBase64}]})
    req.params = { journeyId: pathname.split('/')[3] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostReferenceUpload(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/reference-modal\/start$/) && req.method === 'GET') {
    // sdg.1 — start first skill session after upload modal
    req.params = { journeyId: pathname.split('/')[3] };
    authGuard(req, res, async () => { await handleGetReferenceModalStart(req, res); });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/reference-modal\/skip$/) && req.method === 'POST') {
    // sdg.1 — skip strategy grounding and proceed to first skill
    req.params = { journeyId: pathname.split('/')[3] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostReferenceModalSkip(req, res);
    });

  } else if (pathname === '/api/journey' && req.method === 'POST') {
    // ougl.3 — start journey + discovery session
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostJourney(req, res);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/gate-confirm$/) && req.method === 'POST') {
    // ougl.5 — gate-confirm: save artefact and advance to next stage
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostGateConfirm(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/approve$/) && req.method === 'POST') {
    // ep2-s3 — Sign Off: record approval as a decisions.md entry
    req.params = { journeyId: pathname.split('/')[3] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostJourneyApprove(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/regress$/) && req.method === 'POST') {
    // ep3-s1 — Request Regression: reset to an earlier stage, mark
    // downstream incomplete, record as a decisions.md entry
    req.params = { journeyId: pathname.split('/')[3] };
    // vrne-s1 — viewer-role write-block gate (AC2), matching every sibling POST route
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostJourneyRegress(req, res, _pshPool);

  } else if (pathname.match(/^\/journey\/[^/]+\/stories$/) && req.method === 'GET') {
    // ougl.6 — per-story stage routing: story list entry form
    const journeyIdPart = pathname.split('/')[2];
    req.params = { journeyId: journeyIdPart };
    await handleGetStories(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/stories$/) && req.method === 'POST') {
    // ougl.6 — per-story stage routing: set story list + start test-plan
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    let _rnvOk = false;
    await requireNonViewer(req, res, () => { _rnvOk = true; });
    if (!_rnvOk) return;
    await handlePostStories(req, res);

  } else if (pathname.match(/^\/journey\/[^/]+\/complete$/) && req.method === 'GET') {
    // ougl.7 — journey completion screen
    const journeyIdPart = pathname.split('/')[2];
    req.params = { journeyId: journeyIdPart };
    await handleGetJourneyComplete(req, res, _pshPool);

  } else if (pathname.match(/^\/journey\/[^/]+\/gate-notice$/) && req.method === 'GET') {
    // gac-s4 -- the warning or "not recorded" notice a gate confirm left in the session (post-redirect-get)
    req.params = { journeyId: pathname.split('/')[2] };
    await handleGetGateNotice(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/stage-controls$/) && req.method === 'GET') {
    // owle.1 — stage control flags (clarifyAvailable)
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    authGuard(req, res, () => handleGetStageControls(req, res));

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/side-trip\/clarify$/) && req.method === 'POST') {
    // owle.1 — open clarify side-trip
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostSideTripClarify(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/decisions$/) && req.method === 'POST') {
    // owle.2 — append decision entry to decisions.md
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostDecisions(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/trace$/) && req.method === 'GET') {
    // owle.3 — artefact chain trace
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    authGuard(req, res, async () => await handleGetTrace(req, res));

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/estimate$/) && req.method === 'POST') {
    // owle.4 — post estimate row to workspace/estimation-norms.md
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostEstimate(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/spikes\/[^/]+$/) && req.method === 'PATCH') {
    // owle.5 — record spike outcome
    const parts = pathname.split('/');
    req.params = { journeyId: parts[3], spikeSlug: parts[5] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePatchSpike(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/spikes$/) && req.method === 'POST') {
    // owle.5 — create spike
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostSpike(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/side-trip$/) && req.method === 'DELETE') {
    // owle.1 — close side-trip
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteSideTrip(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/[^/]+$/) && req.method === 'DELETE') {
    // alrf-s10 — hard-delete a journey (operator request: clean up stale/
    // corrupted staging data)
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteJourney(req, res);
    });

  } else if (pathname === '/api/signals' && req.method === 'GET') {
    // ep1-s2 signals panel data source. shot-s1: it returns recorded decisions, so it is for the platform operator only.
    await requireOperator(req, res, async () => { await handleGetSignals(req, res); });

  } else if (pathname.match(/^\/api\/journey\/[^/]+$/) && req.method === 'GET') {
    // owle.1 — journey state (excludes sideTripSessionId)
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    authGuard(req, res, () => handleGetJourneyState(req, res));

  } else if (pathname.match(/^\/api\/journey\/[^/]+\/display-name$/) && req.method === 'PUT') {
    // fdn-s1 — rename a feature's operator-facing label (never featureSlug)
    const journeyIdPart = pathname.split('/')[3];
    req.params = { journeyId: journeyIdPart };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePutJourneyDisplayName(req, res);
    });

  } else if (pathname.match(/^\/api\/journey\/([^/]+)\/collaborators-presence$/) && req.method === 'GET') {
    // ep2-s1 AC1 — assigned collaborators joined with live presence status
    req.params = { journeyId: pathname.split('/')[3] };
    await handleGetJourneyCollaboratorsPresence(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/([^/]+)\/stage-visibility$/) && req.method === 'GET') {
    // ep2-s2 AC1/AC2/AC3 — role-filtered stage visibility
    req.params = { journeyId: pathname.split('/')[3] };
    await handleGetJourneyStageVisibility(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/([^/]+)\/heartbeat$/) && req.method === 'POST') {
    // ep2-s1 AC2 — client sidebar heartbeat, registers in-memory presence activity
    req.params = { journeyId: pathname.split('/')[3] };
    await handlePostJourneyHeartbeat(req, res);

  } else if (pathname.match(/^\/api\/journey\/([^/]+)\/presence-stream$/) && req.method === 'GET') {
    // ep2-s1 AC2/AC3 — SSE stream broadcasting collaborators-presence
    req.params = { journeyId: pathname.split('/')[3] };
    await handleGetJourneyPresenceStream(req, res, _pshPool);

  } else if (pathname.match(/^\/api\/journey\/([^/]+)\/stage\/([^/]+)\/artefact-merged$/) && req.method === 'GET') {
    // ep2-s4 AC2 -- SSE stream pushing merged artefact content on concurrent save
    req.params = { journeyId: pathname.split('/')[3], stageName: decodeURIComponent(pathname.split('/')[5]) };
    await handleGetArtefactMergeStream(req, res);

  } else if (pathname === '/webhook/stripe' && req.method === 'POST') {
    // lab-s3.4 — Stripe webhook: credit provisioning + idempotency
    // CRITICAL: This route MUST appear BEFORE any JSON body-parsing middleware.
    // Stripe signature verification requires the raw, unparsed request body bytes.
    // No express.json() or equivalent is used in this server (native http module).
    // The handler reads raw bytes directly from the request stream via _readRawBody().
    await handlePostStripeWebhook(req, res);

  } else if (pathname === '/webhook/error-alert') {
    // coha-s6 -- PostHog error-tracking alert -> GitHub issue. Own shared-secret verification; no session, no CSRF
    // (PostHog cannot hold either). Any method reaches the handler so it can answer 405 itself.
    await handlePostErrorBridge(req, res);

  } else if (pathname === '/billing/checkout' && req.method === 'POST') {
    // lab-s3.2 — Stripe Checkout session creation
    // vrne-s3 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostCheckout(req, res);
    });

  } else if (pathname === '/billing/success' && req.method === 'GET') {
    // lab-s3.2 — Stripe Checkout success callback
    await handleGetBillingSuccess(req, res, _pshPool);

  } else if (pathname === '/settings/billing' && req.method === 'GET') {
    // lab-s3.5 — Stripe Billing Portal redirect
    await handleGetBillingPortal(req, res);

  } else if (pathname === '/billing/plan-state' && req.method === 'GET') {
    // bri-s3.5 — tenant plan-state read (paid/trial, active/past_due/canceled)
    authGuard(req, res, () => handleGetBillingPlanState(req, res));

  } else if (pathname === '/settings' && req.method === 'GET') {
    // c1 — Settings page shell + Profile tab (identity + linked sign-in methods)
    if (_handleGetSettings) {
      authGuard(req, res, () => _handleGetSettings(req, res));
    } else {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Settings unavailable');
    }

  } else if (pathname === '/settings/theme-toggle-clicked' && req.method === 'POST') {
    // si-s1 (AC4) -- fire-and-forget click-rate capture for the relocated
    // theme toggle; see routes/settings.js's handlePostThemeToggleClicked.
    authGuard(req, res, () => handlePostThemeToggleClicked(req, res));

  } else if (pathname === '/settings/locale-preference' && req.method === 'POST') {
    // si-s2 — save timezone/date-format preference (Profile tab)
    if (_handlePostLocalePreference) {
      authGuard(req, res, () => _handlePostLocalePreference(req, res));
    } else {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Settings unavailable');
    }

  } else if (pathname === '/settings/link-account' && req.method === 'GET') {
    // c1 — the old bare link-settings page now redirects into the unified
    // Settings shell (AC1), preserving any query string (e.g. ?linked=1
    // after a successful OAuth round-trip -- AC3). The account-linking.js
    // callback handlers below are unmodified and still redirect here.
    authGuard(req, res, () => {
      const qs = req.url.indexOf('?') !== -1 ? req.url.slice(req.url.indexOf('?')) : '';
      res.writeHead(302, { Location: '/settings' + qs });
      res.end();
    });

  } else if (pathname === '/settings/link-account/google/start' && req.method === 'GET') {
    authGuard(req, res, () => handleStartGoogleLink(req, res));

  } else if (pathname === '/settings/link-account/google/callback' && req.method === 'GET') {
    if (_handleGoogleLinkCallback) {
      authGuard(req, res, () => _handleGoogleLinkCallback(req, res));
    } else {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Account linking unavailable');
    }

  } else if (pathname === '/settings/link-account/github/start' && req.method === 'GET') {
    authGuard(req, res, () => handleStartGithubLink(req, res));

  } else if (pathname === '/settings/link-account/github/callback' && req.method === 'GET') {
    if (_handleGithubLinkCallback) {
      authGuard(req, res, () => _handleGithubLinkCallback(req, res));
    } else {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Account linking unavailable');
    }

  } else if (pathname === '/api/me' && req.method === 'GET') {
    const authenticated = !!(req.session && req.session.accessToken);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      authenticated,
      login: authenticated ? (req.session.login || null) : null,
      sessionId: req.sessionId
    }));

  } else if (pathname === '/auth/email/signup' && req.method === 'POST') {
    // lab-s2.2 — email/password signup
    await handleEmailSignup(req, res);

  } else if (pathname === '/auth/email/login' && req.method === 'POST') {
    // lab-s2.2 — email/password login
    await handleEmailLogin(req, res);

  } else if (pathname === '/welcome' && req.method === 'GET') {
    // lab-s2.3 — plan selection page for first-time users (firstLogin detection)
    await handleWelcome(req, res);

  } else if (pathname === '/admin/credits' && req.method === 'GET') {
    // arl-s2/arl-s3 — admin credits view (requireOperator gate, pas-s1)
    // sec-perf-s2: requireAdmin is now async (live role re-check) — must be awaited or
    // _raOk would be read before the live DB lookup resolves.
    let _raOk = false;
    await requireOperator(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    await adminCreditsGet(req, res, _pshPool);

  } else if (pathname === '/api/admin/credits/adjust' && req.method === 'POST') {
    // arl-s3 — admin credits adjustment (requireOperator gate, pas-s1)
    let _raOk = false;
    await requireOperator(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    await adminCreditsPost(req, res);

  } else if (pathname === '/api/admin/plan/set' && req.method === 'POST') {
    // tpac-s1 — admin-only tenant plan-state control (requireOperator gate, pas-s1, same
    // pattern as the credits adjust route immediately above). Additive to the
    // credits system, not a replacement -- see routes/admin-credits.js.
    let _raOk = false;
    await requireOperator(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    await adminSetPlanPost(req, res);

  } else if (pathname === '/admin/mock-gateway' && req.method === 'GET') {
    // amgt-s1 — admin mock LLM gateway toggle view (requireOperator gate, pas-s1)
    let _raOk = false;
    await requireOperator(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    await adminMockGatewayGet(req, res, _pshPool);

  } else if (pathname === '/api/admin/mock-gateway/toggle' && req.method === 'POST') {
    // amgt-s1 — admin mock LLM gateway toggle flip (requireOperator gate, pas-s1)
    let _raOk = false;
    await requireOperator(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    await adminMockGatewayPost(req, res);

  } else if (pathname === '/team/members' && req.method === 'GET') {
    // tir-s3 — team management page (requireAdmin gate)
    if (!_teamManagementHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Team management unavailable');
    } else {
      let _raOk = false;
      await requireAdmin(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _teamManagementHandlers.handleGetTeamMembers(req, res);
    }

  } else if (pathname === '/team/invites/new' && req.method === 'GET') {
    // wsi-s6 — invite-creation form (requireAdmin gate)
    if (!_teamManagementHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Team management unavailable');
    } else {
      let _raOk = false;
      await requireAdmin(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _teamManagementHandlers.handleGetCreateInviteForm(req, res);
    }

  } else if (pathname === '/api/team/members' && req.method === 'GET') {
    // rtri-s1 — real team roster read API. authGuard (not requireAdmin): any
    // authenticated tenant member can read it. _pshPool (not _userRolesPool/
    // _teamManagementHandlers): works in NODE_ENV=test. See decisions.md,
    // 2026-09-24.
    authGuard(req, res, async () => { await handleGetTeamMembersApi(req, res, _pshPool); });

  } else if (pathname === '/api/team/members' && req.method === 'POST') {
    // tir-s3 — add/assign teammate role (requireAdmin gate, AC3; ADR-025:
    // handler always writes to req.session.tenantId, never a request field)
    if (!_teamManagementHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Team management unavailable');
    } else {
      let _raOk = false;
      await requireAdmin(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _teamManagementHandlers.handleAddTeammate(req, res);
    }

  } else if (pathname === '/api/team/invites' && req.method === 'POST') {
    // wsi-s1 — create a per-person team invite (requireAdmin gate, AC1;
    // ADR-025: handler always writes to req.session.tenantId, never a request field)
    if (!_teamManagementHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Team management unavailable');
    } else {
      let _raOk = false;
      await requireAdmin(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _teamManagementHandlers.handleCreateInvite(req, res);
    }

  } else if (pathname === '/api/team/bulk-add-github-org' && req.method === 'POST') {
    // tir-s5 — bulk-add teammates from admin's connected GitHub org (requireAdmin gate)
    if (!_githubOrgBulkAddHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Team management unavailable');
    } else {
      let _raOk = false;
      await requireAdmin(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _githubOrgBulkAddHandlers.handleBulkAddFromGithubOrg(req, res);
    }

  } else if (pathname === '/admin/impersonate' && req.method === 'GET') {
    // d1 — admin impersonation search page (requireOperator gate, pas-s1)
    if (!_impersonationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Impersonation unavailable');
    } else {
      let _raOk = false;
      await requireOperator(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _impersonationHandlers.handleGetImpersonatePage(req, res);
    }

  } else if (pathname === '/api/admin/impersonate/start' && req.method === 'POST') {
    // d1 — reason-gated impersonation session start (requireOperator gate, pas-s1 + CSRF)
    if (!_impersonationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Impersonation unavailable');
    } else {
      let _raOk = false;
      await requireOperator(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _impersonationHandlers.handlePostImpersonateStart(req, res);
    }

  } else if (pathname === '/api/admin/impersonate/exit' && req.method === 'POST') {
    // d2 (AC4) — end an active impersonation session and restore the real
    // admin's identity. Deliberately NOT gated by requireAdmin: requireAdmin
    // checks the CURRENT EFFECTIVE role, which while impersonating a
    // non-admin target is 'user' -- gating exit behind it would make it
    // impossible for the real admin to exit out of a non-admin target's
    // session. The real authorization check (req.session.impersonation.active)
    // lives inside handlePostImpersonateExit itself.
    if (!_impersonationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Impersonation unavailable');
    } else {
      await _impersonationHandlers.handlePostImpersonateExit(req, res);
    }

  } else if (pathname === '/api/admin/impersonate/audit' && req.method === 'GET') {
    // d3 — read-only impersonation audit list (requireOperator gate, pas-s1; AC3: rejected
    // at the API layer directly, not just hidden by the Settings UI tab)
    if (!_impersonationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Impersonation unavailable');
    } else {
      let _raOk = false;
      await requireOperator(req, res, () => { _raOk = true; });
      if (!_raOk) return;
      await _impersonationHandlers.handleGetImpersonationAuditList(req, res);
    }

  } else if (pathname === '/products' && req.method === 'GET') {
    // pls-s1 -- products list page ("See all products" target)
    authGuard(req, res, async () => { await handleGetProductsList(req, res, null, _pshPool); });

  } else if (pathname === '/products/new' && req.method === 'GET') {
    // psh-s3 — product creation form
    authGuard(req, res, async () => { await handleGetProductNew(req, res, _pshPool); });

  } else if (pathname === '/products/new' && req.method === 'POST') {
    // psh-s3 — product creation: generate AI draft
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductNew(req, res, null, null, null);
    });

  } else if (pathname === '/products/confirm' && req.method === 'POST') {
    // psh-s3 — product creation: confirm and persist
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductConfirm(req, res, null, _pshPool, null);
    });

  } else if (pathname === '/customer-journeys' && req.method === 'GET') {
    // cj-ep4-s1 — journey list page (2026-10-05-customer-journey-as-first-class).
    // Deliberately NOT /journeys -- that plain path is already owned by the
    // unrelated, live handleJourneys route above (see decisions.md D8).
    authGuard(req, res, async () => { await handleGetCustomerJourneysList(req, res, null, _pshPool); });

  } else if (pathname === '/journeys' && req.method === 'POST') {
    // cj-ep1-s1 — create a new customer journey (2026-10-05-customer-journey-as-first-class)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostJourneys(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+$/) && req.method === 'GET') {
    // cj-ep1-s1 — journey canvas shell (2026-10-05-customer-journey-as-first-class)
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetJourneyCanvas(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages$/) && req.method === 'POST') {
    // cj-ep1-s2 — add a named stage to a journey (2026-10-05-customer-journey-as-first-class)
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostJourneyStage(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+$/) && req.method === 'PATCH') {
    // cj-ep1-s3 — autosave one optional stage attribute (2026-10-05-customer-journey-as-first-class)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePatchJourneyStage(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/feature-mappings$/) && req.method === 'POST') {
    // cj-ep2-s2 — save a feature-to-stage mapping (2026-10-05-customer-journey-as-first-class)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostFeatureMapping(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/feature-mappings\/[^/]+$/) && req.method === 'DELETE') {
    // cj-ep2-s3 — remove an orphaned feature-to-stage mapping (2026-10-05-customer-journey-as-first-class, D16)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4], mappingId: pathname.split('/')[6] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteFeatureMapping(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/placeholder-features$/) && req.method === 'POST') {
    // jcx-s1 — add a placeholder feature to a journey stage (2026-10-11-journey-cx-redesign)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostPlaceholderFeature(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/placeholder-features\/[^/]+\/trigger$/) && req.method === 'POST') {
    // jcx-s1 — trigger a placeholder feature, seeding a new /discovery session (2026-10-11-journey-cx-redesign)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4], mappingId: pathname.split('/')[6] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleTriggerPlaceholderFeature(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/ai-suggestion$/) && req.method === 'GET') {
    // jae-s4 — on-demand LLM-generated fallback field suggestion (2026-10-14-journey-authoring-experience)
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4] };
    authGuard(req, res, async () => { await handleGetAiFieldSuggestion(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/journeys\/[^/]+\/persona$/) && req.method === 'POST') {
    // jcx-s4 — save the journey's own persona fields (2026-10-11-journey-cx-redesign)
    // jcx-hotfix2 — was 'PATCH', but journeys.js's own jcxSubmitJson client
    // helper always sends POST (shared with jcx-s1's two routes, which are
    // correctly wired as POST); the mismatch meant every real save fell
    // through to the catch-all sign-in-page handler and silently no-opped
    // in production. Confirmed live via wuce-staging.fly.dev.
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePatchJourneyPersona(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages-order$/) && req.method === 'PATCH') {
    // cj-ep1-s4 — reorder all stages in one transaction (2026-10-05-customer-journey-as-first-class)
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePatchJourneyStagesOrder(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/journeys\/[^/]+\/stages\/[^/]+\/position$/) && req.method === 'PATCH') {
    // ic-s2 -- persist a drawflow node's dragged position (AC1/AC3/AC5).
    // requireNonViewer added post-implementation: every other mutating route
    // in this file (including the immediately-adjacent stages-order PATCH
    // route this one was modeled after) wraps its handler in this gate; the
    // omission here was a plan-writing oversight (ic-s2-plan.md's own Task 2
    // Step 4 code never included it), caught during Task 2's own independent
    // verification, not a deliberate scope decision -- no AC or NFR in
    // ic-s2.md says viewer sessions should be allowed to reposition nodes.
    req.params = { id: pathname.split('/')[2], stageId: pathname.split('/')[4] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePatchJourneyStagePosition(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/products\/[^/]+$/) && req.method === 'GET') {
    // psh-s4 — product view: list features for one product with stage + health
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductView(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/sync$/) && req.method === 'POST') {
    // pr-s3 -- trigger a new sync of the product's connected repo
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductSync(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/sync\/status$/) && req.method === 'GET') {
    // pst-s1 -- lightweight poll target for the fire-and-forget sync trigger
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductSyncStatus(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/repo$/) && req.method === 'POST') {
    // prc-s1.2 — connect (or re-connect) an existing GitHub repo to a product
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostConnectRepo(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+$/) && req.method === 'DELETE') {
    // prc-s4.2 — delete (detach) a product: removes product row and journeys;
    // never touches the underlying GitHub repo
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteProduct(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+$/) && req.method === 'PUT') {
    // prc-s4.1 — edit a product's name, description, and/or repo association
    // Reuses the repo-access-verification logic from prc-s1.2 via _applyRepoChange
    // to ensure the edit flow and first-time-configuration flow never drift (AC3)
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePutProductEdit(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/features$/) && req.method === 'POST') {
    // psh-s4 — create new journey with product_id FK, emits journey_created PostHog event
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC2)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductFeature(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/set-default-pod$/) && req.method === 'POST') {
    // ep1-s2 — assign a pod as a product's default team
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostSetDefaultPod(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/features\/[^/]+\/pods$/) && req.method === 'GET') {
    // ep4-s1 (AC1) — pods view-model for the "Assign pods" modal
    req.params = { productId: pathname.split('/')[2], featureId: pathname.split('/')[4] };
    authGuard(req, res, async () => { await handleGetFeaturePods(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/features\/[^/]+\/pods$/) && req.method === 'POST') {
    // ep4-s1 (AC1, AC3) — assign multiple pods to a feature
    req.params = { productId: pathname.split('/')[2], featureId: pathname.split('/')[4] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostAssignFeaturePods(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/features\/[^/]+\/pods\/members\/[^/]+$/) && req.method === 'DELETE') {
    // ep4-s1 (AC2) — remove one collaborator from this feature only
    req.params = { productId: pathname.split('/')[2], featureId: pathname.split('/')[4], userId: pathname.split('/')[7] };
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteFeaturePodMember(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/repo\/create$/) && req.method === 'POST') {
    // prc-s2.1 — create a brand-new GitHub repo for a product
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductRepoCreate(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/kanban$/) && req.method === 'GET') {
    // psh-s6 — per-product kanban board with 8 stage columns and health indicators
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductKanban(req, res, null, _pshPool, null); });

  } else if (pathname.match(/^\/api\/board\/journey\/[^/]+\/advance$/) && req.method === 'POST') {
    // s1.1 — board-driven "Advance" action: a new caller of the existing,
    // already-proven POST /api/journey/:journeyId/gate-confirm route.
    req.params = { journeyId: pathname.split('/')[4] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostBoardAdvance(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/roadmap$/) && req.method === 'GET') {
    // a5 -- Roadmap tab: discovery-only/ideate-only work with no pipeline-state.json entry
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductRoadmap(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/guardrails$/) && req.method === 'GET') {
    // wugs-s2 -- product-level guardrails/standards view: live-reads
    // .github/architecture-guardrails.md and standards/ from the product's
    // connected repo.
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductGuardrailsView(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/guardrails\/form$/) && req.method === 'GET') {
    // wugs-s5 -- Add/Edit form for a guardrail or standard. The POST route
    // for this same path is intentionally NOT wired yet -- there is no real
    // write adapter until wugs-s6 ships.
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetGuardrailsForm(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/guardrails\/form$/) && req.method === 'POST') {
    // wugs-s6 -- submission handler for the create/edit form (wugs-s5),
    // now wired to a real write adapter. Closes the gap wugs-s5 flagged in
    // decisions.md: the POST route previously did not exist at all.
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      const writeAdapterForRequest = async (target, content) => {
        const prodRow = (await _pshPool.query(
          'SELECT repo_owner, repo_name FROM products WHERE product_id = $1',
          [target.productId]
        )).rows[0];
        const writeResult = await createGuardrailPr(req.session.accessToken, prodRow.repo_owner, prodRow.repo_name, target.path, content, {
          tenantId: req.session.tenantId,
          productId: target.productId
        });
        try {
          await _trackPendingPr(_pshPool, req.session.tenantId, target.productId, target.path, writeResult.prNumber, writeResult.prUrl); // wugs-s7
        } catch (trackErr) {
          // A failure here means the GitHub PR was already opened successfully;
          // swallow so it never surfaces as a failed PR creation to the user
          // (which could prompt a retry and a duplicate PR on GitHub).
          console.error('Failed to record pending-PR tracking row (PR was still created successfully):', trackErr);
        }
        return writeResult;
      };
      await handlePostGuardrailsForm(req, res, null, _pshPool, writeAdapterForRequest);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/guardrails\/promote$/) && req.method === 'POST') {
    // wugs-s8 -- POST /products/:id/guardrails/promote: request a product-level guardrail/standard be promoted to org level.
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostRequestPromotion(req, res, null, _pshPool);
    });

  } else if (pathname.match(/^\/api\/admin\/promotions\/[^/]+\/approve$/) && req.method === 'POST') {
    // wugs-s9 -- POST /api/admin/promotions/:requestId/approve. Role gate
    // is performed INSIDE the handler (isEffectivelyAdmin, matching
    // credits-guard.js's own pattern) per this story's explicit DoR choice
    // -- not the requireAdmin middleware used by other /api/admin/* routes
    // in this file, so only the base session-presence gate (authGuard) is
    // applied here, same as wugs-s8's promote route immediately above.
    req.params = { requestId: pathname.split('/')[4] };
    authGuard(req, res, async () => { await handlePostApprovePromotion(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/api\/admin\/promotions\/[^/]+\/reject$/) && req.method === 'POST') {
    // wugs-s9 -- POST /api/admin/promotions/:requestId/reject. Same gating
    // rationale as the approve route immediately above.
    req.params = { requestId: pathname.split('/')[4] };
    authGuard(req, res, async () => { await handlePostRejectPromotion(req, res, null, _pshPool); });

  } else if (pathname === '/settings/org-repo' && req.method === 'POST') {
    // wugs-s3 -- tenant-level org-repo designation + first-time seeding.
    // The repo being written to is the repo being designated (from the
    // request body itself), not a pre-existing product's connected repo --
    // unlike wugs-s6's per-product writeAdapter closure.
    // Gated on requireAdmin (not plain authGuard): this designates where all
    // future tenant-wide guardrail PRs get written, matching the convention
    // used by every other tenant-level mutating settings/admin route in this
    // file (see /api/team/members, /api/admin/credits/adjust, etc.).
    let _raOk = false;
    await requireAdmin(req, res, () => { _raOk = true; });
    if (!_raOk) return;
    const writeAdapterForRequest = async (target, content) => {
      return createGuardrailPr(req.session.accessToken, req.body.repo_owner, req.body.repo_name, target.path, content, {
        tenantId: req.session.tenantId,
        productId: null
      });
    };
    await handlePostOrgRepoSettings(req, res, null, _pshPool, writeAdapterForRequest);

  } else if (pathname.match(/^\/products\/[^/]+\/modules$/) && req.method === 'GET') {
    // a1 (AC1) — list modules curated for a product
    req.params = { id: pathname.split('/')[2] };
    authGuard(req, res, async () => { await handleGetProductModules(req, res, null, _pshPool); });

  } else if (pathname.match(/^\/products\/[^/]+\/modules$/) && req.method === 'POST') {
    // a1 (AC1, AC4) — create a new module for a product
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostProductModule(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/modules\/[^/]+$/) && req.method === 'PUT') {
    // a1 (AC2) — rename a module, preserving its id and existing references
    req.params = { id: pathname.split('/')[2], moduleId: pathname.split('/')[4] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePutProductModule(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/modules\/[^/]+$/) && req.method === 'DELETE') {
    // a1 (AC3) — delete a module, reassigning its journeys/epics to Unassigned
    req.params = { id: pathname.split('/')[2], moduleId: pathname.split('/')[4] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handleDeleteProductModule(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/epics\/[^/]+\/module$/) && req.method === 'PUT') {
    // a2 -- reassign an epic (journey) to a different module within the same product
    req.params = { id: pathname.split('/')[2], epicId: pathname.split('/')[4] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePutEpicModule(req, res, null, _pshPool, null);
    });

  } else if (pathname.match(/^\/products\/[^/]+\/modules\/bulk-assign$/) && req.method === 'POST') {
    // tmc-s1 (AC3, AC4, AC7) -- bulk-assign taxonomy feature slugs to a module
    req.params = { id: pathname.split('/')[2] };
    // vrne-s1 — viewer-role write-block gate (AC1)
    authGuard(req, res, async () => {
      let _rnvOk = false;
      await requireNonViewer(req, res, () => { _rnvOk = true; });
      if (!_rnvOk) return;
      await handlePostBulkAssignFeatureModules(req, res, null, _pshPool, null);
    });

  } else if (pathname === '/org/kanban' && req.method === 'GET') {
    // psh-s7 — org-level kanban: all products and their features grouped by product
    authGuard(req, res, async () => { await handleGetOrgKanban(req, res, null, _pshPool, null); });

  } else if (pathname === '/agency/clients/new' && req.method === 'GET') {
    // story-3-self-service-provisioning — Create Client form (Agency-only, AC2)
    if (!_agencyProvisioningHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Agency provisioning unavailable');
    } else {
      authGuard(req, res, async () => { await _agencyProvisioningHandlers.handleGetCreateClient(req, res); });
    }

  } else if (pathname === '/agency/clients/new' && req.method === 'POST') {
    // story-3-self-service-provisioning — create the Client org + relationship (AC1/AC2/AC4)
    if (!_agencyProvisioningHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Agency provisioning unavailable');
    } else {
      // vrne-s4 — viewer-role write-block gate (AC1)
      authGuard(req, res, async () => {
        let _rnvOk = false;
        await requireNonViewer(req, res, () => { _rnvOk = true; });
        if (!_rnvOk) return;
        await _agencyProvisioningHandlers.handlePostCreateClient(req, res);
      });
    }

  } else if (pathname.match(/^\/agency\/clients\/[^/]+\/invite$/) && req.method === 'GET') {
    // story-3-self-service-provisioning — invite-first-user form (Agency-only)
    req.params = { id: pathname.split('/')[3] };
    if (!_agencyProvisioningHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Agency provisioning unavailable');
    } else {
      authGuard(req, res, async () => { await _agencyProvisioningHandlers.handleGetInviteUser(req, res); });
    }

  } else if (pathname.match(/^\/agency\/clients\/[^/]+\/invite$/) && req.method === 'POST') {
    // story-3-self-service-provisioning — issue the invitation (AC3, AC5)
    req.params = { id: pathname.split('/')[3] };
    if (!_agencyProvisioningHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Agency provisioning unavailable');
    } else {
      // vrne-s4 — viewer-role write-block gate (AC2)
      authGuard(req, res, async () => {
        let _rnvOk = false;
        await requireNonViewer(req, res, () => { _rnvOk = true; });
        if (!_rnvOk) return;
        await _agencyProvisioningHandlers.handlePostInviteUser(req, res);
      });
    }

  } else if (pathname === '/organisations/convert' && req.method === 'GET') {
    // story-6-conversion-to-independent — confirmation form (NFR-Accessibility)
    if (!_orgConversionHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Organisation conversion unavailable');
    } else {
      authGuard(req, res, async () => { await _orgConversionHandlers.handleGetConvertForm(req, res); });
    }

  } else if (pathname === '/organisations/convert' && req.method === 'POST') {
    // story-6-conversion-to-independent — perform the conversion (AC1), then
    // redirect into the existing createCheckoutSession Stripe flow (AC2)
    if (!_orgConversionHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Organisation conversion unavailable');
    } else {
      authGuard(req, res, async () => { await _orgConversionHandlers.handlePostConvertOrganisation(req, res); });
    }

  } else if (pathname === '/organisations/become-agency' && req.method === 'GET') {
    // story-asa-s1 — confirmation form (NFR-Accessibility)
    if (!_orgActivationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Organisation activation unavailable');
    } else {
      authGuard(req, res, async () => { await _orgActivationHandlers.handleGetBecomeAgencyForm(req, res); });
    }

  } else if (pathname === '/organisations/become-agency' && req.method === 'POST') {
    // story-asa-s1 — perform the activation (AC1)
    if (!_orgActivationHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Organisation activation unavailable');
    } else {
      authGuard(req, res, async () => { await _orgActivationHandlers.handlePostBecomeAgency(req, res); });
    }

  } else if (pathname === '/api/agency/grants' && req.method === 'POST') {
    // gcw-s1 — wire story-2's already-built, already-tested handleCreateGrant.
    // CSRF-guarded, matching every other mutating route in products.js.
    authGuard(req, res, async () => {
      var csrfOk = await _gcwCsrf.csrfGuard(req, res);
      if (!csrfOk) return;
      await handleCreateGrant(req, res, _pshPool);
    });

  } else if (pathname.match(/^\/api\/agency\/grants\/[^/]+\/revoke$/) && req.method === 'POST') {
    // gcw-s1 — wire story-2's already-built, already-tested handleRevokeGrant.
    var _grantsRevokeParts = pathname.split('/');
    req.params = { grantId: _grantsRevokeParts[4] };
    authGuard(req, res, async () => { await handleRevokeGrant(req, res, _pshPool); });

  } else if (pathname === '/api/agency/comments' && req.method === 'POST') {
    // gcw-s1 — wire story-5's already-built, already-tested handleCreateAgencyComment.
    // CSRF-guarded, matching every other mutating route in products.js.
    authGuard(req, res, async () => {
      var csrfOk = await _gcwCsrf.csrfGuard(req, res);
      if (!csrfOk) return;
      await handleCreateAgencyComment(req, res, _pshPool);
    });

  } else if (pathname.match(/^\/api\/agency\/comments\/[^/]+$/) && req.method === 'GET') {
    // gcw-s1 — wire story-5's already-built, already-tested handleListAgencyComments.
    var _agencyCommentsParts = pathname.split('/');
    req.params = { id: _agencyCommentsParts[4] };
    authGuard(req, res, async () => { await handleListAgencyComments(req, res, _pshPool); });

  } else if (pathname === '/client/shared-products' && req.method === 'GET') {
    // gcw-s1 — wire story-2's already-built, already-tested handleListSharedProducts.
    authGuard(req, res, async () => { await handleListSharedProducts(req, res, _pshPool); });

  } else if (pathname.match(/^\/client\/shared-products\/[^/]+$/) && req.method === 'GET') {
    // gcw-s1 — wire story-2's already-built, already-tested handleGetSharedProduct.
    var _sharedProductGetParts = pathname.split('/');
    req.params = { id: _sharedProductGetParts[3] };
    authGuard(req, res, async () => { await handleGetSharedProduct(req, res, _pshPool); });

  } else if (pathname.match(/^\/client\/shared-products\/[^/]+$/) && (req.method === 'PUT' || req.method === 'POST' || req.method === 'DELETE')) {
    // gcw-s1 — wire story-2's already-built, already-tested handleMutateSharedProduct
    // (AC3: shared-access grants are read-only, this always 403s — no CSRF guard
    // needed, no mutation is ever attempted against the pool).
    var _sharedProductMutateParts = pathname.split('/');
    req.params = { id: _sharedProductMutateParts[3] };
    authGuard(req, res, async () => { handleMutateSharedProduct(req, res, _pshPool); });

  } else if (pathname === '/client/comments' && req.method === 'POST') {
    // gcw-s1 — wire story-5's already-built, already-tested handleCreateSharedComment.
    // CSRF-guarded, matching every other mutating route in products.js.
    authGuard(req, res, async () => {
      var csrfOk = await _gcwCsrf.csrfGuard(req, res);
      if (!csrfOk) return;
      await handleCreateSharedComment(req, res, _pshPool);
    });

  } else if (pathname.match(/^\/client\/comments\/[^/]+$/) && req.method === 'GET') {
    // gcw-s1 — wire story-5's already-built, already-tested handleListSharedComments.
    var _sharedCommentsParts = pathname.split('/');
    req.params = { id: _sharedCommentsParts[3] };
    authGuard(req, res, async () => { await handleListSharedComments(req, res, _pshPool); });

  } else if (pathname === '/invite/redeem' && req.method === 'GET') {
    // story-3-self-service-provisioning — redeem an invitation link (AC3).
    // Deliberately NOT behind authGuard -- this is the unauthenticated entry
    // point that CREATES a brand-new session for the invited user, mirroring
    // /auth/github/callback and /auth/google/callback above.
    if (!_agencyProvisioningHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Agency provisioning unavailable');
    } else {
      await _agencyProvisioningHandlers.handleGetInviteRedeem(req, res);
    }

  } else if (pathname === '/auth/magic-link' && req.method === 'GET') {
    // story-4-dual-path-authentication — sign-in-with-email request form.
    // Deliberately NOT behind authGuard -- this IS a sign-in entry point,
    // mirroring /auth/github and /auth/google above.
    if (!_clientLoginHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Client login unavailable');
    } else {
      await _clientLoginHandlers.handleGetMagicLinkRequestForm(req, res);
    }

  } else if (pathname === '/auth/magic-link/request' && req.method === 'POST') {
    // story-4-dual-path-authentication — issue a Client-org login magic-link
    // (AC2/AC3). Deliberately NOT behind authGuard, same reasoning as above.
    // Redemption reuses the EXISTING /invite/redeem GET route above -- the
    // shared strategy's callbackUrl is a single, construction-time-fixed
    // value shared by both Story 3's invitation links and this story's
    // login links (see auth/magic-link-strategy.js's module header).
    if (!_clientLoginHandlers) {
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Client login unavailable');
    } else {
      await _clientLoginHandlers.handlePostMagicLinkRequest(req, res);
    }

  } else if (pathname === '/' && req.method === 'GET') {
    // lab-s1.2 — public landing page with PostHog event + auth redirect to /dashboard
    await handleRoot(req, res);

  } else if (pathname === '/api/pods/create' && req.method === 'POST') {
    // ep1-s1 — create a pod
    // Task 8 fix: was `_userRolesPool`, a `const` block-scoped inside the
    // `if (process.env.DATABASE_URL)` block starting at line ~430 -- out of
    // scope here, so every call threw "ReferenceError: _userRolesPool is not
    // defined" (confirmed via ep1-s1-pod-creation.spec.js AC1/AC2, both in
    // NODE_ENV=test with no DATABASE_URL and, since the reference is a plain
    // out-of-scope variable rather than a conditional, in the real-DATABASE_URL
    // case too). `_pshPool` is the module-level pool reference (declared
    // `let _pshPool = null;` near the top of this file) that both branches
    // already populate -- the real Pool when DATABASE_URL is set, the
    // createFakeTestDb() instance otherwise -- and is what every other
    // route handler in this file uses for exactly this reason.
    authGuard(req, res, async () => { await handlePostPodsCreate(req, res, _pshPool); });

  } else if (pathname === '/api/pods' && req.method === 'GET') {
    // ep1-s1 — list pods for the caller's tenant (Task 8 fix: see note above)
    authGuard(req, res, async () => { await handleGetPods(req, res, _pshPool); });

  } else if (pathname === '/admin/pods/manager' && req.method === 'GET') {
    // ep1-s1 — Pod Manager UI
    authGuard(req, res, async () => {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'pod-manager.html'), 'utf8'));
    });

  } else if (pathname === '/public/presence-sidebar.js' && req.method === 'GET') {
    // ep2-s1 Task 6 fix: routes/features.js (Task 3) emits
    // '<script src="/public/presence-sidebar.js"></script>' whenever the
    // Team sidebar renders, but no route ever served it -- this codebase
    // has no generic /public/* static-file route (pod-manager.html above
    // is the only precedent, and it is a single hardcoded literal-path
    // route, not a generic static server). Every request for this script
    // fell through to the catch-all login/SPA handler below, which
    // returned an HTML document; the browser's script tag then failed to
    // parse it ("Uncaught SyntaxError: Unexpected token '<'"), so
    // presence-sidebar.js's init() never ran and the sidebar stayed
    // permanently empty. Found via this story's own E2E spec
    // (tests/e2e/ep2-s1-presence-sidebar.spec.js) -- no unit/integration
    // test exercises a real <script> tag fetch+parse, so Tasks 1-5 never
    // caught it. No session/auth guard: this is static client-side source
    // with no sensitive data, matching ordinary public-asset conventions
    // (and browsers send cookies on <script src> requests same-origin
    // regardless, so gating it would add no real protection).
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'presence-sidebar.js'), 'utf8'));

  } else if (pathname === '/public/stage-list.js' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'stage-list.js'), 'utf8'));

  } else if (pathname === '/public/artefact-sidebar.js' && req.method === 'GET') {
    // dsa-s1 -- static asset, same public-asset convention as the routes
    // above (no sensitive data, no auth gating needed).
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'artefact-sidebar.js'), 'utf8'));

  } else if (pathname === '/public/approval-modal.js' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'approval-modal.js'), 'utf8'));

  } else if (pathname === '/public/ui-feedback.js' && req.method === 'GET') {
    // Shared toast/confirm/prompt primitives loaded by renderShell() and by
    // standalone branded error pages. Literal-path registration matches every
    // sibling /public/*.js asset above (this codebase has no generic static
    // server). Static client-side source with no sensitive data, no auth gate.
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'ui-feedback.js'), 'utf8'));

  } else if (pathname === '/public/artefact-edit-merge.js' && req.method === 'GET') {
    // ep2-s4 post-merge live-check fix: routes/journey.js emits
    // '<script src="/public/artefact-edit-merge.js"></script>' on the
    // edit-mode artefact page, but no route ever served it -- the EXACT
    // same bug class ep2-s1's own presence-sidebar.js route (above) already
    // hit and fixed once in this same epic: this codebase has no generic
    // /public/* static-file server, only individually-registered literal
    // routes per file, so a new public script needs its own route added
    // here or every request falls through to the catch-all sign-in/SPA
    // handler below, which returns HTML ("Uncaught SyntaxError: Unexpected
    // token '<'" in the browser). Found via a live staging check post-merge
    // -- no unit/integration/E2E test in this story exercised a real
    // <script src> fetch+parse (the E2E spec drives the JSON save/SSE
    // routes directly via HTTP, never the page's own script tag), so
    // Tasks 1-6 never caught it. No session/auth guard, matching every
    // sibling public-asset route's own established convention.
    res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
    res.end(require('fs').readFileSync(require('path').join(__dirname, 'public', 'artefact-edit-merge.js'), 'utf8'));

  } else if (pathname === '/login' && req.method === 'GET') {
    const { renderLoginPage } = require('./utils/html-shell');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await renderLoginPage(req));

  } else if (req.session && (req.session.accessToken || req.session.userId || req.session.login)) {
    const { renderErrorPage } = require('./utils/html-shell');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderErrorPage({
      status: 404,
      title: 'Page not found',
      message: 'No page exists at the requested address.',
      detail: pathname,
      session: req.session
    }));

  } else {
    // Sign-in page (unauthenticated fallback shell; preserved for rcfc-s1)
    const { renderLoginPage } = require('./utils/html-shell');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(await renderLoginPage(req)); // rcfc-s1 Task 4: thread req through for CSRF field embedding; cpr-s1: renderLoginPage is now async
  }
}

/** Create and return the HTTP server instance. */
// ecg-s1: report a 5xx that no code path reported with its real error (about 48 routes answer 500 directly, and
// 502/503/504 elsewhere). Runs beside the response, never before or instead of it; a failing capture changes nothing.
function _report5xx(req, status) {
  if (req._errorCaptured) { return; }
  try { _errorCapture.captureServerError(new Error('http_' + status), { code: 'http_5xx', url: req.url, req: req }); }
  catch (_captureErr) { /* capture must never change the response */ }
}
function _watch5xx(req, res) {
  const origWriteHead = res.writeHead;
  res.writeHead = function (status) {
    if (typeof status === 'number' && status >= 500) { _report5xx(req, status); }
    return origWriteHead.apply(this, arguments);
  };
  res.on('finish', () => { if (res.statusCode >= 500) { _report5xx(req, res.statusCode); } }); // statusCode set, then end()
}

// ecg-s1: the process-level handler body, exported so it can be tested; logs as before, reports, never exits.
function handleUnhandledRejection(reason) {
  console.error('[unhandledRejection]', reason && reason.stack ? reason.stack : reason);
  try { _errorCapture.captureServerError(reason instanceof Error ? reason : new Error('unhandled_rejection'), { code: 'unhandled_rejection' }); }
  catch (_captureErr) { /* capture must never change behaviour */ }
}

function createApp(options) {
  const _router = (options && options.router) || router; // coha-s5: test seam, defaults to the real router
  return http.createServer((req, res) => {
    _watch5xx(req, res); // ecg-s1
    _router(req, res).catch((err) => {
      if (_invalidIdError.isInvalidIdError(err, req)) { // uid-s1: malformed id in the url -> 404, not a server error
        console.log('[router] malformed id in the request url, answered 404');
        _invalidIdError.respondNotFound(res);
        return;
      }
      console.error('[router error]', err.message, err.stack);
      try { _errorCapture.captureServerError(err, { url: req.url, req: req }); } // coha-s5, ecg-s1: req so a second report is suppressed
      catch (captureErr) { console.error('[error-capture] capture failed:', captureErr.message); } // never changes the 500
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
    });
  });
}

// coha-s5 -- wires production error capture. Same env rule as the flag client at startup.
// Signal handlers are registered once per process (repeat calls must not stack listeners).
let _errorCaptureSignalsRegistered = false;
function wireErrorCapture(env, deps) {
  const envName = env.NODE_ENV === 'staging' ? 'staging' : 'production';
  const result = _errorCapture.initErrorCapture(envName, env, deps);
  if (!_errorCaptureSignalsRegistered) {
    _errorCaptureSignalsRegistered = true;
    const onSignal = (code) => {
      Promise.resolve(_errorCapture.flushErrorCapture(2000)).catch(() => {}).then(() => process.exit(code));
    };
    process.on('SIGTERM', () => onSignal(143));
    process.on('SIGINT', () => onSignal(130));
  }
  return result;
}

if (require.main === module) {
  process.on('unhandledRejection', handleUnhandledRejection); // ecg-s1: logs and reports
  process.on('uncaughtException', function(err) {
    console.error('[uncaughtException]', err && err.stack ? err.stack : err);
  });

  try {
    validateRequiredEnvVars();
  } catch (err) {
    console.error('[startup] ' + err.message);
    process.exit(1);
  }
  // ebv-s1 — never throws, only logs; runs alongside the hard-fail check above.
  warnOnOptionalEnvVars(process.env, console);
  // coha-s5 -- must stay AFTER the uncaughtException handler above (posthog-node exits the process otherwise).
  try { wireErrorCapture(process.env); } catch (e) { console.error('[error-capture] wiring failed:', e.message); } // never abort startup
  // psrc-verify-s3 — never throws, only logs; catches a governance-critical
  // skill (design/definition/review/test-plan/definition-of-ready) silently
  // resolving to a Haiku model, e.g. an accidentally-removed
  // WUCE_MODEL_OVERRIDE_<SKILL> Fly secret. Logs nothing on the healthy path.
  checkModelRoutingDrift(process.env).forEach(function(entry) {
    console.warn('[model-routing-drift] ' + entry.skill + ' resolved to ' + entry.resolvedModel + ', expected a Sonnet model');
  });
  const server = createApp();
  server.listen(PORT, () => {
    const gheMode = !!process.env.GITHUB_API_BASE_URL;
    const startTs = new Date().toISOString();
    console.log(`[${startTs}] Web UI server listening on port ${PORT}`);
    console.log(`[${startTs}] GitHub hostname: ${process.env.GITHUB_API_BASE_URL || 'github.com'} (Enterprise mode: ${gheMode})`);
    if (process.env.WUCE_ENABLE_THINKING === '1') {
      const budget = process.env.WUCE_THINKING_BUDGET_TOKENS || '10000';
      console.log(`[${startTs}] Extended thinking: ENABLED (budget_tokens=${budget}, WUCE_ENABLE_THINKING=1)`);
    }
  });
}

module.exports = {
  createApp,
  handleUnhandledRejection,
  wireErrorCapture,
  router,
  // dss-s1: exported for direct unit testing of the gate logic itself
  _isTestEndpointAllowed,
  _testEndpointBypassSecretConfigured,
  _testEndpointBypassHeaderMatches,
  TEST_ENDPOINT_BYPASS_HEADER_NAME
};
