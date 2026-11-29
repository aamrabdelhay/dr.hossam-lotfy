'use client';
import { useCallback, useEffect, useState } from 'react';

type Status = { local: boolean; ready: boolean; docCount?: number; datasetDate?: string };
type OfficeCase = { id: string; name: string; number: string; clientName: string | null; caseType: string | null; court: string | null; year: string | null };
type Result = { id: number; title: string; collection: string; source: string; snippet: string };
type SearchResponse = { results?: Result[]; tokens?: string[]; datasetDate?: string; effectiveQuery?: string; removedCount?: number; error?: string };

const box = 'rounded-lg border border-navy-200 bg-white px-3 py-2 text-sm';

function markSnippet(snippet: string, tokens: string[]) {
  if (!tokens.length) return snippet;
  const parts = snippet.split(/(\s+)/);
  return parts.map((part, i) => {
    if (/^\s*$/.test(part)) return part;
    const norm = part
      .replace(/[ً-ْٰـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه');
    const stripped = norm.replace(/^ال/, '').replace(/[^\p{L}\p{N}]+/gu, '');
    const hit = tokens.some((t) => stripped === t || stripped.includes(t));
    return hit ? <mark key={i} className="rounded bg-gold-200 px-0.5 text-navy-950">{part}</mark> : part;
  });
}

/** Experimental Egyptian-law research. Fully local search: no query leaves the office server and nothing is logged. */
export function LegalResearchPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [resp, setResp] = useState<SearchResponse | null>(null);
  const [cases, setCases] = useState<OfficeCase[] | null>(null);
  const [picked, setPicked] = useState<OfficeCase | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    fetch('/api/legal-research').then((r) => r.json()).then(setStatus).catch(() => setStatus({ local: true, ready: false }));
  }, []);

  const loadCases = useCallback(async () => {
    if (cases) return;
    const r = await fetch('/api/legal-research/office-cases');
    setCases(r.ok ? (await r.json()).cases : []);
  }, [cases]);

  async function search() {
    if (q.trim().length < 2 || busy) return;
    setBusy(true);
    const r = await fetch('/api/legal-research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: q }) });
    setResp(await r.json().catch(() => ({ error: 'تعذر البحث' })));
    setBusy(false);
  }

  function pickCase(c: OfficeCase) {
    setPicked(c);
    setShowPicker(false);
    if (c.caseType) setQ(c.caseType);
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-4 px-4 py-6 text-xs" dir="rtl">
      <section className="rounded-2xl border border-navy-100 bg-white p-4">
        <div className="mb-1 flex items-center gap-2">
          <h1 className="text-base font-extrabold text-navy-950">البحث في القانون المصري</h1>
          <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-extrabold text-gold-800">تجريبي</span>
        </div>
        <p className="mb-3 text-navy-400">
          مكتبة القانون المصري المفتوحة (lexifina/egypt-law) محفوظة على سيرفر المكتب.
          {status?.ready ? ` ${status.docCount?.toLocaleString('ar-EG')} نص، محدثة حتى ${status.datasetDate}.` : ''}
        </p>

        <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
          البحث محلي بالكامل: لا يخرج أي نص تكتبه خارج سيرفر المكتب، ولا يتصل بأي خدمة خارجية، ولا يتم تسجيل ما تبحث عنه.
        </div>
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
          تغطية غير مكتملة: الدستور و149 قانون (نسخ غير رسمية) وأحكام المحكمة الدستورية العليا والنقض والجريدة الرسمية (2022–2026).
          القوانين الكبيرة (المدني والعقوبات) موجودة من خلال قوانين تعديلها فقط. راجع النص الرسمي في الجريدة الرسمية قبل الاعتماد على أي نتيجة.
        </div>

        <div className="mb-3">
          <button type="button" onClick={() => { setShowPicker((v) => !v); void loadCases(); }} className="rounded-lg border border-navy-200 bg-ivory-50 px-3 py-2 font-bold text-navy-700">
            اربط بقضية من المكتب (اختياري)
          </button>
          {picked && (
            <span className="ms-2 inline-flex items-center gap-2 rounded-full bg-navy-50 px-3 py-1 font-bold text-navy-800">
              {picked.name} — {picked.number}
              <button type="button" aria-label="إلغاء الربط" onClick={() => setPicked(null)} className="text-red-600">×</button>
            </span>
          )}
          {showPicker && (
            <ul className="mt-2 max-h-56 divide-y divide-navy-100 overflow-y-auto rounded-xl border border-navy-100">
              {(cases ?? []).map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => pickCase(c)} className="block w-full px-3 py-2 text-start hover:bg-ivory-50">
                    <b>{c.name}</b> · {c.number}
                    {c.clientName ? <span className="text-navy-400"> · {c.clientName}</span> : null}
                    {c.caseType ? <span className="block text-navy-400">{c.caseType}{c.court ? ` — ${c.court}` : ''}{c.year ? ` — ${c.year}` : ''}</span> : null}
                  </button>
                </li>
              ))}
              {cases && cases.length === 0 && <li className="px-3 py-2 text-navy-400">لا توجد قضايا.</li>}
            </ul>
          )}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void search(); }} className="flex gap-2">
          <input aria-label="موضوع البحث" placeholder="اكتب موضوعاً قانونياً، مثال: الإضراب" value={q} onChange={(e) => setQ(e.target.value)} className={box + ' min-w-0 flex-1'} />
          <button type="submit" disabled={busy || q.trim().length < 2} className="rounded-lg bg-navy-950 px-4 py-2 font-extrabold text-white disabled:opacity-40">{busy ? 'جاري البحث…' : 'بحث'}</button>
        </form>

        {resp?.removedCount && resp.removedCount > 0 && (
          <p className="mt-2 rounded-lg bg-navy-50 px-3 py-2 text-navy-700">
            اتشالت تلقائياً من البحث: {resp.removedCount.toLocaleString('ar-EG')} من بيانات التعريف والأرقام
            {resp.effectiveQuery ? <> — البحث الفعلي: «{resp.effectiveQuery}»</> : null}
          </p>
        )}
        {resp?.error && <p role="status" className="mt-2 font-bold text-red-700">{resp.error}</p>}
      </section>

      {resp?.results && (
        <section className="rounded-2xl border border-navy-100 bg-white p-4">
          <h2 className="mb-2 text-sm font-extrabold text-navy-950">النتائج ({resp.results.length.toLocaleString('ar-EG')})</h2>
          {resp.results.length === 0 ? (
            <p className="text-navy-400">لا توجد نتائج. جرّب مصطلحاً أعم.</p>
          ) : (
            <ul className="divide-y divide-navy-100">
              {resp.results.map((r) => (
                <li key={r.id} className="py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <b dir="auto">{r.title}</b>
                    <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-bold text-navy-600">{r.collection}</span>
                  </div>
                  <p className="mt-1 leading-6 text-navy-700" dir="auto">{markSnippet(r.snippet, resp.tokens ?? [])}</p>
                  <p className="mt-1 text-[10px] text-navy-400">{r.source} — المجموعة محدثة حتى {resp.datasetDate}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {status && !status.ready && (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
          فهرس البحث غير مبني على هذا السيرفر. على الجهاز المشغّل للموقع: <code dir="ltr">npm run legal:sync</code> ثم أعد تحميل الصفحة.
        </section>
      )}
    </div>
  );
}
