// Goose Jetty Ledger: hands in four quote posts for the daily boost bounty.
// The program validates POSTS.json (1-4 distinct x.com status URLs from one
// handle) and copies it, plus a small deterministic summary (ids sorted
// numerically), to the output
// directory. It uses only the Node standard library and no network.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const raw = readFileSync(join(botDir, 'POSTS.json'), 'utf8');
const parsed = JSON.parse(raw) as { posts?: unknown };
if (!Array.isArray(parsed.posts) || parsed.posts.length < 1 || parsed.posts.length > 4) {
  throw new Error('POSTS.json must list between 1 and 4 posts');
}

const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]+)\/status\/(\d+)$/;
const handles = new Set<string>();
const ids = new Set<string>();
for (const post of parsed.posts) {
  if (typeof post !== 'string') throw new Error('every post must be a URL string');
  const match = pattern.exec(post);
  if (!match) throw new Error(`not an x.com status URL: ${post}`);
  handles.add(match[1].toLowerCase());
  ids.add(match[2]);
}
if (handles.size !== 1) throw new Error('all posts must come from one X account');
if (ids.size !== parsed.posts.length) throw new Error('posts must be distinct');

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'POSTS.json'), raw.endsWith('\n') ? raw : raw + '\n');
const summary = {
  handle: [...handles][0],
  count: parsed.posts.length,
  ids: [...ids].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1)),
};
writeFileSync(join(outputDir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`goose-jetty-ledger: ${summary.count} posts from @${summary.handle}`);
