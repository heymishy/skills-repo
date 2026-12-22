'use strict';
// pipeline-state-loader.js -- sarm-s1: one shared, read-only way to look at the pipeline state
// file together with the archive file.
//
//   loadActive(repoRoot)            the parsed active file, as a direct read returns it
//   loadMerged(repoRoot)            active plus archive through mergeState; a deep copy
//   findFeature(repoRoot, slugOrId) { feature, archived } or null; the archive is read on a miss only
//   findStory(repoRoot, idOrSlug)   { feature, story, archived } or null; flat and epic-nested stories
//
// A missing, empty or malformed archive file is a lookup miss, never an error. Nothing is written.
// Each function takes an optional last argument { readFile } so a caller (or a test) can count reads.

const fs = require('fs');
const path = require('path');
const { mergeState } = require('../archive-completed-features');

const ACTIVE_REL = path.join('.github', 'pipeline-state.json');
const ARCHIVE_REL = path.join('.github', 'pipeline-state-archive.json');

function reader(opts) {
  return (opts && typeof opts.readFile === 'function') ? opts.readFile : fs.readFileSync;
}

function loadActive(repoRoot, opts) {
  return JSON.parse(reader(opts)(path.join(repoRoot, ACTIVE_REL), 'utf8'));
}

function loadArchive(repoRoot, opts) {
  try {
    const data = JSON.parse(reader(opts)(path.join(repoRoot, ARCHIVE_REL), 'utf8'));
    return (data && typeof data === 'object' && Array.isArray(data.features)) ? data : null;
  } catch (_) {
    return null;
  }
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function mergeWith(active, archive) {
  if (!archive) return copy(active);
  try {
    return copy(mergeState(active, archive));
  } catch (_) {
    // a bad archive entry (for example a null feature) is a miss, never an error and never leaks file text
    return copy(active);
  }
}

function loadMerged(repoRoot, opts) {
  return mergeWith(loadActive(repoRoot, opts), loadArchive(repoRoot, opts));
}

function featureMatches(feature, key) {
  return !!feature && (feature.slug === key || feature.id === key);
}

function storiesOf(feature) {
  const flat = Array.isArray(feature.stories) ? feature.stories : [];
  const nested = Array.isArray(feature.epics)
    ? feature.epics.reduce((acc, e) => acc.concat(e && Array.isArray(e.stories) ? e.stories : []), [])
    : [];
  return flat.concat(nested).filter(s => s && typeof s === 'object');
}

function storyMatches(story, key) {
  return story.id === key || story.slug === key;
}

function findFeature(repoRoot, slugOrId, opts) {
  const active = loadActive(repoRoot, opts);
  const hit = (active.features || []).find(f => featureMatches(f, slugOrId));
  if (hit) return { feature: copy(hit), archived: false };
  const archive = loadArchive(repoRoot, opts);
  if (!archive) return null;
  const activeFeatureSlugs = new Set((active.features || []).map(f => f.slug));
  const merged = mergeWith(active, archive);
  const found = (merged.features || []).find(f => featureMatches(f, slugOrId));
  return found ? { feature: found, archived: !activeFeatureSlugs.has(found.slug) } : null;
}

function searchStory(features, key) {
  for (const feature of features || []) {
    const story = storiesOf(feature).find(s => storyMatches(s, key));
    if (story) return { feature, story };
  }
  return null;
}

function findStory(repoRoot, storyIdOrSlug, opts) {
  const active = loadActive(repoRoot, opts);
  const hit = searchStory(active.features, storyIdOrSlug);
  if (hit) return { feature: copy(hit.feature), story: copy(hit.story), archived: false };
  const archive = loadArchive(repoRoot, opts);
  if (!archive) return null;
  const activeFeatureSlugs = new Set((active.features || []).map(f => f.slug));
  const merged = mergeWith(active, archive);
  const found = searchStory(merged.features, storyIdOrSlug);
  if (!found) return null;
  return {
    feature: found.feature,
    story: found.story,
    archived: found.story.archived === true || !activeFeatureSlugs.has(found.feature.slug)
  };
}

module.exports = { loadActive, loadMerged, findFeature, findStory };
