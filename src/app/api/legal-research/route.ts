import { z } from 'zod';
import { handle, json, readJson, user } from '@/lib/api';
import { LegalIndexMissing, legalIndexStatus, searchLocalLaw } from '@/lib/legal-search';
import { redactSensitiveQuery } from '@/lib/legal-research-privacy';

/**
 * Legal research over the LOCAL index of the open Egyptian law record.
 * Search runs entirely on this server: nothing is proxied to any third party,
 * and the query text is never logged or stored. Identifiers are still stripped
 * first as a safety net (see src/lib/legal-research-privacy.ts).
 */

const searchSchema = z.object({ query: z.string().min(1).max(500) });

export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const session = await user();
  if (!session) return json({ error: 'يجب تسجيل الدخول' }, { status: 401 });
  return json({ local: true, ...legalIndexStatus() });
});

export const POST = handle(async (req: Request) => {
  const session = await user();
  if (!session) return json({ error: 'يجب تسجيل الدخول' }, { status: 401 });
  const { query } = await readJson(req, searchSchema);
  let redaction;
  try {
    redaction = await redactSensitiveQuery(query);
  } catch {
    return json({ error: 'تعذر تأمين البحث حالياً، حاول بعد قليل' }, { status: 503 });
  }
  if (!redaction.cleaned.trim()) {
    return json({ error: 'اتشالت الأسماء والأرقام ومفضلش مصطلح قانوني — اكتب موضوع البحث', removedCount: redaction.removedCount }, { status: 400 });
  }
  try {
    const result = searchLocalLaw(redaction.cleaned);
    return json({ local: true, effectiveQuery: redaction.cleaned, removedCount: redaction.removedCount, ...result });
  } catch (e) {
    if (e instanceof LegalIndexMissing) {
      return json({ error: 'فهرس البحث المحلي غير مبني على هذا السيرفر بعد — شغّل npm run legal:sync ثم أعد المحاولة' }, { status: 503 });
    }
    throw e;
  }
});
