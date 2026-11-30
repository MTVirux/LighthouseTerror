#!/usr/bin/env node
import { readdir, readFile, writeFile } from 'node:fs/promises';

const SNAP_RE = /^\d{4}-\d{2}-\d{2}\.json$/;
const RECENT_MS = 90 * 24 * 60 * 60 * 1000;

async function main() {
  let entries = [];
  try {
    entries = await readdir('data/snapshots');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const snapshots = entries.filter((n) => SNAP_RE.test(n)).sort();
  const out = { generatedAt: new Date().toISOString(), snapshots };
  await writeFile('data/history.json', JSON.stringify(out, null, 2) + '\n');
  console.log(`wrote data/history.json with ${snapshots.length} snapshots`);

  const cutoff = Date.now() - RECENT_MS;
  const recentNames = snapshots.filter((n) => Date.parse(n.replace('.json', 'T00:00:00Z')) >= cutoff);
  const recent = await Promise.all(
    recentNames.map(async (n) => JSON.parse(await readFile(`data/snapshots/${n}`, 'utf8'))),
  );
  await writeFile('data/history-90d.json', JSON.stringify(recent) + '\n');
  console.log(`wrote data/history-90d.json with ${recent.length} snapshots`);
}

main().catch((err) => { console.error(err); process.exit(1); });
