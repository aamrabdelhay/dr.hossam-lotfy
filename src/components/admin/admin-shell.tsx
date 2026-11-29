'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CalendarPlus,
  Briefcase,
  UserPlus,
  Landmark,
  Building2,
  Users,
  Activity,
  Bell,
  Pencil,
  Trash2,
  KeyRound,
  Copy,
  ImagePlus,
  CheckCheck,
  Users2,
  CalendarDays,
  FilePlus2,
  Archive,
  ShieldCheck,
  FolderTree,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import {Avatar, Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Tabs, Textarea} from '../ui';
import { cn } from '@/lib/cn';
import { PostCard } from '../post-card';
import { TaskCreator } from './task-creator';
import { LawyerForm } from './lawyer-form';
import { LocationForm, type AdminLocationRow } from './location-form';
import { UsersTab } from './users-tab';
import { RequestGroupsClient } from './request-groups-client';
import { DemoDataToggle } from './demo-data-toggle';
import { SessionEditForm } from '../session-edit-form';
import { ActivityTimeline } from '../activity-timeline';
import { StatusBadge, UrgencyBadge } from '../urgency';
import { toastSuccess, toastError } from '../toasts';
import { formatDay, formatTimeOfDay, formatDateTime } from '@/lib/dates';
import { TITLE_LABEL, LOCATION_TYPE_LABEL } from '@/lib/constants';
import type { TaskVM } from '@/lib/queries';
import type { NavLocation } from '@/lib/constants';

type LawyerRow = {
  id: string;
  slug: string;
  name: string;
  title: 'DOCTOR' | 'ADVOCATE';
  phone: string | null;
  email: string | null;
  googleEmail: string | null;
  approved: boolean;
  specialization: string | null;
  bio: string | null;
  position: string | null;
  photo: string | null;
  isPrincipal: boolean;
  active: boolean;
  upcoming: number;
  branchName: string | null;
};

type AdminShellProps = {
  branchId?: string;
  session: { userId: string; name: string; role: string };
  permissions: { manageUsers: boolean; manageLawyers: boolean; manageLocations: boolean; writeTasks: boolean };
  stats: {
    today: number;
    tomorrow: number;
    critical: number;
    important: number;
    upcoming30: number;
    uncompleted: number;
    completed: number;
    lawyers: number;
    locations: number;
    cases: number;
  };
  lawyers: LawyerRow[];
  locations: AdminLocationRow[];
  cases: Array<{
    id: string;
    name: string;
    number: string;
    clientName: string | null;
    category_id: string | null;
    events: Array<{
      id: string;
      description: string;
      type: string;
      authorName: string | null;
      createdAt: string;
    }>;
  }>;
  feedTasks: TaskVM[];
  activity: Array<{
    id: string;
    action: string;
    summary: string;
    createdAt: string;
  }>;
  categories: Array<{ id:string; name_ar:string; name_en:string; sort_order:number; active:boolean }>;
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    body: string | null;
    link: string | null;
    readAt: string | null;
    createdAt: string;
  }>;
};

export function AdminShell(props: AdminShellProps) {
  const router = useRouter();
  const sp = useSearchParams();
  const [tab, setTab] = React.useState(sp.get('tab') ?? 'overview');
  const [modal, setModal] = React.useState<null | {
    kind: 'task' | 'lawyer' | 'location' | 'editTask';
    data?: unknown;
  }>(null);

  const setTabAndSync = (t: string) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    router.replace(url.toString(), { scroll: false });
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Admin profile header */}
      <Card className="mb-5 overflow-hidden">
        <div className="bg-navy-950 px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white/10 text-gold-400 ring-1 ring-gold-500/40">
              <Users2 size={26} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-extrabold text-ivory-50">منطقة الإدارة</h1>
              <p className="text-[12px] font-semibold text-ivory-300">
                إدارة المكتب
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
                <span className="px-2 text-[10px] font-extrabold text-gold-300">التشغيل اليومي</span>
                <QuickAction icon={<CalendarPlus size={14} />} label="إضافة جلسة" onClick={() => setModal({ kind: 'task', data: { session: true } })} gold />
                <QuickAction icon={<FilePlus2 size={14} />} label="تكليفات" onClick={() => setModal({ kind: 'task', data: { multi: true } })} />
              </div>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
                <span className="px-2 text-[10px] font-extrabold text-gold-300">المكتب</span>
                <QuickAction icon={<UserPlus size={14} />} label="إضافة محامي" onClick={() => setModal({ kind: 'lawyer' })} />
                <QuickAction icon={<Landmark size={14} />} label="إضافة محكمة أو جهة" onClick={() => setModal({ kind: 'location' })} />
              </div>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
                <span className="px-2 text-[10px] font-extrabold text-gold-300">القضايا</span>
                <button type="button" onClick={() => setTabAndSync('case-sections')} className="flex items-center gap-2 rounded-lg bg-gold-500 px-3 py-2 text-[12px] font-extrabold text-navy-950"><FolderTree size={14} /> أقسام القضايا</button>
                <Link href="/cases/archive" className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-[12px] font-bold text-ivory-100"><Archive size={14} /> أرشيف القضايا</Link>
              </div>
            </div>
          </div>

          {/* Maintenance controls sit on their own row, aligned to the left
              (RTL end), so a destructive wipe can never be hit while reaching
              for "إضافة جلسة". */}
          {props.permissions.manageUsers && (
            <div className="mt-4 flex flex-wrap items-center justify-start gap-3 border-t border-white/10 pt-4">
              <DemoDataToggle />
            </div>
          )}
        </div>
      </Card>

      <Tabs
        active={tab}
        onChange={setTabAndSync}
        tabs={[
          { id: 'overview', label: 'نظرة عامة' },
          { id: 'tasks', label: 'الجلسات والمهام' },
          { id: 'lawyers', label: 'المحامون', count: props.stats.lawyers },
          ...(props.session.role === 'SUPER_ADMIN' || props.session.role === 'ADMIN' ? [{ id: 'registrations', label: 'طلبات التسجيل' }] : []),
          { id: 'locations', label: 'الجهات الحكومية', count: props.stats.locations },
          { id: 'cases', label: 'القضايا', count: props.stats.cases },
          { id: 'case-sections', label: 'أقسام القضايا' },
          ...(props.branchId ? [{ id: 'employee-requests', label: 'طلبات الموظفين والموافقات' }] : []),
          ...(props.permissions.manageUsers ? [{ id: 'users', label: 'الادمن' }] : []),
          { id: 'activity', label: 'النشاط' },
          { id: 'notifications', label: 'الإشعارات' },
        ]}
        className="mb-5"
      />

      {tab === 'overview' && <OverviewTab {...props} onOpenTask={() => setModal({ kind: 'task' })} />}
      {tab === 'tasks' && <TasksTab branchId={props.branchId} locations={props.locations} lawyers={props.lawyers} onEdit={(t) => setModal({ kind: 'editTask', data: t })} />}
      {tab === 'lawyers' && <LawyersTab lawyers={props.lawyers} onAdd={() => setModal({ kind: 'lawyer' })} onEdit={(l) => setModal({ kind: 'lawyer', data: l })} />}
      {tab === 'registrations' && <RegistrationRequestsTab />}
      {tab === 'locations' && <LocationsTab locations={props.locations} onAdd={() => setModal({ kind: 'location' })} onEdit={(l) => setModal({ kind: 'location', data: l })} />}
      {tab === 'cases' && <CasesTab cases={props.cases} />}
      {tab === 'case-sections' && <CaseSectionsTab branchId={props.branchId} categories={props.categories} cases={props.cases} />}
      {tab === 'employee-requests' && props.branchId && <RequestGroupsClient branchId={props.branchId} />}
      {tab === 'users' && props.permissions.manageUsers && <UsersTab currentUserId={props.session.userId} />}
      {tab === 'activity' && <ActivityTab initial={props.activity} branchId={props.branchId} />}
      {tab === 'notifications' && <NotificationsTab notifications={props.notifications} />}

      {/* Modals */}
      <TaskCreator
        open={modal?.kind === 'task'}
        onClose={() => setModal(null)}
        locations={props.locations}
        lawyers={props.lawyers.map((l) => ({ id: l.id, name: l.name, isPrincipal: l.isPrincipal }))}
        cases={props.cases}
        branchId={props.branchId}
      />
      <LawyerForm
        open={modal?.kind === 'lawyer'}
        onClose={() => setModal(null)}
        branchId={props.branchId}
        lawyer={
          modal?.kind === 'lawyer' && modal.data
            ? (() => {
                const l = modal.data as LawyerRow;
                return {
                  id: l.id,
                  fullName: l.name,
                  title: l.title,
                  phone: l.phone,
                  email: l.email,
                  specialization: l.specialization,
                  bio: l.bio,
                  position: l.position,
                };
              })()
            : null
        }
      />
      <LocationForm
        open={modal?.kind === 'location'}
        onClose={() => setModal(null)}
        location={modal?.kind === 'location' ? ((modal.data as AdminLocationRow) ?? null) : null}
      />
      {modal?.kind === 'editTask' && (
        <SessionEditForm
          open
          onClose={() => setModal(null)}
          task={modal.data as never}
          locations={props.locations}
          lawyers={props.lawyers.map((l) => ({ id: l.id, name: l.name }))}
        />
      )}
    </div>
  );
}

function QuickAction({ icon, label, onClick, gold }: { icon: React.ReactNode; label: string; onClick: () => void; gold?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-extrabold transition',
        gold ? 'bg-gold-500 text-navy-950 hover:bg-gold-400' : 'bg-white/10 text-ivory-100 ring-1 ring-white/15 hover:bg-white/20',
      )}
    >
      {icon}
      <span className="hidden sm:inline">+ {label}</span>
    </button>
  );
}

/* ─────────────────────────── Overview ─────────────────────────── */

function OverviewTab(props: AdminShellProps & { onOpenTask: () => void }) {
  const { stats, feedTasks, activity } = props;
  const cards = [
    { label: 'جلسات اليوم', value: stats.today, cls: 'text-red-600', href: '/calendar' },
    { label: 'جلسات غداً', value: stats.tomorrow, cls: 'text-orange-600', href: '/calendar' },
    { label: 'حرجة (3 أيام)', value: stats.critical, cls: 'text-orange-600', href: '/calendar' },
    { label: 'مهمة (14 يوم)', value: stats.important, cls: 'text-amber-600', href: '/calendar' },
    { label: 'خلال شهر', value: stats.upcoming30, cls: 'text-gold-600', href: '/calendar' },
    { label: 'مهام مفتوحة', value: stats.uncompleted, cls: 'text-navy-700', href: '#/tasks' },
    { label: 'مهام مكتملة', value: stats.completed, cls: 'text-emerald-600', href: '#/tasks' },
  ];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {cards.map((c) =>
          c.href.startsWith('#') ? (
            <Card key={c.label} className="p-3.5">
              <p className={cn('text-2xl font-extrabold', c.cls)}>{c.value}</p>
              <p className="mt-0.5 text-[10.5px] font-bold text-navy-300">{c.label}</p>
            </Card>
          ) : (
            <Link key={c.label} href={c.href}>
              <Card className="p-3.5 transition hover:shadow-md">
                <p className={cn('text-2xl font-extrabold', c.cls)}>{c.value}</p>
                <p className="mt-0.5 text-[10.5px] font-bold text-navy-300">{c.label}</p>
              </Card>
            </Link>
          ),
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-extrabold text-navy-900">فيد الإدارة</h2>
            <Button size="sm" variant="gold" onClick={props.onOpenTask}>
              <CalendarPlus size={14} />
              + تكليف
            </Button>
          </div>
          {feedTasks.length === 0 ? (
            <EmptyState title="لا توجد مهام بعد" hint="ابدأ بإضافة أول جلسة أو مهمة." action={<Button size="sm" onClick={props.onOpenTask}>إضافة</Button>} />
          ) : (
            feedTasks.map((t) => <PostCard key={t.id} task={t} sessionRole="admin" canWriteTasks={props.permissions.writeTasks} />)
          )}
        </div>
        <div>
          <h2 className="mb-3 text-[15px] font-extrabold text-navy-900">آخر النشاط</h2>
          <Card className="p-4">
            {activity.length === 0 ? (
              <EmptyState title="لم يتم تسجيل أي نشاط" />
            ) : (
              <div className="space-y-3">
                {activity.slice(0, 8).map((a) => (
                  <div key={a.id} className="border-s-2 border-gold-500/50 ps-3">
                    <p className="text-[12.5px] font-semibold leading-6 text-navy-800">{a.summary}</p>
                    <p className="text-[10.5px] font-semibold text-navy-300">{formatDateTime(new Date(a.createdAt))}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Tasks management ─────────────────────────── */

function TasksTab({
  branchId,
  locations,
  lawyers,
  onEdit,
}: {
  branchId?: string;
  locations: NavLocation[];
  lawyers: LawyerRow[];
  onEdit: (t: TaskVM) => void;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState<TaskVM[]>([]);
  const [total, setTotal] = React.useState(0);
  const [offset, setOffset] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [lawyerId, setLawyerId] = React.useState('');
  const [locationId, setLocationId] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  // Free-text search — primarily by client name (اسم العميل).
  const [q, setQ] = React.useState('');
  const [debouncedQ, setDebouncedQ] = React.useState('');
  const [confirmDelete, setConfirmDelete] = React.useState<TaskVM | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = React.useCallback(
    async (off: number) => {
      setLoading(true);
      const params = new URLSearchParams({ offset: String(off), limit: '25' });
      if (lawyerId) params.set('lawyerId', lawyerId);
      if (locationId) params.set('locationId', locationId);
      if (status) params.set('status', status);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (debouncedQ) params.set('q', debouncedQ);
      if (branchId) params.set('branchId', branchId);
      const res = await fetch(`/api/tasks?${params}`);
      if (res.ok) {
        const d = await res.json();
        setItems((prev) => (off === 0 ? d.items : [...prev, ...d.items]));
        setTotal(d.total);
        setOffset(d.items.length);
      }
      setLoading(false);
    },
    [branchId, lawyerId, locationId, status, from, to, debouncedQ],
  );

  React.useEffect(() => {
    load(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lawyerId, locationId, status, from, to, debouncedQ]);

  const remove = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    const res = await fetch(`/api/tasks/${confirmDelete.id}`, { method: 'DELETE' });
    setBusy(false);
    if (res.ok) {
      toastSuccess('تم حذف المهمة.');
      setConfirmDelete(null);
      load(0);
      router.refresh();
    } else {
      toastError('تعذر الحذف.');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <Field label="بحث باسم العميل" hint="يبحث أيضاً في اسم/رقم القضية، الوصف، المكان واسم المحامي">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="اكتب اسم العميل…"
            aria-label="بحث باسم العميل"
          />
        </Field>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="المحامي">
            <Select value={lawyerId} onChange={(e) => setLawyerId(e.target.value)}>
              <option value="">الكل</option>
              {lawyers.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="المكان">
            <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">الكل</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="الحالة">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">الكل</option>
              <option value="PENDING">قيد الجدولة</option>
              <option value="IN_PROGRESS">جاري التنفيذ</option>
              <option value="COMPLETED">تم التنفيذ</option>
              <option value="CANCELLED">ملغي</option>
            </Select>
          </Field>
          <Field label="من تاريخ">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="إلى تاريخ">
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <p className="mt-2 text-[11px] font-bold text-navy-300">{total} مهمة</p>
      </Card>

      {loading && items.length === 0 ? (
        <EmptyState title="جارٍ التحميل…" />
      ) : items.length === 0 ? (
        <EmptyState title="لا توجد مهام مطابقة" hint="جرّب تغيير الفلاتر." />
      ) : (
        <Card className="divide-y divide-navy-100 overflow-hidden">
          {items.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-ivory-50/60">
              <div className="w-28 shrink-0">
                {t.scheduledDate ? (
                  <>
                    <p className="text-[12px] font-extrabold text-navy-800">{formatDay(new Date(`${t.scheduledDate}T12:00:00`))}</p>
                    <p className="font-latin text-[11px] font-bold text-navy-400">{t.scheduledTime ? `${t.scheduledTime}` : ''}</p>
                  </>
                ) : (
                  <span className="text-[11px] font-bold text-navy-300">بلا تاريخ</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/sessions/${t.id}`} className="line-clamp-1 text-[13px] font-bold text-navy-900 hover:underline">{t.description}</Link>
                <p className="mt-0.5 text-[11px] font-semibold text-navy-400">
                  {t.location.name}
                  {t.lawyers.map((l) => (
                    <span key={l.id} className={cn('ms-2', l.completed ? 'text-emerald-600' : 'text-navy-400')}>
                      {l.completed ? '✓ ' : ''}{l.name}
                    </span>
                  ))}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge status={t.status} />
                {t.scheduledDate && t.status !== 'COMPLETED' && <UrgencyBadge urgency={t.urgency} />}
                <button onClick={() => onEdit(t)} className="rounded-md p-2 text-navy-400 hover:bg-navy-900/5 hover:text-navy-800" title="تعديل">
                  <Pencil size={14} />
                </button>
                <button onClick={() => setConfirmDelete(t)} className="rounded-md p-2 text-navy-300 hover:bg-red-600/10 hover:text-red-600" title="حذف">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {items.length < total && (
            <div className="flex justify-center p-3">
              <Button variant="outline" size="sm" onClick={() => load(offset)} disabled={loading}>
                {loading ? 'جارٍ التحميل…' : 'عرض المزيد'}
              </Button>
            </div>
          )}
        </Card>
      )}

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="تأكيد الحذف"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>إلغاء</Button>
            <Button variant="danger" onClick={remove} disabled={busy}>حذف نهائي</Button>
          </div>
        }
      >
        <p className="text-sm leading-7 text-navy-700">سيتم حذف المهمة وجميع تعليقاتها نهائياً. لا يمكن التراجع.</p>
      </Modal>
    </div>
  );
}

/* ─────────────────────────── Lawyers management ─────────────────────────── */

function LawyersTab({ lawyers, onAdd, onEdit }: { lawyers: LawyerRow[]; onAdd: () => void; onEdit: (l: LawyerRow) => void }) {
  const router = useRouter();
  const [linkFor, setLinkFor] = React.useState<LawyerRow | null>(null);
  const [link, setLink] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const photoTargetRef = React.useRef<LawyerRow | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const approve = async (l: LawyerRow) => {
    setBusy(true);
    const res = await fetch(`/api/lawyers/${l.id}/approve`, { method: 'POST' });
    setBusy(false);
    if (res.ok) {
      toastSuccess(`تم اعتماد ${l.name} ✓`);
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      toastError(d.error ?? 'تعذر الاعتماد.');
    }
  };

  const genLink = async (l: LawyerRow) => {
    setLinkFor(l);
    setLink(null);
    setBusy(true);
    const res = await fetch(`/api/lawyers/${l.id}/access-token`, { method: 'POST' });
    setBusy(false);
    if (res.ok) {
      const d = await res.json();
      setLink(d.url);
    } else {
      toastError('تعذر توليد الرابط.');
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toastSuccess('تم نسخ الرابط ✓');
    } catch {
      toastError('تعذر النسخ — انسخ الرابط يدوياً.');
    }
  };

  const pickPhoto = (l: LawyerRow) => {
    photoTargetRef.current = l;
    fileRef.current?.click();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = photoTargetRef.current;
    if (!file || !target) return;
    if (file.size > 4 * 1024 * 1024) {
      toastError('حجم الصورة كبير جداً؛ الحد الأقصى 4 ميجابايت.');
      return;
    }

    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    try {
      const up = await fetch('/api/upload', { method: 'POST', body: form });
      const uploaded = await up.json().catch(() => ({}));
      if (!up.ok || typeof uploaded.url !== 'string') {
        toastError(uploaded.error ?? 'تعذر رفع الصورة.');
        return;
      }

      const res = await fetch(`/api/lawyers/${target.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePhotoUrl: uploaded.url }),
      });
      const saved = await res.json().catch(() => ({}));
      if (res.ok && saved.requiresApproval) {
        toastSuccess('تم إرسال طلب تحديث الصورة للإدارة العليا.');
        router.refresh();
      } else if (res.ok) {
        toastSuccess(`تم تحديث صورة ${target.name} ✓`);
        router.refresh();
      } else {
        toastError(saved.error ?? 'تعذر حفظ الصورة.');
      }
    } catch {
      toastError('تعذر الاتصال بالخادم أثناء رفع الصورة. تحقق من الاتصال وحاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (l: LawyerRow) => {
    setBusy(true);
    const res = await fetch(`/api/lawyers/${l.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !l.active }),
    });
    setBusy(false);
    if (res.ok) {
      toastSuccess(l.active ? `تم إخفاء ${l.name}` : `تم تفعيل ${l.name} ✓`);
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      toastError(d.error ?? 'تعذر تغيير الحالة.');
    }
  };

  const renderRow = (l: LawyerRow) => (
    <div key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar name={l.name} src={l.photo} size={42} ring={l.isPrincipal} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/lawyers/${l.slug}`} className="text-[13.5px] font-extrabold text-navy-950 hover:underline">{l.name}</Link>
          <Badge tone={l.isPrincipal ? 'gold' : 'gray'}>{TITLE_LABEL[l.title]}</Badge>
          {!l.approved && <Badge tone="amber">بانتظار اعتماد الإدارة العليا</Badge>}
          {l.branchName && <Badge tone="outline">{l.branchName}</Badge>}
          {!l.active && <Badge tone="red">غير نشط</Badge>}
        </div>
        <p className="mt-0.5 text-[11px] font-semibold text-navy-400">
          {l.phone && <span className="font-latin" dir="ltr">{l.phone}</span>}
          {l.googleEmail && <span className="font-latin" dir="ltr">{` • ${l.googleEmail}`}</span>}
          {l.specialization && ` • ${l.specialization}`}
          {` • ${l.upcoming} مهمة قادمة`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {!l.approved && (
          <>
            <button onClick={() => approve(l)} disabled={busy} className="flex items-center gap-1 rounded-md border border-emerald-600/40 bg-emerald-600/10 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-600/20" title="اعتماد المحامي">
              <ShieldCheck size={12} />
              اعتماد
            </button>
            <button onClick={() => toggleActive(l)} disabled={busy} className="flex items-center gap-1 rounded-md border border-red-600/30 bg-red-600/5 px-2.5 py-1.5 text-[11px] font-extrabold text-red-700 hover:bg-red-600/15" title="رفض الطلب (تعطيل الحساب)">
              رفض
            </button>
          </>
        )}
        {l.approved && (
          <button onClick={() => toggleActive(l)} disabled={busy} className={cn('flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-extrabold', l.active ? 'border-red-600/30 bg-red-600/5 text-red-700 hover:bg-red-600/15' : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/20')} title={l.active ? 'تعطيل/إخفاء' : 'تفعيل'}>
            {l.active ? 'تعطيل' : 'تفعيل'}
          </button>
        )}
        <button onClick={() => pickPhoto(l)} className="rounded-md p-2 text-navy-400 hover:bg-navy-900/5 hover:text-navy-800" title="رفع صورة">
          <ImagePlus size={15} />
        </button>
            <button onClick={() => onEdit(l)} className="rounded-md p-2 text-navy-400 hover:bg-navy-900/5 hover:text-navy-800" title="تعديل">
          <Pencil size={14} />
        </button>
        <button onClick={() => genLink(l)} className="flex items-center gap-1 rounded-md border border-gold-500/40 bg-gold-500/10 px-2.5 py-1.5 text-[11px] font-extrabold text-gold-700 hover:bg-gold-500/20" title="رابط دخول المحامي">
          <KeyRound size={12} />
          رابط الدخول
        </button>
      </div>
    </div>
  );

  const pending = lawyers.filter((l) => !l.approved && l.active);
  const inactive = lawyers.filter((l) => !l.active);
  const approved = lawyers.filter((l) => l.approved && l.active);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-navy-500">{lawyers.length} محامي</p>
        <Button size="sm" onClick={onAdd}>
          <UserPlus size={14} />
          + إضافة محامي
        </Button>
      </div>

      {pending.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-[13px] font-extrabold text-amber-700">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            بانتظار الاعتماد <span className="text-navy-300">({pending.length})</span>
          </h3>
          <Card className="divide-y divide-navy-100">{pending.map(renderRow)}</Card>
        </section>
      )}

      <section>
        <h3 className="mb-2 flex items-center gap-2 text-[13px] font-extrabold text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          معتمد <span className="text-navy-300">({approved.length})</span>
        </h3>
        {approved.length === 0 ? (
          <EmptyState title="لا يوجد محامون معتمدون بعد" hint="اعتمد محامياً من قسم بانتظار الاعتماد أو أضف محامياً جديداً." />
        ) : (
          <Card className="divide-y divide-navy-100">{approved.map(renderRow)}</Card>
        )}
      </section>

      {inactive.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-[13px] font-extrabold text-red-700">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            غير نشط <span className="text-navy-300">({inactive.length})</span>
          </h3>
          <Card className="divide-y divide-navy-100">{inactive.map(renderRow)}</Card>
        </section>
      )}

      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onFile} />

      <Modal open={!!linkFor} onClose={() => setLinkFor(null)} title={`رابط دخول: ${linkFor?.name ?? ''}`}>
        <div className="space-y-3">
          <p className="text-[12.5px] leading-6 text-navy-600">
            أرسل هذا الرابط للمحامي — سيفتح جلوساً آمناً خاصاً به (لن يحتاج كلمة مرور). أي رابط قديم سيصبح منتهياً فور توليد رابط جديد.
          </p>
          {busy ? (
            <p className="text-[12px] font-bold text-navy-400">جارٍ التوليد…</p>
          ) : link ? (
            <div className="space-y-2">
              <Input readOnly value={link} dir="ltr" className="font-latin text-[12px]" />
              <div className="flex gap-2">
                <Button size="sm" variant="gold" onClick={copy}>
                  <Copy size={13} />
                  نسخ
                </Button>
                <a href={link} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline">فتح</Button>
                </a>
              </div>
            </div>
          ) : (
            <Button size="sm" onClick={() => linkFor && genLink(linkFor)}>توليد رابط جديد</Button>
          )}
        </div>
      </Modal>
    </div>
  );
}


type RegistrationRequest = {
  id: string;
  fullName: string;
  title: 'DOCTOR' | 'ADVOCATE';
  phone: string | null;
  email: string | null;
  specialization: string | null;
  createdAt: string;
  branchName: string | null;
};

function RegistrationRequestsTab() {
  const router = useRouter();
  const [requests, setRequests] = React.useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/registration-requests', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'تعذر تحميل طلبات التسجيل.');
      setRequests(Array.isArray(data.requests) ? data.requests : []);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحميل طلبات التسجيل.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  const decide = async (request: RegistrationRequest, action: 'approve' | 'reject') => {
    if (action === 'reject' && !window.confirm(`هل تريد رفض طلب تسجيل ${request.fullName}؟ لن يتمكن الحساب من تسجيل الدخول.`)) return;
    setBusyId(request.id);
    try {
      const response = action === 'approve'
        ? await fetch(`/api/lawyers/${request.id}/approve`, { method: 'POST' })
        : await fetch('/api/admin/registration-requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'reject', lawyerId: request.id }),
          });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'تعذر تنفيذ القرار.');
      toastSuccess(action === 'approve' ? `تم اعتماد ${request.fullName} وتفعيل حسابه ✓` : `تم رفض طلب ${request.fullName}.`);
      await load();
      router.refresh();
    } catch (cause) {
      toastError(cause instanceof Error ? cause.message : 'تعذر تنفيذ القرار.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-navy-950">طلبات تسجيل المحامين</h2>
          <p className="mt-1 text-[11px] font-semibold text-navy-400">تظهر هنا طلبات التسجيل الأول مرة من جميع فروع المكتب. لا يُفعّل الحساب قبل موافقة الإدارة العليا.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading || busyId !== null}>
          تحديث القائمة
        </Button>
      </div>

      {error && (
        <Card className="space-y-3 border-red-200 p-4">
          <p className="text-sm font-bold text-red-700">{error}</p>
          <Button size="sm" variant="outline" onClick={() => void load()}>إعادة المحاولة</Button>
        </Card>
      )}

      {loading ? (
        <EmptyState title="جارٍ تحميل طلبات التسجيل…" />
      ) : !error && requests.length === 0 ? (
        <EmptyState title="لا توجد طلبات تسجيل معلّقة" hint="ستظهر هنا طلبات المحامين الجدد فور إرسالها من صفحة تسجيل أول مرة." />
      ) : !error ? (
        <Card className="divide-y divide-navy-100">
          {requests.map((request) => {
            const email = request.email;
            const busy = busyId === request.id;
            return (
              <div key={request.id} className="flex flex-wrap items-start gap-3 px-4 py-4">
                <Avatar name={request.fullName} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13.5px] font-extrabold text-navy-950">{request.fullName}</p>
                    <Badge tone="amber">بانتظار الموافقة</Badge>
                    <Badge tone="outline">{TITLE_LABEL[request.title] ?? request.title}</Badge>
                  </div>
                  <div className="mt-1 space-y-1 text-[11px] font-semibold text-navy-500">
                    <p dir="ltr" className="text-start font-latin">{email || 'لا يوجد بريد إلكتروني'}</p>
                    {request.phone && <p dir="ltr" className="text-start font-latin">{request.phone}</p>}
                    {request.specialization && <p>التخصص: {request.specialization}</p>}
                    <p>الفرع المطلوب: {request.branchName || 'غير محدد'}</p>
                    <p>تاريخ الطلب: {formatDateTime(new Date(request.createdAt))}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button size="sm" variant="gold" disabled={busyId !== null} onClick={() => void decide(request, 'approve')}>
                    {busy ? 'جارٍ الاعتماد…' : 'قبول وتفعيل الحساب'}
                  </Button>
                  <Button size="sm" variant="danger" disabled={busyId !== null} onClick={() => void decide(request, 'reject')}>
                    {busy ? 'جارٍ المعالجة…' : 'رفض الطلب'}
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      ) : null}
    </div>
  );
}

/* ─────────────────────────── Locations management ─────────────────────────── */

function LocationsTab({ locations, onAdd, onEdit }: { locations: AdminLocationRow[]; onAdd: () => void; onEdit: (l: AdminLocationRow) => void }) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = React.useState<NavLocation | null>(null);
  const [busy, setBusy] = React.useState(false);

  const remove = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    const res = await fetch(`/api/locations/${confirmDelete.id}`, { method: 'DELETE' });
    setBusy(false);
    if (res.ok) {
      toastSuccess('تم حذف المكان.');
      setConfirmDelete(null);
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      toastError(d.error ?? 'تعذر الحذف — قد يحتوي على مهام.');
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-navy-500">{locations.length} مكان — كل مكان له صفحة مستقلة</p>
        <Button size="sm" onClick={onAdd}>
          <Building2 size={14} />
          + إضافة محكمة أو جهة
        </Button>
      </div>
      <Card className="divide-y divide-navy-100">
        {locations.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-950 text-gold-400">
              {l.type === 'COURT' ? <Landmark size={16} /> : <Building2 size={16} />}
            </span>
            <div className="min-w-0 flex-1">
              <Link href={`/locations/${l.slug}`} className="text-[13.5px] font-extrabold text-navy-950 hover:underline">{l.name}</Link>
              <p className="text-[11px] font-semibold text-navy-400">
                {LOCATION_TYPE_LABEL[l.type] ?? l.type}
                {l.governorate ? ` — ${l.governorate}` : ''}
                {l.city ? ` / ${l.city}` : ''}
              </p>
            </div>
            <button onClick={() => onEdit(l)} className="rounded-md p-2 text-navy-400 hover:bg-navy-900/5 hover:text-navy-800" title="تعديل">
              <Pencil size={14} />
            </button>
            <button onClick={() => setConfirmDelete(l)} className="rounded-md p-2 text-navy-300 hover:bg-red-600/10 hover:text-red-600" title="حذف">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </Card>
      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="تأكيد الحذف"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>إلغاء</Button>
            <Button variant="danger" onClick={remove} disabled={busy}>حذف</Button>
          </div>
        }
      >
        <p className="text-sm leading-7 text-navy-700">لا يمكن حذف مكان عليه مهام أو جلسات — سيتم رفض الحذف حفاظاً على السجل.</p>
      </Modal>
    </div>
  );
}

/* ─────────────────────────── Case sections ─────────────────────────── */
function CaseSectionsTab({ branchId, categories: initialCategories, cases }: { branchId?: string; categories: AdminShellProps['categories']; cases: AdminShellProps['cases'] }) {
  const router = useRouter();
  const [categories, setCategories] = React.useState(initialCategories);
  const [active, setActive] = React.useState(initialCategories.find((c) => c.active)?.id || '');
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [caseModalOpen, setCaseModalOpen] = React.useState(false);
  const [caseName, setCaseName] = React.useState('');
  const [caseNumber, setCaseNumber] = React.useState('');
  const [clientName, setClientName] = React.useState('');
  const [caseDescription, setCaseDescription] = React.useState('');
  const [caseBusy, setCaseBusy] = React.useState(false);

  const save = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/office', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ القسم');
      const fresh = await fetch('/api/admin/office', { cache: 'no-store' });
      const refreshed = await fresh.json().catch(() => ({}));
      if (fresh.ok) {
        setCategories(refreshed.categories || []);
        if (body.action === 'category_delete' && body.id === active) {
          setActive((refreshed.categories || []).find((item: { active: boolean; id: string }) => item.active)?.id || '');
        }
      }
      router.refresh();
    } catch (cause) {
      toastError(cause instanceof Error ? cause.message : 'تعذر حفظ القسم');
    } finally {
      setBusy(false);
    }
  };

  const createCase = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = caseName.trim();
    const cleanNumber = caseNumber.trim();
    if (!active) return toastError('اختر قسم القضية أولاً.');
    if (!cleanName || !cleanNumber) return toastError('اسم القضية ورقم القضية مطلوبان.');
    if (caseBusy) return;

    setCaseBusy(true);
    try {
      const response = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId,
          name: cleanName,
          number: cleanNumber,
          clientName: clientName.trim() || undefined,
          description: caseDescription.trim() || undefined,
          categoryId: active,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'تعذر إضافة القضية.');
      if (data.requiresApproval) {
        toastSuccess('تم إرسال طلب إضافة القضية للإدارة للموافقة.');
      } else {
        toastSuccess('تمت إضافة القضية إلى القسم المحدد بنجاح ✓');
      }
      setCaseModalOpen(false);
      setCaseName('');
      setCaseNumber('');
      setClientName('');
      setCaseDescription('');
      router.refresh();
    } catch (cause) {
      toastError(cause instanceof Error ? cause.message : 'تعذر إضافة القضية.');
    } finally {
      setCaseBusy(false);
    }
  };

  const current = categories.find((category) => category.id === active);
  const rows = cases.filter((item) => item.category_id === active);

  return (
    <div dir="rtl" className="space-y-4">
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-navy-950">
              <FolderTree size={18} className="text-gold-600" />
              أقسام القضايا
            </h2>
            <p className="mt-1 text-[11px] font-semibold text-navy-400">كل قسم مستقل، ويمكنك إضافة أقسام جديدة في أي وقت.</p>
          </div>
          <div className="flex gap-2">
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="اسم قسم جديد" />
            <Button size="sm" variant="gold" disabled={busy || !name.trim()} onClick={() => {
              const value = name.trim();
              setName('');
              void save({ action: 'category_save', nameAr: value, nameEn: value, sortOrder: (categories.length + 1) * 10, active: true });
            }}>
              إضافة قسم
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-navy-100 pt-3">
          {categories.filter((category) => category.active).map((category) => (
            <div key={category.id} className={cn('inline-flex items-center gap-1 rounded-full ps-4 pe-1.5 py-1.5 text-xs font-extrabold transition', active === category.id ? 'bg-navy-950 text-white' : 'bg-ivory-50 text-navy-600')}>
              <button type="button" onClick={() => setActive(category.id)} className="inline-flex items-center gap-2 py-0.5 text-start hover:text-gold-600">
                {category.name_ar}
                <span className="opacity-60">{cases.filter((item) => item.category_id === category.id).length}</span>
              </button>
              <button
                type="button"
                title={`إضافة قضية إلى ${category.name_ar}`}
                aria-label={`إضافة قضية إلى ${category.name_ar}`}
                onClick={() => { setActive(category.id); setCaseModalOpen(true); }}
                className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full transition', active === category.id ? 'bg-white/10 text-gold-300 hover:bg-white/20' : 'bg-white text-gold-700 shadow-sm hover:bg-gold-50')}
              >
                <FilePlus2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {current && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 px-4 py-3">
            <div>
              <h3 className="text-sm font-extrabold text-navy-900">{current.name_ar}</h3>
              <p className="mt-1 text-[11px] text-navy-400">{rows.length} قضية في هذا القسم</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" variant="gold" onClick={() => setCaseModalOpen(true)}>
                <FilePlus2 size={14} />
                إضافة قضية
              </Button>
              <button disabled={busy} onClick={() => void save({ action: 'category_move', id: current.id, direction: 'up' })} className="rounded-lg border p-2 text-navy-500" title="نقل لأعلى">
                <ArrowUp size={14} />
              </button>
              <button disabled={busy} onClick={() => void save({ action: 'category_move', id: current.id, direction: 'down' })} className="rounded-lg border p-2 text-navy-500" title="نقل لأسفل">
                <ArrowDown size={14} />
              </button>
              <button disabled={busy} onClick={() => void save({ action: 'category_delete', id: current.id })} className="rounded-lg border p-2 text-red-600">
                تعطيل
              </button>
            </div>
          </div>
          {rows.length ? (
            <div className="divide-y divide-navy-100">
              {rows.map((item) => (
                <Link key={item.id} href={`/cases/${item.id}`} className="block px-4 py-3 hover:bg-ivory-50">
                  <div className="text-xs font-extrabold text-navy-900">{item.name}</div>
                  <div className="mt-1 text-[10px] text-navy-400">{item.number}{item.clientName ? ` — ${item.clientName}` : ''}</div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-navy-400">لا توجد قضايا في هذا القسم حالياً. استخدم «إضافة قضية» لتسجيل أول قضية.</div>
          )}
        </Card>
      )}

      <Modal
        open={caseModalOpen}
        onClose={() => { if (!caseBusy) setCaseModalOpen(false); }}
        title={`إضافة قضية — ${current?.name_ar ?? 'القسم'}`}
        wide
        footer={(
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCaseModalOpen(false)} disabled={caseBusy}>إلغاء</Button>
            <Button type="submit" form="case-section-create-form" variant="gold" disabled={caseBusy || !caseName.trim() || !caseNumber.trim()}>
              {caseBusy ? 'جارٍ الحفظ…' : 'حفظ القضية في هذا القسم'}
            </Button>
          </div>
        )}
      >
        <form id="case-section-create-form" onSubmit={createCase} className="space-y-4">
          <div className="rounded-xl border border-gold-500/20 bg-gold-50/40 px-4 py-3">
            <p className="text-[10px] font-bold text-navy-400">القسم المحدد</p>
            <p className="mt-1 text-sm font-extrabold text-navy-950">{current?.name_ar}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="اسم القضية" required>
              <Input autoFocus value={caseName} onChange={(event) => setCaseName(event.target.value)} placeholder="اكتب اسم القضية" required />
            </Field>
            <Field label="رقم القضية" required>
              <Input value={caseNumber} onChange={(event) => setCaseNumber(event.target.value)} placeholder="مثال: 1234/2026" required />
            </Field>
            <Field label="اسم العميل">
              <Input value={clientName} onChange={(event) => setClientName(event.target.value)} placeholder="اختياري" />
            </Field>
            <Field label="ملاحظات">
              <Textarea value={caseDescription} onChange={(event) => setCaseDescription(event.target.value)} placeholder="تفاصيل إضافية عن القضية — اختياري" />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ─────────────────────────── Activity ─────────────────────────── */

function CasesTab({ cases }: { cases: AdminShellProps['cases'] }) {
  const router = useRouter();
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [newEvent, setNewEvent] = React.useState<Record<string, string>>({});
  const [editCase, setEditCase] = React.useState<AdminShellProps['cases'][number] | null>(null);
  const [editName, setEditName] = React.useState('');
  const [editNumber, setEditNumber] = React.useState('');
  const [editClientName, setEditClientName] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const saveCase = async () => {
    if (!editCase || busy) return;
    const name = editName.trim();
    const number = editNumber.trim();
    if (!name || !number) {
      toastError('اسم القضية ورقم القضية مطلوبان.');
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/cases/${editCase.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, number, clientName: editClientName.trim() || null }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) {
      toastSuccess('تم تعديل القضية ✓');
      setEditCase(null);
      router.refresh();
    } else {
      toastError(d.error ?? 'تعذر تعديل القضية.');
    }
  };

  const addEvent = async (caseId: string) => {
    const text = (newEvent[caseId] ?? '').trim();
    if (!text || busy) return;
    setBusy(true);
    const res = await fetch(`/api/cases/${caseId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: text }),
    });
    setBusy(false);
    if (res.ok) {
      setNewEvent((s) => ({ ...s, [caseId]: '' }));
      toastSuccess('تمت إضافة الحدث ✓');
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      toastError(d.error ?? 'تعذر إضافة الحدث.');
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 bg-ivory-50 px-5 py-4">
        <div>
          <h2 className="text-base font-extrabold text-navy-950">ملفات القضايا</h2>
          <p className="mt-1 text-[11px] font-semibold text-navy-400">القضية هي المحور الذي يجمع الجلسات والمهام داخل المكتب — مع سجل كامل للأحداث.</p>
        </div>
        <span className="rounded-full bg-gold-500/15 px-3 py-1 text-[11px] font-extrabold text-gold-700">{cases.length} قضية مسجلة</span>
      </div>
      {cases.length === 0 ? (
        <EmptyState title="لا توجد قضايا بعد" hint="أضف قضية من نموذج الجلسة لتظهر هنا." />
      ) : (
        <div className="divide-y divide-navy-100">
          {cases.map((item, index) => (
            <div key={item.id} className="px-5 py-4 hover:bg-ivory-50">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-950 text-xs font-extrabold text-gold-300">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-navy-900">{item.name}</p>
                  <p className="mt-0.5 truncate font-latin text-[11px] font-semibold text-navy-400" dir="ltr">{item.number}</p>
                  {item.clientName && (
                    <p className="mt-0.5 text-[11px] font-semibold text-navy-500">
                      <span className="text-navy-300">اسم العميل:</span> {item.clientName}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setOpenId((v) => (v === item.id ? null : item.id))}
                  className="rounded-md px-2.5 py-1.5 text-[11px] font-bold text-gold-700 hover:bg-gold-500/10"
                >
                  {openId === item.id ? 'إخفاء السجل' : `السجل (${item.events.length})`}
                </button>
                <Link href={`/search?q=${encodeURIComponent(item.number)}&type=session`} className="rounded-md px-2.5 py-1.5 text-[11px] font-bold text-navy-500 hover:bg-navy-900/5">عرض المرتبط</Link>
                <button
                  onClick={() => {
                    setEditCase(item);
                    setEditName(item.name);
                    setEditNumber(item.number);
                    setEditClientName(item.clientName ?? '');
                  }}
                  className="rounded-md px-2.5 py-1.5 text-[11px] font-bold text-navy-500 hover:bg-navy-900/5"
                >
                  تعديل
                </button>
              </div>

              {openId === item.id && (
                <div className="mt-3 rounded-xl border border-navy-100 bg-ivory-50/60 p-4">
                  <p className="mb-3 text-[11px] font-extrabold uppercase tracking-wide text-navy-300">سجل القضية</p>
                  {item.events.length === 0 ? (
                    <p className="text-[12px] font-semibold text-navy-400">لا توجد أحداث مسجلة بعد.</p>
                  ) : (
                    <ol className="relative space-y-3 border-s-2 border-navy-100 ps-4">
                      {item.events.map((e) => (
                        <li key={e.id} className="relative">
                          <span className="absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold-500 ring-4 ring-white" />
                          <p className="text-[13px] font-semibold leading-6 text-navy-800">{e.description}</p>
                          <p className="mt-0.5 text-[11px] font-semibold text-navy-300">
                            {new Date(e.createdAt).toLocaleDateString('ar-EG')}
                            {e.authorName ? ` — ${e.authorName}` : ''}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Input
                      value={newEvent[item.id] ?? ''}
                      onChange={(e) => setNewEvent((s) => ({ ...s, [item.id]: e.target.value }))}
                      placeholder="أضف حدثاً جديداً… (مثال: تم تحديد الجلسة)"
                    />
                    <Button size="sm" onClick={() => addEvent(item.id)} disabled={busy}>
                      إضافة
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!editCase}
        onClose={() => setEditCase(null)}
        title={editCase ? `تعديل القضية: ${editCase.name}` : 'تعديل القضية'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditCase(null)} disabled={busy}>إلغاء</Button>
            <Button variant="gold" onClick={saveCase} disabled={busy}>
              {busy ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="اسم القضية">
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
          </Field>
          <Field label="رقم القضية">
            <Input value={editNumber} onChange={(e) => setEditNumber(e.target.value)} dir="ltr" className="font-latin" />
          </Field>
          <Field label="اسم العميل">
            <Input value={editClientName} onChange={(e) => setEditClientName(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </Card>
  );
}

function ActivityTab({ initial, branchId }: { initial: Array<{ id: string; action: string; summary: string; createdAt: string }>; branchId?: string }) {
  const [items, setItems] = React.useState<
    Array<{ id: string; action: string; summary: string; createdAt: string; lawyer: { fullName: string; slug: string } | null }>
  >([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch(branchId ? `/api/activity?branchId=${encodeURIComponent(branchId)}` : '/api/activity')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setItems(d.activity))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <EmptyState title="جارٍ التحميل…" />;
  if (items.length === 0) return <EmptyState title="لم يتم تسجيل أي نشاط" hint="كل إنشاء وتعديل وإسناد وتنفيذ وتعليق وحذف يسجل هنا." />;

  return (
    <Card className="p-5">
      <ol className="relative space-y-4 border-s-2 border-navy-100 ps-5">
        {items.map((a) => (
          <li key={a.id} className="relative">
            <span className="absolute -start-[27px] top-1.5 h-3 w-3 rounded-full bg-gold-500 ring-4 ring-white" />
            <div className="flex flex-wrap items-baseline gap-x-2">
              <p className="text-[13px] font-semibold leading-6 text-navy-800">{a.summary}</p>
            </div>
            <p className="mt-0.5 text-[11px] font-semibold text-navy-300">
              {formatDateTime(new Date(a.createdAt))}
              {a.lawyer && (
                <>
                  {' — '}
                  <Link href={`/lawyers/${a.lawyer.slug}`} className="text-gold-700 hover:underline">{a.lawyer.fullName}</Link>
                </>
              )}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ─────────────────────────── Notifications ─────────────────────────── */

function NotificationsTab({ notifications }: { notifications: AdminShellProps['notifications'] }) {
  const [items, setItems] = React.useState(notifications);
  const [loading, setLoading] = React.useState(false);

  const markAll = async () => {
    setLoading(true);
    const res = await fetch('/api/notifications', { method: 'POST' });
    if (res.ok) {
      const d = await res.json();
      setItems(d.notifications ?? items);
    }
    setLoading(false);
  };

  const TYPE_LABEL: Record<string, string> = {
    TASK_ASSIGNED: 'مهمة جديدة',
    TASK_EDITED: 'تعديل',
    SESSION_CRITICAL: 'جلسة حرجة',
    SESSION_TOMORROW: 'جلسة غداً',
    COMMENT: 'تعليق',
    TASK_COMPLETED: 'تنفيذ',
    TASK_DELETED: 'حذف',
    ANNOUNCEMENT: 'إعلان',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-navy-500">إشعارات الإدارة</p>
        <Button size="sm" variant="outline" onClick={markAll} disabled={loading}>
          <CheckCheck size={14} />
          تحديد الكل كمقروء
        </Button>
      </div>
      <Card className="divide-y divide-navy-100">
        {items.length === 0 ? (
          <div className="p-6">
            <EmptyState title="لا توجد إشعارات" />
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className={cn('flex items-start gap-3 px-4 py-3', !n.readAt && 'bg-gold-500/[0.05]')}>
              <span className={cn('mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', !n.readAt ? 'bg-gold-500/20 text-gold-700' : 'bg-navy-900/5 text-navy-400')}>
                <Bell size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={cn('text-[13px] font-extrabold', n.readAt ? 'text-navy-600' : 'text-navy-950')}>{n.title}</p>
                  <Badge tone="outline">{TYPE_LABEL[n.type] ?? n.type}</Badge>
                  {!n.readAt && <span className="h-2 w-2 rounded-full bg-gold-500" />}
                </div>
                {n.body && <p className="mt-0.5 text-[12px] font-semibold leading-6 text-navy-500">{n.body}</p>}
                <p className="mt-0.5 text-[10.5px] font-semibold text-navy-300">{formatDateTime(new Date(n.createdAt))}</p>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
