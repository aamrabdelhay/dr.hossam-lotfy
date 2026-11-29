import 'server-only';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import type { SessionUser } from '@/lib/auth';
import { sendTelegramGroupNotification } from '@/lib/telegram';
import { getBranchScope } from '@/lib/branch-access';

export const officeId = (prefix: string) => `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;

export async function isSeniorManagement(session: SessionUser | null): Promise<boolean> {
  if (!session) return false;
  if (session.role === 'admin' && (session.userRole === 'ADMIN' || session.userRole === 'SUPER_ADMIN')) return true;
  if (session.role === 'lawyer' && session.isSenior) return true;
  const userId = session.role === 'admin' ? session.userId : null;
  const lawyerId = session.role === 'lawyer' ? session.lawyerId : null;
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT "id" FROM "office_senior_members" WHERE ("user_id"=$1 AND $1 IS NOT NULL) OR ("lawyer_id"=$2 AND $2 IS NOT NULL) LIMIT 1`,
    userId,
    lawyerId,
  ).catch(() => []);
  if (!rows.length && lawyerId) {
    const principal = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT "id" FROM "lawyers" WHERE "id"=$1 AND "isPrincipal"=true AND "active"=true LIMIT 1`,
      lawyerId,
    ).catch(() => []);
    if (principal.length) return true;
  }
  return rows.length > 0;
}

export async function isOfficeManager(session: SessionUser | null): Promise<boolean> {
  if (!session) return false;
  if (await isSeniorManagement(session)) return true;
  return (await getBranchScope(session)).officeManager;
}

export async function isFinanceManagement(session: SessionUser | null): Promise<boolean> {
  if (!session) return false;
  if (await isSeniorManagement(session)) return true;
  const scope = await getBranchScope(session);
  if (scope.financeManager) return true;
  const lawyerId = session.role === 'lawyer' ? session.lawyerId : null;
  const rows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT "id" FROM "office_finance_members" WHERE "lawyer_id"=$1 LIMIT 1`,
    lawyerId,
  ).catch(() => []);
  return rows.length > 0;
}

export async function getLawyerManagementLabels(lawyerIds: string | string[]): Promise<Record<string, string[]>> {
  const ids = Array.from(new Set(Array.isArray(lawyerIds) ? lawyerIds : [lawyerIds])).filter(Boolean);
  const result: Record<string, string[]> = Object.fromEntries(ids.map((id) => [id, []]));
  if (!ids.length) return result;

  const [seniorRows, managerRows, financeRows] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ lawyer_id: string; title: string | null }>>(
      'SELECT "lawyer_id","title" FROM "office_senior_members" WHERE "lawyer_id" = ANY($1::text[])',
      ids,
    ),
    prisma.$queryRawUnsafe<Array<{ lawyer_id: string; manager_type: string }>>(
      'SELECT "lawyer_id","manager_type" FROM "office_branch_managers" WHERE "lawyer_id" = ANY($1::text[])',
      ids,
    ),
    prisma.$queryRawUnsafe<Array<{ lawyer_id: string }>>(
      'SELECT "lawyer_id" FROM "office_finance_members" WHERE "lawyer_id" = ANY($1::text[])',
      ids,
    ),
  ]);

  for (const row of seniorRows) result[row.lawyer_id]?.push(row.title?.trim() || 'إدارة عليا');
  for (const row of managerRows) {
    const label = row.manager_type === 'FINANCE_MANAGER' ? 'إدارة مالية' : row.manager_type === 'OFFICE_MANAGER' ? 'مدير المكتب' : null;
    if (label && result[row.lawyer_id] && !result[row.lawyer_id].includes(label)) result[row.lawyer_id].push(label);
  }
  for (const row of financeRows) {
    if (result[row.lawyer_id] && !result[row.lawyer_id].includes('إدارة مالية')) result[row.lawyer_id].push('إدارة مالية');
  }
  return result;
}

export async function createOfficeRequest(input: {
  type: string;
  title: string;
  reason?: string | null;
  payload?: unknown;
  session: SessionUser;
  targetEntityType?: string | null;
  targetEntityId?: string | null;
  branchId?: string | null;
}) {
  const id = officeId('req');
  const userId = input.session.role === 'admin' ? input.session.userId : null;
  const lawyerId = input.session.role === 'lawyer' ? input.session.lawyerId : null;
  const payload = (input.payload && typeof input.payload === 'object') ? input.payload as Record<string, unknown> : {};
  const taskId = typeof payload.taskId === 'string' ? payload.taskId : typeof payload.parentTaskId === 'string' ? payload.parentTaskId : '';
  const payloadCaseId = typeof payload.caseId === 'string' ? payload.caseId : '';
  const clientId = typeof payload.clientId === 'string' ? payload.clientId : '';
  let targetBranchId: string | null = null;
  const effectiveTaskId = taskId || (input.targetEntityType === 'task' ? input.targetEntityId ?? '' : '');
  const effectiveCaseId = payloadCaseId || (input.targetEntityType === 'case' ? input.targetEntityId ?? '' : '');
  const effectiveClientId = clientId || (input.targetEntityType === 'client' ? input.targetEntityId ?? '' : '');
  if (effectiveTaskId) {
    const rows = await prisma.$queryRawUnsafe<Array<{ branch_id: string | null }>>(
      `SELECT COALESCE(t."branch_id",cr."branch_id") AS branch_id FROM "tasks" t LEFT JOIN "case_records" cr ON cr."id"=t."caseId" WHERE t."id"=$1 LIMIT 1`,
      effectiveTaskId,
    );
    targetBranchId = rows[0]?.branch_id ?? null;
  }
  if (!targetBranchId && effectiveCaseId) {
    const rows = await prisma.$queryRawUnsafe<Array<{ branch_id: string | null }>>(
      `SELECT "branch_id" FROM "case_records" WHERE "id"=$1 LIMIT 1`,
      effectiveCaseId,
    );
    targetBranchId = rows[0]?.branch_id ?? null;
  }
  if (!targetBranchId && effectiveClientId) {
    const rows = await prisma.$queryRawUnsafe<Array<{ branch_id: string | null }>>(
      `SELECT "branch_id" FROM "clients" WHERE "id"=$1 LIMIT 1`,
      effectiveClientId,
    );
    targetBranchId = rows[0]?.branch_id ?? null;
  }
  const [scope, assignedRows] = await Promise.all([
    getBranchScope(input.session),
    lawyerId
      ? prisma.$queryRawUnsafe<Array<{ branch_id: string }>>(
          `SELECT "branch_id" FROM "office_branch_lawyers" WHERE "lawyer_id"=$1 LIMIT 1`,
          lawyerId,
        )
      : Promise.resolve([] as Array<{ branch_id: string }>),
  ]);
  const assignedBranchId = assignedRows[0]?.branch_id ?? null;
  const explicitBranchId = input.branchId ?? (typeof payload.branchId === 'string' ? payload.branchId : null);
  if (targetBranchId && explicitBranchId && targetBranchId !== explicitBranchId) {
    throw new Error('الطلب مرتبط بفرع مختلف عن الفرع المحدد.');
  }
  const branchId = targetBranchId
    ?? explicitBranchId
    ?? (scope.branchIds.length === 1 ? scope.branchIds[0] : null)
    ?? assignedBranchId
    ?? (scope.allBranches ? 'branch_main' : null);
  if (!branchId) throw new Error('تعذر تحديد الفرع التابع له الطلب. افتح الفرع الصحيح ثم أعد الإرسال.');
  if (!scope.allBranches) {
    const isManagerBranch = scope.branchIds.includes(branchId);
    const isAssignedBranch = assignedBranchId === branchId;
    if (!isManagerBranch && !isAssignedBranch) throw new Error('لا تملك صلاحية إرسال طلب إلى هذا الفرع.');
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO "office_requests" ("id","type","title","reason","payload_json","requested_by_user_id","requested_by_lawyer_id","target_entity_type","target_entity_id","branch_id") VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10)`,
    id,
    input.type,
    input.title,
    input.reason ?? null,
    JSON.stringify({ ...payload, branchId }),
    userId,
    lawyerId,
    input.targetEntityType ?? null,
    input.targetEntityId ?? null,
    branchId,
  );

  const requester = input.session.name || (lawyerId ? `Lawyer ${lawyerId}` : `User ${userId ?? 'unknown'}`);
  // Payload is normalized above and stored with its resolved branch context.
  const taskType = typeof payload.taskType === 'string' ? payload.taskType : '';
  const locationId = typeof payload.locationId === 'string' ? payload.locationId : '';
  const caseId = typeof payload.caseId === 'string' ? payload.caseId : '';
  const scheduledDate = typeof payload.scheduledDate === 'string' ? payload.scheduledDate : '';
  const scheduledTime = typeof payload.scheduledTime === 'string' ? payload.scheduledTime : '';
  const clientName = typeof payload.clientName === 'string' ? payload.clientName : '';
  const notes = typeof payload.notes === 'string' ? payload.notes : '';
  const lawyerIds = Array.isArray(payload.lawyerIds) ? payload.lawyerIds.filter((x): x is string => typeof x === 'string') : [];
  const [assignedLawyers, location, caseRow] = await Promise.all([
    lawyerIds.length ? prisma.lawyer.findMany({ where: { id: { in: lawyerIds } }, select: { fullName: true } }) : [],
    locationId ? prisma.location.findUnique({ where: { id: locationId }, select: { name: true } }) : null,
    caseId ? prisma.caseRecord.findUnique({ where: { id: caseId }, select: { name: true, number: true } }) : null,
  ]);
  const telegramMessage = [
    '<b>🏛️ Loutfi Law Firm</b>', '<b>طلب إداري جديد</b>', '',
    `<b>النوع:</b> ${escapeTelegramHtml(input.type)}`,
    `<b>العنوان:</b> ${escapeTelegramHtml(input.title)}`,
    `<b>مقدم الطلب:</b> ${escapeTelegramHtml(requester)}`,
    taskType ? `<b>نوع المهمة:</b> ${escapeTelegramHtml(taskType)}` : '',
    input.reason ? `<b>السبب:</b> ${escapeTelegramHtml(input.reason)}` : '',
    assignedLawyers.length ? `<b>المحامي / المحامون:</b> ${escapeTelegramHtml(assignedLawyers.map(x => x.fullName).join('، '))}` : '',
    location?.name ? `<b>المحكمة / الجهة:</b> ${escapeTelegramHtml(location.name)}` : '',
    caseRow ? `<b>القضية:</b> ${escapeTelegramHtml(caseRow.name + (caseRow.number ? ' — ' + caseRow.number : ''))}` : '',
    clientName ? `<b>العميل:</b> ${escapeTelegramHtml(clientName)}` : '',
    scheduledDate ? `<b>التاريخ:</b> ${escapeTelegramHtml(scheduledDate)}` : '',
    scheduledTime ? `<b>الوقت:</b> ${escapeTelegramHtml(scheduledTime)}` : '',
    notes ? `<b>الملاحظات:</b> ${escapeTelegramHtml(notes)}` : '',
    '', '<a href="https://dr-hossam-lotfy-hw88.vercel.app/admin/office">فتح طلبات الإدارة</a>',
  ].filter(Boolean).join('\n');

  await sendTelegramGroupNotification(telegramMessage).catch((error) => {
    console.error('Telegram office request notification failed:', error);
  });

  return id;
}

function escapeTelegramHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export async function notifySenior(title: string, body: string, link?: string) {
  const members = await prisma.$queryRawUnsafe<Array<{ user_id: string | null; lawyer_id: string | null }>>(`SELECT "user_id","lawyer_id" FROM "office_senior_members"`);
  for (const member of members) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "notifications" ("id","userId","lawyerId","type","title","body","link","createdAt") VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
      officeId('ntf'), member.user_id, member.lawyer_id, 'OFFICE_REQUEST', title, body, link ?? null,
    ).catch(() => undefined);
  }
}
