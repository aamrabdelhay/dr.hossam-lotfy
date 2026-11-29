'use client';
import * as React from 'react';
import { Check, X, ClipboardList, WalletCards, ListChecks } from 'lucide-react';

const groups = [
  { key: 'finance', title: 'طلبات الصرف المالي', types: ['FINANCE'], empty: 'لا توجد طلبات صرف مالي حاليًا.', icon: WalletCards },
  { key: 'tasks', title: 'طلبات المهام والتكليفات', types: ['TASK_CREATE', 'TASK_CREATE_SESSION', 'TASK_DELEGATE', 'TASK_EDIT', 'TASK_FOLLOWUP', 'TASK_COMPLETE_FOR_COLLEAGUE'], empty: 'لا توجد طلبات مهام أو تغيير تكليف حاليًا.', icon: ListChecks },
  { key: 'leave', title: 'طلبات الإجازات', types: ['LEAVE'], empty: 'لا توجد طلبات إجازة حاليًا.', icon: ClipboardList },
  { key: 'changes', title: 'طلبات التعديلات الأخرى', types: ['PROFILE_EDIT', 'CASE_EDIT', 'CLIENT_STATUS'], empty: 'لا توجد طلبات تعديل أخرى.', icon: ClipboardList },
  { key: 'delete', title: 'طلبات الحذف', types: ['DELETE'], empty: 'لا توجد طلبات حذف حاليًا.', icon: ClipboardList },
  { key: 'general', title: 'طلبات عامة', types: ['GENERAL'], empty: 'لا توجد طلبات عامة حاليًا.', icon: ClipboardList },
] as const;

const STATUS: Record<string, string> = { PENDING: 'بانتظار الموافقة', APPROVED: 'تمت الموافقة', REJECTED: 'مرفوض' };

function payloadOf(row: any) {
  if (row?.payload_json && typeof row.payload_json === 'object') return row.payload_json;
  if (typeof row?.payload_json === 'string') { try { return JSON.parse(row.payload_json); } catch { return {}; } }
  return {};
}

export function RequestGroupsClient() {
  const [data, setData] = React.useState<any[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const load = React.useCallback(async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/office', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'تعذر تحميل طلبات الموظفين');
      setData(Array.isArray(result.requests) ? result.requests : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل طلبات الموظفين');
    } finally { setBusy(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);
  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/admin/office/decision', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'فشل تسجيل القرار');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تسجيل القرار');
    } finally { setBusy(false); }
  };
  const pendingCount = data.filter((row) => row.status === 'PENDING').length;
  return (
    <section className="space-y-4" dir="rtl" aria-label="طلبات الموظفين">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy-950"><ClipboardList size={19} className="text-gold-600" />طلبات الموظفين وموافقات الإدارة العليا</h2>
          <p className="mt-1 text-xs text-navy-400">طلبات الصرف المالي والمهام والتكليفات والإجازات والتعديلات والحذف</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-gold-50 px-3 py-1.5 text-xs font-extrabold text-gold-800">{pendingCount} طلب معلّق</span>
          <button type="button" onClick={() => void load()} disabled={busy} className="rounded-xl border border-navy-200 bg-white px-3 py-2 text-xs font-bold text-navy-700 disabled:opacity-50">تحديث</button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">{error}</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {groups.map((group) => {
          const items = data.filter((row) => (group.types as readonly string[]).includes(String(row.type)));
          const pending = items.filter((row) => row.status === 'PENDING').length;
          const Icon = group.icon;
          return (
            <section key={group.key} className="rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-navy-900"><Icon size={16} className="text-gold-600" />{group.title}</h3>
                <span className="text-[11px] font-bold text-navy-400">{pending} معلّق · {items.length} إجمالي</span>
              </div>
              {!items.length ? <p className="rounded-xl bg-ivory-50 px-3 py-4 text-center text-xs text-navy-400">{group.empty}</p> : (
                <div className="space-y-2">
                  {items.map((row) => {
                    const payload = payloadOf(row);
                    const amount = payload.amount !== undefined && payload.amount !== null ? Number(payload.amount) : null;
                    const assignedCount = Array.isArray(payload.lawyerIds) ? payload.lawyerIds.length : 0;
                    return (
                      <article key={row.id} className="rounded-xl border border-navy-100 bg-ivory-50 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <b className="text-sm text-navy-900">{row.title}</b>
                            <p className="mt-1 text-[11px] text-navy-500">{row.requester_lawyer_name || row.requester_user_name || 'حساب'} · {new Date(row.created_at).toLocaleString('ar-EG')}</p>
                            {row.reason && <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-navy-700">{row.reason}</p>}
                            {amount !== null && Number.isFinite(amount) && <p className="mt-2 text-sm font-extrabold text-gold-700">{amount.toLocaleString('ar-EG')} جنيه</p>}
                            {group.key === 'tasks' && (
                              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-navy-500">
                                {payload.taskType && <span>نوع المهمة: {String(payload.taskType)}</span>}
                                {payload.scheduledDate && <span>التاريخ: {String(payload.scheduledDate)}</span>}
                                {payload.scheduledTime && <span>الوقت: {String(payload.scheduledTime)}</span>}
                                {assignedCount > 0 && <span>عدد الزملاء المحددين: {assignedCount}</span>}
                              </div>
                            )}
                            <span className="mt-2 inline-block rounded-full border border-navy-200 bg-white px-2.5 py-1 text-[10px] font-bold text-navy-600">{STATUS[row.status] || row.status || 'غير محدد'}</span>
                          </div>
                          {row.status === 'PENDING' && (
                            <div className="flex shrink-0 gap-2">
                              <button type="button" disabled={busy} onClick={() => void decide(row.id, 'APPROVED')} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white disabled:opacity-50"><Check size={14} />موافقة</button>
                              <button type="button" disabled={busy} onClick={() => void decide(row.id, 'REJECTED')} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-bold text-white disabled:opacity-50"><X size={14} />رفض</button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
