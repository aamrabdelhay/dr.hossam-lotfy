import { handle, json, user } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { filterAccessibleCases } from '@/lib/case-file-access';

/**
 * Case picker data for the legal research page. Fully internal: lists the
 * office's own cases so a lawyer can fill the search with the case's legal
 * topic (type/court), not with names. Never contacts the law dataset.
 */



function caseMeta(description: string | null): { caseType: string | null; court: string | null; year: string | null } {
  const m = description?.match(/^__ARCHIVED_CASE_META__(\{[\s\S]*?\})(?:\n|$)/);
  if (!m) return { caseType: null, court: null, year: null };
  try {
    const meta = JSON.parse(m[1]) as Record<string, unknown>;
    const pick = (k: string) => (typeof meta[k] === 'string' && (meta[k] as string).trim() ? (meta[k] as string).trim() : null);
    return { caseType: pick('caseType'), court: pick('court'), year: pick('year') };
  } catch {
    return { caseType: null, court: null, year: null };
  }
}

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const session = await user();
  if (!session) return json({ error: 'يجب تسجيل الدخول' }, { status: 401 });
  const cases = await prisma.caseRecord.findMany({ orderBy: { id: 'desc' }, take: 200 });
  const visible = await filterAccessibleCases(session, cases);
  return json({
    cases: visible.map((c) => ({
      id: c.id,
      name: c.name,
      number: c.number,
      clientName: session.role === 'admin' ? c.clientName : null,
      ...caseMeta(c.description),
    })),
  });
});
