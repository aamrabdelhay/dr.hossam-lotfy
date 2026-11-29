/**
 * legal-sync: downloads the open Egyptian law record (lexifina/egypt-law, CC0 tools)
 * and builds a LOCAL full-text search index under data/legal-index/egypt/.
 *
 * After this runs, /legal-research searches fully on this server: no query ever
 * leaves the system and no third party is contacted at search time. This script
 * is the ONLY step that talks to the outside, and it only downloads the public
 * dataset (no office data is ever sent anywhere).
 *
 * Usage:
 *   node scripts/legal-sync.mjs [path-to-existing-egypt-law-clone]
 *
 * Re-run it (daily/weekly cron is fine) to refresh the texts. The folder
 * data/ is gitignored: each environment builds its own index.
 *
 * Removal: delete data/legal-index and this script. Nothing else is touched.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO_URL = 'https://github.com/lexifina/egypt-law.git';
const dataDir = path.join(root, 'data');
const repoDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(dataDir, 'egypt-law');
const outDir = path.join(dataDir, 'legal-index', 'egypt');

const COLLECTIONS = [
  { dir: 'دستور', id: 'constitution', label: 'دستور 2014 (المعدل 2019)', source: 'نص رسمي — الهيئة العامة للاستعلامات (SIS)', sourceStatus: 'official' },
  { dir: 'constitution', id: 'constitution-en', label: 'Constitution (English, SIS translation)', source: 'ترجمة إنجليزية غير رسمية (SIS)', sourceStatus: 'translation' },
  { dir: 'قوانين', id: 'laws', label: 'قوانين', source: 'نسخة غير رسمية (manshurat.org)', sourceStatus: 'unofficial' },
  { dir: 'أحكام', id: 'judgments', label: 'أحكام', source: 'نسخة ثانوية — التحقق من النص الرسمي مستمر', sourceStatus: 'secondary' },
  { dir: 'الجريدة-الرسمية', id: 'gazette', label: 'الجريدة الرسمية', source: 'صورة إلكترونية لا يُعتد بها عند التداول', sourceStatus: 'unofficial' },
  { dir: 'الوقائع-المصرية', id: 'waqai', label: 'الوقائع المصرية', source: 'صورة إلكترونية لا يُعتد بها عند التداول', sourceStatus: 'unofficial' },
];

// Same normalization as src/lib/legal-search.ts — keep the two in sync.
const DIAC = /[ً-ْٰـ]/g;
function normalize(s) {
  return s
    .replace(DIAC, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
    .replace(/[0-9٠-٩۰-۹]/g, (d) => { const i = '0123456789٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d); return String(i % 10); });
}
const STOP = new Set(('في من علي الي الى عن ان هذا هذه ذلك التي الذي او ثم قد لا لم لن كل بعد قبل عند ما هو هي هم كان كانت يكون تكون مع ضد بين تحت فوق اي ايضا كما ليس حيث هنا هناك له لها لهم بان لان اذ اذا و يا الا لقد غير مثل حتي منذ نحو حين عبر خلال دون لدي لدى بينما بينهما'.split(' ')));
function* tokensOf(text) {
  for (const raw of normalize(text).split(/[^\p{L}\p{N}_]+/u)) {
    let w = raw;
    if (w.length < 2) continue;
    if (w.startsWith('ال') && w.length > 4) w = w.slice(2);
    if (w.length < 2 || STOP.has(w)) continue;
    yield w;
  }
}

function ensureRepo() {
  if (process.argv[2]) { console.log(`[legal-sync] using existing clone: ${repoDir}`); return; }
  fs.mkdirSync(dataDir, { recursive: true });
  if (fs.existsSync(path.join(repoDir, '.git'))) {
    console.log('[legal-sync] updating existing clone…');
    execFileSync('git', ['-C', repoDir, 'pull', '--ff-only'], { stdio: 'inherit' });
  } else {
    console.log('[legal-sync] cloning egypt-law (public dataset, one-time ~35MB)…');
    execFileSync('git', ['clone', '--depth', '1', REPO_URL, repoDir], { stdio: 'inherit' });
  }
}

function docTitle(coll, rel, heading) {
  const parts = rel.split('/');
  const base = parts[parts.length - 1].replace(/\.md$/, '').replace(/-/g, ' ');
  if (coll.id === 'constitution') return heading || `الدستور — ${base.replace('art', 'مادة ')}`;
  if (coll.id === 'constitution-en') return heading || `Constitution — ${base}`;
  if (coll.id === 'laws') {
    const law = parts[2] ? parts[2].replace(/-/g, ' ') : '';
    const year = parts[1] || '';
    const art = base.startsWith('مادة') ? base : (base === 'ديباجة' ? 'الديباجة' : base);
    return `قانون ${law} لسنة ${year} — ${art}`.replace(/\s+/g, ' ').trim();
  }
  if (coll.id === 'judgments') {
    const court = (parts[1] || '').replace(/-/g, ' ');
    return `${court} — ${base}`.trim();
  }
  if (coll.id === 'gazette') return `الجريدة الرسمية — ${base} (${parts[1]})`;
  if (coll.id === 'waqai') return `الوقائع المصرية — ${base} (${parts[1]})`;
  return heading || base;
}

// varint helpers
function writeVarint(bufs, n) { let x = n >>> 0; const b = []; do { let v = x & 0x7f; x >>>= 7; if (x) v |= 0x80; b.push(v); } while (x); bufs.push(Buffer.from(b)); }

ensureRepo();
const sha = execFileSync('git', ['-C', repoDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const repoDate = execFileSync('git', ['-C', repoDir, 'log', '-1', '--format=%cs'], { encoding: 'utf8' }).trim();

const docs = []; // {c, t, s, l, k, i, n}
const texts = []; // flat, chunked on write
const termPostings = new Map(); // token -> Map<docId, tf>
let skipped = 0;
for (const coll of COLLECTIONS) {
  const dirPath = path.join(repoDir, coll.dir);
  if (!fs.existsSync(dirPath)) { console.log(`[legal-sync] missing folder ${coll.dir}, skipped`); continue; }
  const stack = [coll.dir];
  while (stack.length) {
    const rel = stack.pop();
    const abs = path.join(repoDir, rel);
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const er = path.join(rel, entry.name);
      if (entry.isDirectory()) { stack.push(er); continue; }
      if (!entry.name.endsWith('.md')) continue;
      let text;
      try { text = fs.readFileSync(path.join(abs, entry.name), 'utf8'); } catch { skipped++; continue; }
      text = text.trim();
      if (!text) { skipped++; continue; }
      const headingMatch = text.match(/^#\s+(.+)$/m);
      const heading = headingMatch ? headingMatch[1].trim() : null;
      const id = docs.length;
      docs.push({ c: coll.id, t: docTitle(coll, er, heading), s: coll.sourceStatus, l: coll.label, k: 0, i: 0, n: 0 });
      texts.push(text);
      const tf = new Map();
      for (const w of tokensOf(text)) tf.set(w, (tf.get(w) || 0) + 1);
      docs[id].n = [...tf.values()].reduce((a, b) => a + b, 0);
      for (const [w, n] of tf) {
        let p = termPostings.get(w);
        if (!p) { p = new Map(); termPostings.set(w, p); }
        p.set(id, n);
      }
    }
  }
}
console.log(`[legal-sync] docs: ${docs.length}, unique terms: ${termPostings.size}, skipped: ${skipped}`);

// assign docs to text chunks
const CHUNK = 150;
for (let id = 0; id < docs.length; id++) { docs[id].k = Math.floor(id / CHUNK); docs[id].i = id % CHUNK; }

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'texts'), { recursive: true });
for (let k = 0; k * CHUNK < texts.length; k++) {
  const slice = texts.slice(k * CHUNK, (k + 1) * CHUNK);
  fs.writeFileSync(path.join(outDir, 'texts', `chunk-${String(k).padStart(3, '0')}.json.gz`), zlib.gzipSync(JSON.stringify(slice), { level: 9 }));
}

// index.bin: magic(4) ver(1) docCount(u32) tokenCount(u32) dictBytes(u32) dict offsets+postingsIndex postings
const tokens = [...termPostings.keys()].sort();
const dictBuf = Buffer.from(tokens.join('\0'), 'utf8');
const header = Buffer.alloc(17);
header.write('LIDX', 0, 'ascii'); header.writeUInt8(1, 4);
header.writeUInt32LE(docs.length, 5); header.writeUInt32LE(tokens.length, 9); header.writeUInt32LE(dictBuf.length, 13);
const postingsChunks = [];
let offset = 0;
const postingsIndex = Buffer.alloc(tokens.length * 8);
for (let i = 0; i < tokens.length; i++) {
  const p = [...termPostings.get(tokens[i]).entries()].sort((a, b) => a[0] - b[0]);
  const bufs = [];
  writeVarint(bufs, p.length);
  let prev = 0;
  for (const [docId, tf] of p) { writeVarint(bufs, docId - prev); prev = docId; writeVarint(bufs, Math.min(tf, 65535)); }
  const buf = Buffer.concat(bufs);
  postingsIndex.writeUInt32LE(offset, i * 8); postingsIndex.writeUInt32LE(buf.length, i * 8 + 4);
  offset += buf.length;
  postingsChunks.push(buf);
}
fs.writeFileSync(path.join(outDir, 'index.bin'), Buffer.concat([header, dictBuf, postingsIndex, ...postingsChunks]));
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({
  builtAt: new Date().toISOString(), repo: REPO_URL, repoSha: sha, repoDate,
  docCount: docs.length, collections: COLLECTIONS.map(({ id, label, source, sourceStatus }) => ({ id, label, source, sourceStatus })),
  docs,
}));
const size = fs.readdirSync(outDir, { recursive: true }).reduce((a, f) => a + fs.statSync(path.join(outDir, String(f))).size, 0);
console.log(`[legal-sync] index written to ${path.relative(root, outDir)} (${(size / 1024 / 1024).toFixed(1)} MB), dataset date: ${repoDate}`);
