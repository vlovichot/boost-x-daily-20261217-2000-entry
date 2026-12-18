// Goose Jetty Ledger — entry point for the daily boost bounty.
//
// The deliverable is a small, deterministic program: it reads POSTS.json
// from the bot directory, validates that it lists between one and four
// distinct x.com status URLs all belonging to a single handle, then
// copies the list into the output directory together with a compact
// summary (handle, count, and the post ids sorted numerically).
// Node standard library only; no network access, no dependencies.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface PostsFile {
  posts: string[];
}

function loadPosts(dir: string): string[] {
  const raw = readFileSync(join(dir, 'POSTS.json'), 'utf8');
  const parsed = JSON.parse(raw) as Partial<PostsFile>;
  if (!Array.isArray(parsed.posts)) {
    throw new Error('POSTS.json must contain a "posts" array');
  }
  if (parsed.posts.length < 1 || parsed.posts.length > 4) {
    throw new Error(`expected 1-4 posts, found ${parsed.posts.length}`);
  }
  return parsed.posts;
}

const STATUS_URL = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

function inspect(posts: string[]): { handle: string; ids: string[] } {
  const handles = new Set<string>();
  const ids = new Set<string>();
  for (const post of posts) {
    if (typeof post !== 'string') {
      throw new Error('every post entry must be a URL string');
    }
    const match = STATUS_URL.exec(post.trim());
    if (!match) {
      throw new Error(`not an x.com status URL: ${post}`);
    }
    handles.add(match[1].toLowerCase());
    if (ids.has(match[2])) {
      throw new Error(`duplicate post id: ${match[2]}`);
    }
    ids.add(match[2]);
  }
  if (handles.size !== 1) {
    throw new Error('all posts must come from one X account');
  }
  const sortedIds = [...ids].sort((a, b) => {
    const left = BigInt(a);
    const right = BigInt(b);
    return left < right ? -1 : left > right ? 1 : 0;
  });
  return { handle: [...handles][0], ids: sortedIds };
}

const posts = loadPosts(botDir).map((post) => post.trim());
const { handle, ids } = inspect(posts);

mkdirSync(outputDir, { recursive: true });
const normalised = JSON.stringify({ posts }, null, 2) + '\n';
writeFileSync(join(outputDir, 'POSTS.json'), normalised);

const summary = { handle, count: posts.length, ids };
writeFileSync(
  join(outputDir, 'summary.json'),
  JSON.stringify(summary, null, 2) + '\n',
);

console.log(`goose-jetty-ledger: ${summary.count} posts from @${handle}`);
