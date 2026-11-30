import { REPO_JSON_URL, IGNORED_PLUGIN_INTERNAL_NAMES } from '../config.js';
import { groupRepoSlug } from '../lib/repo-url.mjs';
import { el, mount } from './dom.js';
import { renderTopBar } from './dashboard/topbar.js';
import { renderHeroStats } from './dashboard/stats.js';
import { renderTrends, mountTrends } from './dashboard/trends.js';
import { renderPluginTable } from './dashboard/table.js';
import { renderBanner, renderEmptyState, renderSchemaError } from './dashboard/errors.js';

const app = document.getElementById('app');

const IGNORED_SET = new Set(IGNORED_PLUGIN_INTERNAL_NAMES ?? []);

function filterPlugins(snap) {
  if (!snap || !Array.isArray(snap.plugins) || IGNORED_SET.size === 0) return snap;
  return { ...snap, plugins: snap.plugins.filter((p) => !IGNORED_SET.has(p.internalName)) };
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// Detects "owner/repo" of the repo currently serving the dashboard. Returns null
// off github.io.
function dashboardHostSlug() {
  const host = window.location.host;
  if (!host.endsWith('.github.io')) return null;
  const owner = host.replace('.github.io', '');
  const repo = window.location.pathname.split('/').filter(Boolean)[0] ?? 'LighthouseTerror';
  return `${owner}/${repo}`;
}

function actionsUrl() {
  const slug = dashboardHostSlug() ?? groupRepoSlug(REPO_JSON_URL);
  return `https://github.com/${slug}/actions`;
}

// The Pages deploy publishes the data branch under api/; local dev serves the
// working copy's gitignored data/ folder.
const DATA_BASE = window.location.host.endsWith('.github.io') ? './api/' : './data/';

async function loadLatest() {
  return fetchJson(`${DATA_BASE}latest.json`);
}

async function loadHistory() {
  return fetchJson(`${DATA_BASE}history-90d.json`);
}

function renderFooter(snap) {
  return el('div', { class: 'foot' },
    el('div', null,
      'snapshot ',
      el('span', { class: 'mono' }, snap.snapshotAt),
      ' · refreshes every ',
      el('span', { class: 'mono' }, '1h'),
    ),
    el('div', null,
      'source ',
      el('span', { class: 'mono' }, snap.source.repoJsonUrl),
    ),
  );
}

function render(snap, history) {
  if (snap.schema !== 1) {
    mount(app, renderSchemaError(snap.schema));
    return;
  }
  const children = [
    renderTopBar(snap),
    renderBanner(snap),
    renderHeroStats(snap, history),
    renderTrends(history),
    renderPluginTable(snap),
    renderFooter(snap),
  ].filter(Boolean);
  mount(app, ...children);
  mountTrends(history);
}

async function main() {
  let snap;
  try {
    snap = await loadLatest();
  } catch (err) {
    if (err.status === 404) {
      mount(app, renderEmptyState(REPO_JSON_URL, actionsUrl()));
      return;
    }
    mount(app, el('div', { class: 'empty' },
      el('h3', null, 'Failed to load snapshot'),
      el('p', { class: 'mono' }, err.message ?? String(err)),
    ));
    return;
  }
  const history = await loadHistory().catch(() => []);
  render(filterPlugins(snap), history.map(filterPlugins));
}

main();
