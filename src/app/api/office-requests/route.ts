import {NextResponse} from 'next/server';
import {z} from 'zod';
import {prisma} from '@/lib/prisma';
import {user} from '@/lib/api';
import {createOfficeRequest,notifySenior,isSeniorManagement,isFinanceManagement} from '@/lib/office-workflow';
import {getBranchScope} from '@/lib/branch-access';

const schema=z.object({
  type:z.string().min(2).max(40),
  title:z.string().trim().min(2).max(180),
  reason:z.string().trim().max(4000).optional(),
  payload:z.unknown().optional(),
  targetEntityType:z.string().max(60).optional(),
  targetEntityId:z.string().max(120).optional(),
  branchId:z.string().max(100).optional(),
});

export async function POST(req:Request){
  const session=await user();
  if(!session)return NextResponse.json({error:'يجب تسجيل الدخول'},{status:401});
  const body=schema.parse(await req.json());
  try{
    const id=await createOfficeRequest({...body,session});
    await notifySenior('طلب جديد في المكتب',body.title,'/admin/office').catch(()=>undefined);
    return NextResponse.json({ok:true,requestId:id,requiresApproval:true});
  }catch(error){
    return NextResponse.json({error:error instanceof Error?error.message:'تعذر تحديد فرع الطلب.'},{status:400});
  }
}

export async function GET(req:Request){
  const session=await user();
  if(!session)return NextResponse.json({error:'يجب تسجيل الدخول'},{status:401});
  const senior=await isSeniorManagement(session);
  const scope=await getBranchScope(session);
  const url=new URL(req.url);
  const status=url.searchParams.get('status')||'PENDING';
  const requestedBranchId=url.searchParams.get('branchId');
  let branchId=requestedBranchId;
  if(!senior){
    const financeBranchIds=scope.financeManagerBranchIds;
    const officeBranchIds=scope.officeManagerBranchIds;
    if(!branchId&&financeBranchIds.length+officeBranchIds.length===1)branchId=financeBranchIds[0]||officeBranchIds[0];
    if(!branchId||(!financeBranchIds.includes(branchId)&&!officeBranchIds.includes(branchId))){
      return NextResponse.json({error:'حدد فرعاً تملك صلاحية إدارته.'},{status:403});
    }
  }
  const canSeeFinance=senior||!!(branchId&&scope.financeManagerBranchIds.includes(branchId));
  const rows=branchId
    ? await prisma.$queryRawUnsafe<Array<Record<string,unknown>>>(
        `SELECT r.*,u."name" AS requester_user_name,l."fullName" AS requester_lawyer_name
         FROM "office_requests" r
         LEFT JOIN "users" u ON u."id"=r."requested_by_user_id"
         LEFT JOIN "lawyers" l ON l."id"=r."requested_by_lawyer_id"
         WHERE ($1='ALL' OR r."status"=$1) AND r."branch_id"=$2 ${canSeeFinance?'':'AND r."type"<>'FINANCE'}
         ORDER BY r."created_at" DESC LIMIT 300`,
        status,branchId,
      )
    : senior
      ? await prisma.$queryRawUnsafe<Array<Record<string,unknown>>>(
          `SELECT r.*,u."name" AS requester_user_name,l."fullName" AS requester_lawyer_name
           FROM "office_requests" r
           LEFT JOIN "users" u ON u."id"=r."requested_by_user_id"
           LEFT JOIN "lawyers" l ON l."id"=r."requested_by_lawyer_id"
           WHERE ($1='ALL' OR r."status"=$1)
           ORDER BY r."created_at" DESC LIMIT 300`,
          status,
        )
      : [];
  return NextResponse.json({requests:rows,branchId});
}
