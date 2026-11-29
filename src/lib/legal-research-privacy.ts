import 'server-only';
import { prisma } from './prisma';
import { normalizeLegal } from './legal-search';

/**
 * Redaction safety net for legal research. Even though search is fully local
 * (nothing leaves the server), known identifiers (client names, case parties,
 * case numbers) are stripped from every query before it is processed, so the
 * search stays on legal topics and no identifier is ever echoed back, logged,
 * or — if an external source is ever re-enabled — sent anywhere. If the office
 * database cannot be read to load the identifiers, the caller must refuse the
 * search rather than risk leaking.
 */


const TTL_MS = 5 * 60 * 1000;

let cache: { at: number; sets: string[][] } | null = null;

async function identifierSets(): Promise<string[][]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.sets;
  const names = new Set<string>();
  const clients = await prisma.$queryRawUnsafe<Array<{ name: string | null }>>(
    `SELECT "name" FROM "clients" LIMIT 5000`,
  );
  for (const c of clients) if (c.name && c.name.trim().length > 1) names.add(c.name.trim());
  const cases = await prisma.caseRecord.findMany({ select: { clientName: true, description: true }, take: 5000 });
  for (const c of cases) {
    if (c.clientName && c.clientName.trim().length > 1) names.add(c.clientName.trim());
    const m = c.description?.match(/^__ARCHIVED_CASE_META__(\{[\s\S]*?\})(?:\n|$)/);
    if (m) {
      try {
        const meta = JSON.parse(m[1]) as Record<string, unknown>;
        for (const key of ['plaintiff', 'defendant', 'responsibleLawyer']) {
          const v = meta[key];
          if (typeof v === 'string' && v.trim().length > 1) names.add(v.trim());
        }
      } catch { /* malformed meta: skip this row, other identifiers still apply */ }
    }
  }
  const sets = [...names]
    .map((n) => n.split(/\s+/).filter(Boolean))
    .filter((parts) => parts.length > 0)
    .sort((a, b) => b.length - a.length);
  cache = { at: Date.now(), sets };
  return sets;
}

function isCaseNumberToken(token: string): boolean {
  const digits = normalizeLegal(token);
  if (/^\d{3,}$/.test(digits)) return true;
  if (/^\d{1,5}\/\d{2,4}$/.test(digits)) return true;
  return (digits.match(/\d/g) || []).length >= 3;
}

export type Redaction = { cleaned: string; removedCount: number };

export async function redactSensitiveQuery(query: string): Promise<Redaction> {
  const sets = await identifierSets(); // throws if the office DB is unreadable
  const tokens = query.split(/\s+/).filter(Boolean);
  const keep = new Array<boolean>(tokens.length).fill(true);
  let removedCount = 0;
  const norm = tokens.map((t) => normalizeLegal(t).replace(/[^\p{L}\p{N}]+/gu, ''));
  for (const parts of sets) {
    const np = parts.map((p) => normalizeLegal(p).replace(/[^\p{L}\p{N}]+/gu, '')).filter(Boolean);
    if (!np.length) continue;
    for (let i = 0; i + np.length <= tokens.length; i++) {
      if (np.every((p, j) => keep[i + j] && norm[i + j] === p)) {
        for (let j = 0; j < np.length; j++) keep[i + j] = false;
        removedCount += 1;
        i += np.length - 1;
      }
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    if (keep[i] && isCaseNumberToken(tokens[i])) { keep[i] = false; removedCount += 1; }
  }
  return { cleaned: tokens.filter((_, i) => keep[i]).join(' '), removedCount };
}
