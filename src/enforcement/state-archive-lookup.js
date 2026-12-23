'use strict';
// state-archive-lookup.js -- sarm-s1: a small, self-contained story lookup that sees archived
// stories as well as active ones, for code under src/enforcement that must not depend on the
// scripts folder (the enforcement package can be copied without it).
//
//   findStory(repoRoot, idOrSlug)   -> { story, archived } or null
//   findFeature(repoRoot, slugOrId) -> { feature, archived } or null   (sarm-s2a)
//
// The active file is searched first; the archive file is read only when the active file has no
// match. A missing, empty, malformed or oddly shaped archive file, or an archive holding a bad
// entry, is a miss and never an error. Nothing is written. The search follows the same placement
// rule as mergeState in scripts/archive-completed-features.js (a feature already in the active file
// gets its archived stories from completedStories or stories; a feature that is only in the archive
// is taken whole); tests/check-sarm-s1-reader-merge.js compares this lookup with the shared loader
// that is built on mergeState, so the two cannot drift apart unnoticed.

const fs = require('fs');
const path = require('path');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function storiesOf(feature) {
  if (!feature || typeof feature !== 'object') return [];
  const flat = Array.isArray(feature.stories) ? feature.stories : [];
  const nested = Array.isArray(feature.epics)
    ? feature.epics.reduce((acc, e) => acc.concat(e && Array.isArray(e.stories) ? e.stories : []), [])
    : [];
  return flat.concat(nested).filter(s => s && typeof s === 'object');
}

function match(story, key) {
  return story.id === key || story.slug === key;
}

function copy(v) {
  return JSON.parse(JSON.stringify(v));
}

function findStory(repoRoot, storyIdOrSlug) {
  const active = readJson(path.join(repoRoot, '.github', 'pipeline-state.json'));
  const activeFeatures = Array.isArray(active.features) ? active.features : [];
  for (const feature of activeFeatures) {
    const hit = storiesOf(feature).find(s => match(s, storyIdOrSlug));
    if (hit) return { story: copy(hit), archived: false };
  }
  try {
    const archive = readJson(path.join(repoRoot, '.github', 'pipeline-state-archive.json'));
    if (!archive || typeof archive !== 'object' || !Array.isArray(archive.features)) return null;
    const activeSlugs = new Set(activeFeatures.filter(f => f && typeof f === 'object').map(f => f.slug));
    for (const arch of archive.features) {
      if (!arch || typeof arch !== 'object') continue;
      let candidates;
      let partial = true;
      if (arch.completedStories && activeSlugs.has(arch.slug)) candidates = Array.isArray(arch.completedStories) ? arch.completedStories : [];
      else if (arch.stories && activeSlugs.has(arch.slug)) candidates = Array.isArray(arch.stories) ? arch.stories : [];
      else if (!activeSlugs.has(arch.slug)) { candidates = storiesOf(arch); partial = false; }
      else candidates = [];
      const hit = candidates.filter(s => s && typeof s === 'object').find(s => match(s, storyIdOrSlug));
      if (hit) return { story: partial ? Object.assign(copy(hit), { archived: true }) : copy(hit), archived: true };
    }
  } catch (_) {
    return null;
  }
  return null;
}

function loadArchive(repoRoot) {
  try {
    const data = readJson(path.join(repoRoot, '.github', 'pipeline-state-archive.json'));
    return (data && typeof data === 'object' && Array.isArray(data.features)) ? data : null;
  } catch (_) {
    return null;
  }
}

// The placement rule of mergeState (scripts/archive-completed-features.js), applied to a copy of the
// active file: an archive entry for a feature that is still active puts its archived stories back
// (completedStories or stories, marked archived); an entry for a feature that is not active is
// taken whole and put first. A throwing entry makes the caller treat the archive as a miss.
function mergeArchive(activeData, archiveData) {
  const merged = copy(activeData);
  const activeSlugs = new Set((merged.features || []).map(f => f.slug));
  for (const arch of archiveData.features) {
    if (arch.completedStories && activeSlugs.has(arch.slug)) {
      const target = merged.features.find(f => f.slug === arch.slug);
      if (target) {
        const back = (arch.completedStories || []).map(s => Object.assign({}, s, { archived: true }));
        target.stories = [...back, ...(target.stories || [])];
      }
    } else if (arch.stories && activeSlugs.has(arch.slug)) {
      const target = merged.features.find(f => f.slug === arch.slug);
      if (target) {
        const back = arch.stories.map(s => Object.assign({}, s, { archived: true }));
        target.stories = [...back, ...(target.stories || [])];
      }
    } else if (!activeSlugs.has(arch.slug)) {
      merged.features.unshift(arch);
    }
  }
  return merged;
}

function featureMatches(feature, key) {
  return !!feature && (feature.slug === key || feature.id === key);
}

// A feature in the active file is returned as it is, without the archive file being read. Otherwise
// the archive is read once and the feature, if it is there, comes back from the merged view with
// archived true. A missing, empty, malformed or oddly shaped archive is a miss, never an error.
function findFeature(repoRoot, slugOrId) {
  const active = readJson(path.join(repoRoot, '.github', 'pipeline-state.json'));
  const hit = (active.features || []).find(f => featureMatches(f, slugOrId));
  if (hit) return { feature: copy(hit), archived: false };
  const archive = loadArchive(repoRoot);
  if (!archive) return null;
  const activeFeatureSlugs = new Set((active.features || []).map(f => f.slug));
  let merged;
  try {
    merged = copy(mergeArchive(active, archive));
  } catch (_) {
    merged = copy(active);
  }
  const found = (merged.features || []).find(f => featureMatches(f, slugOrId));
  return found ? { feature: found, archived: !activeFeatureSlugs.has(found.slug) } : null;
}

module.exports = { findStory, findFeature };
