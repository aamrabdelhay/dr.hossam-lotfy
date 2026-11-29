import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Local full-text search over the open Egyptian law record (lexifina/egypt-law).
 * The index is built on this server by scripts/legal-sync.mjs. Every search is
 * answered from local files only: no query text ever leaves the server, no
 * third party is called, and nothing about the query is logged.
 */

const DIAC = /[ً-ْٰـ]/g;
export function normalizeLegal(s: string): string {
  return s
    .replace(DIAC, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
    .replace(/[0-9٠-٩۰-۹]/g, (d) => { const i = '0123456789٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d); return String(i % 10); });
}
const STOP = new Set(('في من علي الي الى عن ان هذا هذه ذلك التي الذي او ثم قد لا لم لن كل بعد قبل عند ما هو هي هم كان كانت يكون تكون مع ضد بين تحت فوق اي ايضا كما ليس حيث هنا هناك له لها لهم بان لان اذ اذا و يا الا لقد غير مثل حتي منذ نحو حين عبر خلال دون لدي لدى بينما بينهما'.split(' ')));
export function legalTokens(text: string): string[] {
  const out: string[] = [];
  for (const raw of normalizeLegal(text).split(/[^\p{L}\p{N}_]+/u)) {
    let w = raw;
    if (w.length < 2) continue;
    if (w.startsWith('ال') && w.length > 4) w = w.slice(2);
    if (w.length < 2 || STOP.has(w)) continue;
    out.push(w);
  }
  return out;
}

export class LegalIndexMissing extends Error { constructor() { super('legal index is not built'); } }

type DocMeta = { c: string; t: string; s: string; l: string; k: number; i: number; n?: number };
type Meta = { builtAt: string; repo: string; repoSha: string; repoDate: string; docCount: number; collections: Array<{ id: string; label: string; source: string; sourceStatus: string }>; docs: DocMeta[] };
type Loaded = { meta: Meta; tokens: string[]; postingsIndex: Buffer; postings: Buffer; chunkCache: Map<number, string[]> };

const g = globalThis as unknown as { __legalIndex?: Loaded | null };
function indexDir(): string { return path.join(process.cwd(), 'data', 'legal-index', 'egypt'); }

function load(): Loaded {
  if (g.__legalIndex) return g.__legalIndex;
  const dir = indexDir();
  const binPath = path.join(dir, 'index.bin');
  const metaPath = path.join(dir, 'meta.json');
  if (!fs.existsSync(binPath) || !fs.existsSync(metaPath)) throw new LegalIndexMissing();
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Meta;
  const bin = fs.readFileSync(binPath);
  if (bin.toString('ascii', 0, 4) !== 'LIDX' || bin.readUInt8(4) !== 1) throw new LegalIndexMissing();
  const tokenCount = bin.readUInt32LE(9);
  const dictBytes = bin.readUInt32LE(13);
  const tokens = bin.toString('utf8', 17, 17 + dictBytes).split('\0');
  const postingsIndex = bin.subarray(17 + dictBytes, 17 + dictBytes + tokenCount * 8);
  const postings = bin.subarray(17 + dictBytes + tokenCount * 8);
  g.__legalIndex = { meta, tokens, postingsIndex, postings, chunkCache: new Map() };
  return g.__legalIndex;
}

function readVarint(buf: Buffer, pos: number): [number, number] {
  let x = 0, shift = 0, p = pos;
  for (;;) { const b = buf[p++]; x |= (b & 0x7f) << shift; if (!(b & 0x80)) break; shift += 7; }
  return [x >>> 0, p];
}

function tokenIndex(li: Loaded, token: string): number {
  let lo = 0, hi = li.tokens.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const cmp = li.tokens[mid] < token ? -1 : li.tokens[mid] > token ? 1 : 0;
    if (cmp === 0) return mid;
    if (cmp < 0) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}

function postingsFor(li: Loaded, idx: number): Map<number, number> {
  const off = li.postingsIndex.readUInt32LE(idx * 8);
  const out = new Map<number, number>();
  let pos = off, doc = 0;
  const [df, after] = readVarint(li.postings, pos); pos = after;
  for (let i = 0; i < df; i++) {
    const [delta, p1] = readVarint(li.postings, pos); pos = p1;
    const [tf, p2] = readVarint(li.postings, pos); pos = p2;
    doc += delta;
    out.set(doc, tf);
  }
  return out;
}

function chunk(li: Loaded, k: number): string[] {
  const hit = li.chunkCache.get(k);
  if (hit) return hit;
  const file = path.join(indexDir(), 'texts', `chunk-${String(k).padStart(3, '0')}.json.gz`);
  const texts = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as string[];
  if (li.chunkCache.size >= 12) li.chunkCache.delete(li.chunkCache.keys().next().value!);
  li.chunkCache.set(k, texts);
  return texts;
}

function snippet(li: Loaded, docId: number, queryTokens: Set<string>): string {
  const d = li.meta.docs[docId];
  const text = chunk(li, d.k)[d.i] || '';
  const words = text.split(/(\s+)/);
  let pos = 0, hitAt = -1;
  for (const w of words) {
    if (/^\s+$/.test(w)) { pos += w.length; continue; }
    const toks = legalTokens(w);
    if (toks.some((t) => queryTokens.has(t))) { hitAt = pos; break; }
    pos += w.length;
  }
  const start = hitAt < 0 ? 0 : Math.max(0, hitAt - 120);
  const end = hitAt < 0 ? Math.min(text.length, 320) : Math.min(text.length, hitAt + 320);
  const clean = text.slice(start, end).replace(/(^|\n)#+\s*/g, '$1').trim();
  return `${start > 0 ? '…' : ''}${clean}${end < text.length ? '…' : ''}`;
}

export type LegalResult = { id: number; title: string; collection: string; source: string; snippet: string };

export function legalIndexStatus(): { ready: boolean; docCount?: number; datasetDate?: string; collections?: Meta['collections'] } {
  try {
    const li = load();
    return { ready: true, docCount: li.meta.docCount, datasetDate: li.meta.repoDate, collections: li.meta.collections };
  } catch {
    return { ready: false };
  }
}

export function searchLocalLaw(query: string, limit = 20): { results: LegalResult[]; tokens: string[]; datasetDate: string } {
  const li = load();
  const tokens = [...new Set(legalTokens(query))].slice(0, 12);
  if (!tokens.length) return { results: [], tokens: [], datasetDate: li.meta.repoDate };
  const n = li.meta.docCount;
  const scores = new Map<number, { score: number; matched: number }>();
  for (const t of tokens) {
    const idx = tokenIndex(li, t);
    if (idx < 0) continue;
    const posts = postingsFor(li, idx);
    const idf = Math.log(1 + n / posts.size);
    for (const [docId, tf] of posts) {
      const d = li.meta.docs[docId];
      const dl = d.n && d.n > 0 ? d.n : 400;
      let s = (Math.min(tf, 10) / (1 + dl / 400)) * idf;
      if (legalTokens(d.t).includes(t)) s += 4 * idf;
      const cur = scores.get(docId);
      if (cur) { cur.score += s; cur.matched += 1; } else scores.set(docId, { score: s, matched: 1 });
    }
  }
  const ranked = [...scores.entries()]
    .map(([id, v]) => ({ id, score: v.score * (1 + 0.5 * (v.matched - 1)), matched: v.matched }))
    .sort((a, b) => (b.matched - a.matched) || (b.score - a.score))
    .slice(0, limit);
  const qset = new Set(tokens);
  const sourceByColl = new Map(li.meta.collections.map((c) => [c.id, c.source]));
  const results = ranked.map((r) => {
    const d = li.meta.docs[r.id];
    return { id: r.id, title: d.t, collection: d.l, source: sourceByColl.get(d.c) ?? d.s, snippet: snippet(li, r.id, qset) };
  });
  return { results, tokens, datasetDate: li.meta.repoDate };
}
