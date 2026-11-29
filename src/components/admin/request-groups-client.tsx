'use client';

import * as React from 'react';
import { Check, X, ClipboardList, RefreshCw } from 'lucide-react';

async function readApiJson(response: Response): Promise<any> {
  const body = await response.text();
  if (!body.trim()) {
    throw new Error(`الخادم لم يُرجع بيانات للطلب (HTTP ${response.status}). حدّث الصفحة وحاول مرة أخرى.`);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`الخادم أرسل ردًا غير صالح (HTTP ${response.status}). حاول مرة أخرى.`);
  }
}

const groups: [string, string[]][] = [
  ['طلبات الصرف المالي', ['FINANCE']],
  ['طلبات المهام والتكليفات', ['TASK_DELEGATE', 'TASK_CREATE', 'TASK_CREATE_SESSION', 'TASK_FOLLOWUP', 'TASK_COMPLETE_FOR_COLLEAGUE']],
  ['طلبات الإجازات', ['LEAVE']],
  ['طلبات التعديلات الأخرى', ['PROFILE_EDIT', 'TASK_EDIT', 'CASE_EDIT', 'CLIENT_STATUS']],
  ['طلبات الحذف', ['DELETE']],
  ['الطلبات العامة', ['GENERAL']],
];
const statusLabel: Record<string, string> = { PENDING: 'معلّق', APPROVED: 'تمت الموافقة', REJECTED: 'مرفوض' };

export function RequestGroupsClient({ branchId }: { branchId: string }) {
  const [data, setData] = React.useState<any[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [canDecideDelete, setCanDecideDelete] = React.useState(false);

  const load = React.useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/office?branchId=${encodeURIComponent(branchId)}`, { cache: 'no-store' });
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || 'تعذر تحميل طلبات هذا الفرع.');
      setData(Array.isArray(result.requests) ? result.requests : []);
      setCanDecideDelete(result.canDecideDelete === true);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحميل طلبات هذا الفرع.');
    } finally {
      setBusy(false);
    }
  }, [branchId]);

  React.useEffect(() => { void load(); }, [load]);

  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/office/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, decision }),
      });
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || 'فشل تسجيل القرار.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'فشل تسجيل القرار.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = data.filter((request) => request.status === 'PENDING').length;
  const knownTypes = new Set(groups.flatMap(([, types]) => types));

  return (
    <section className="space-y-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-950">
            <ClipboardList size={19} className="text-gold-600" />
            طلبات الموظفين وموافقات الإدارة العليا
          </h2>
          <p className="mt-1 text-xs font-medium text-navy-400">
            الطلبات المعروضة تخص هذا الفرع فقط، وتُتاح الموافقة وفق صلاحيات الإدارة المعينة له.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-navy-500">{pendingCount} معلّق · {data.length} إجمالي</span>
          <button type="button" onClick={() => void load()} disabled={busy} aria-label="تحديث الطلبات" className="rounded-xl border border-navy-200 bg-white p-2 text-navy-600 disabled:opacity-50">
            <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">{error}</div>}

      <div className="grid gap-4 xl:grid-cols-2">
        {groups.map(([label, types]) => {
          const items = data.filter((request) => types.includes(request.type) || (label === 'الطلبات العامة' && !knownTypes.has(request.type)));
          const pending = items.filter((request) => request.status === 'PENDING').length;
          return (
            <section key={label} className="rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-navy-900">{label}</h3>
                <span className="rounded-full bg-ivory-50 px-2.5 py-1 text-[10px] font-bold text-navy-500">{pending} معلّق · {items.length} إجمالي</span>
              </div>
              {items.length ? (
                <div className="space-y-2">
                  {items.map((request) => (
                    <article key={request.id} className="rounded-xl border border-navy-100 bg-ivory-50 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <b className="text-sm text-navy-900">{request.title}</b>
                          <div className="mt-1 text-[11px] text-navy-400">
                            {request.requester_lawyer_name || request.requester_user_name || 'حساب'} · {new Date(request.created_at).toLocaleString('ar-EG')}
                          </div>
                          {request.reason && <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-navy-600">{request.reason}</p>}
                          <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${request.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : request.status === 'REJECTED' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                            {statusLabel[request.status] || request.status}
                          </span>
                          {request.decision_note && <p className="mt-2 text-[11px] text-navy-500">ملاحظة القرار: {request.decision_note}</p>}
                        </div>
                        {request.status === 'PENDING' && (request.type !== 'DELETE' || canDecideDelete) && (
                          <div className="flex shrink-0 gap-2">
                            <button type="button" disabled={busy} onClick={() => void decide(request.id, 'APPROVED')} aria-label="موافقة" className="rounded-lg bg-emerald-600 p-2 text-white disabled:opacity-50"><Check size={14} /></button>
                            <button type="button" disabled={busy} onClick={() => void decide(request.id, 'REJECTED')} aria-label="رفض" className="rounded-lg bg-red-600 p-2 text-white disabled:opacity-50"><X size={14} /></button>
                          </div>
                        )}
                        {request.status === 'PENDING' && request.type === 'DELETE' && !canDecideDelete && <span className="shrink-0 text-[10px] font-bold text-navy-400">اعتماد الإدارة العليا</span>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-navy-200 p-5 text-center text-xs text-navy-400">لا توجد طلبات في هذا القسم.</div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
