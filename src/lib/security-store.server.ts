import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getRequest } from '@tanstack/react-start/server';
import type { Database, Json } from '@/integrations/supabase/types';
import { canPerformAction, POLICY_EDIT_DENIED_MESSAGE, type WorkspaceRole } from './workspace-auth';
import { DEFAULT_HIRING_POLICY, hiringPolicySchema } from './hiring-policy';
import { DEFAULT_COMPANY_GUIDE } from './onboarding';
import type { WorkspaceSnapshotDto, AdminUsersAndStatusDto, SystemStatusDto } from './workspace-security.types';
import type * as Legacy from '@/test/helpers/security-store';

export type AuthenticatedIdentity = Legacy.AuthenticatedIdentity;
export type UserProfileRecord = Legacy.UserProfileRecord;
export type CompanyMembershipRecord = Legacy.CompanyMembershipRecord;
export type ServerCompanyRecord = Legacy.ServerCompanyRecord;
export type ServerJobTemplateRecord = Legacy.ServerJobTemplateRecord;
export type PolicyVersionRecord = Legacy.PolicyVersionRecord;
export type JobApplicationRecord = Legacy.JobApplicationRecord;
export type OwnerNotificationRecord = Legacy.OwnerNotificationRecord;
export type ServerAuditLogRecord = Legacy.ServerAuditLogRecord;
export type ServerAuditAction = Legacy.ServerAuditAction;
export const APPROVED_COMPANY_MANAGER_EMAIL = 'ebraheemadel@gmail.com';
export const APPROVED_HR_STAFF_EMAIL = 'mohammed@gmail.com';
export const MAIN_COMPANY_ID = 'comp-nukhba';
export const GENERAL_APPLICATION_JOB_ID = 'job-general-nukhba';
type Tables = Database['public']['Tables'];
type Params<K extends keyof typeof Legacy> = typeof Legacy[K] extends (...args: infer A) => unknown ? A[0] : never;

async function storageData<T>(operation: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const result = await operation;
  if (result.error) throw result.error;
  if (result.data === null) throw new Error('تعذّر الوصول إلى الملف.');
  return result.data;
}
function makeClient(token?: string): SupabaseClient<Database> {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('خدمة البيانات غير متاحة حالياً.');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set('apikey', key);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      else if (key.startsWith('sb_')) headers.delete('Authorization');
      return fetch(input, { ...init, headers });
    } },
  });
}
function requestToken(request: Request): string {
  const auth = request.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ') || !auth.slice(7).trim()) throw new Error('Unauthorized');
  return auth.slice(7).trim();
}
export async function verifyBearerRequestUser(request: Request): Promise<AuthenticatedIdentity> {
  const token = requestToken(request);
  const { data, error } = await makeClient(token).auth.getUser(token);
  if (error || !data.user?.email_confirmed_at) throw new Error('Unauthorized');
  const u = data.user;
  return { userId: u.id, email: u.email ?? '', fullName: String(u.user_metadata['full_name'] ?? u.user_metadata['name'] ?? u.email?.split('@')[0] ?? 'مستخدم نخبة'), avatarUrl: typeof u.user_metadata['avatar_url'] === 'string' ? u.user_metadata['avatar_url'] : null };
}
async function userClient(identity?: AuthenticatedIdentity) {
  const request = getRequest();
  const verified = await verifyBearerRequestUser(request);
  if (identity && verified.userId !== identity.userId) throw new Error('Unauthorized');
  return { client: makeClient(requestToken(request)), identity: verified };
}
function roleFromDb(role: string | undefined): WorkspaceRole {
  return role === 'system_admin' || role === 'hr_admin' || role === 'hiring_manager' ? role : 'candidate';
}
function companyDto(row: Tables['companies']['Row']): ServerCompanyRecord {
  const policy = hiringPolicySchema.safeParse(row.hiring_policy);
  return { id: row.id, profile: { companyName: row.name, department: row.department, hiringManager: row.hiring_manager, cityOrRef: row.city_or_ref, closingNotes: row.closing_notes }, handbook: row.handbook, hiringPolicy: policy.success ? policy.data : DEFAULT_HIRING_POLICY, ownerUserId: row.owner_user_id, updatedAt: row.updated_at };
}
function jobDto(row: Tables['job_templates']['Row']): ServerJobTemplateRecord {
  return { id: row.id, companyId: row.company_id, title: row.title, department: row.department, requirements: row.requirements, handbook: row.handbook, isActive: row.is_active, createdBy: row.created_by, updatedAt: row.updated_at };
}
function versionDto(row: Tables['policy_versions']['Row']): PolicyVersionRecord {
  return { id: row.id, companyId: row.company_id, policyType: row.policy_type === 'hiring_policy' ? 'hiring_policy' : 'handbook', versionNumber: row.version_number, changedByUserId: row.changed_by, changedByName: row.changed_by_name, changedByEmail: row.changed_by_email, previousContent: row.previous_content, newContent: row.new_content, changeSummary: row.change_summary, createdAt: row.created_at };
}
function applicationDto(row: Tables['applications']['Row']): JobApplicationRecord {
  return { id: row.id, companyId: row.company_id, referenceNumber: row.reference_number, jobId: row.job_id, jobTitle: row.job_title, applicantUserId: row.applicant_user_id, applicantName: row.applicant_name, applicantEmail: row.applicant_email, applicantPhone: row.applicant_phone, coverNote: row.cover_note, cvText: row.cv_text, resumeStoragePath: row.resume_storage_path, resumeFileName: row.resume_file_name, resumeMimeType: row.resume_mime_type, status: row.status === 'reviewed' || row.status === 'shortlisted' || row.status === 'rejected' ? row.status : 'new', createdAt: row.created_at };
}
function auditDto(row: Tables['audit_logs']['Row']): ServerAuditLogRecord {
  const action: ServerAuditAction = row.action === 'view' || row.action === 'create' || row.action === 'edit' || row.action === 'delete' || row.action === 'bulk_delete' || row.action === 'export' || row.action === 'purge_expired' || row.action === 'revert' ? row.action : 'upload';
  return { id: row.id, companyId: row.company_id, actorUserId: row.actor_user_id, actorName: row.actor_name, actorEmail: row.actor_email, actorRole: row.actor_role, action, targetLabel: row.target_label, details: row.details, createdAt: row.created_at };
}
export async function ensureAuthenticatedProfile(identity: AuthenticatedIdentity) {
  const { client, identity: verified } = await userClient(identity);
  await client.rpc('reconcile_verified_identity').throwOnError();
  const [prof, roles, member, settings] = await Promise.all([
    client.from('profiles').select('*').eq('id', verified.userId).single().throwOnError(),
    client.from('user_roles').select('role').eq('user_id', verified.userId).limit(10).throwOnError(),
    client.from('company_memberships').select('*').eq('user_id', verified.userId).maybeSingle().throwOnError(),
    client.from('app_settings').select('value').eq('key', 'admin_bootstrap_done').maybeSingle().throwOnError(),
  ]);
  const row = prof.data;
  if (!row) throw new Error('تعذّر تحميل ملف المستخدم.');
  const role = roleFromDb(roles.data?.find(r => r.role === 'system_admin')?.role ?? roles.data?.find(r => r.role === 'hr_admin')?.role ?? roles.data?.find(r => r.role === 'hiring_manager')?.role);
  const profile: UserProfileRecord = { id: row.id, email: row.email, fullName: row.full_name, avatarUrl: row.avatar_url, jobTitle: row.job_title, createdAt: row.created_at, updatedAt: row.updated_at };
  const m = member.data;
  const membership: CompanyMembershipRecord | null = m && role !== 'candidate' ? { companyId: m.company_id, userId: m.user_id, role: roleFromDb(m.role), createdAt: m.created_at } : null;
  return { profile, role, roles: role === 'candidate' ? [] : [role], membership, hasAssignedRole: role !== 'candidate', adminBootstrapDone: settings.data?.value ?? false };
}
async function requireMember(identity: AuthenticatedIdentity, companyId?: string, action?: Parameters<typeof canPerformAction>[1]) {
  const access = await ensureAuthenticatedProfile(identity);
  const { client, identity: verified } = await userClient(identity);
  const cid = companyId ?? access.membership?.companyId;
  if (!cid || !access.membership) throw new Error('ليس لديك عضوية مفعّلة في هذه الشركة.');
  const { data: allowed } = await client.rpc('has_company_role', { _user_id: verified.userId, _company_id: cid, _roles: ['system_admin','hr_admin','hiring_manager'] }).throwOnError();
  if (!allowed) throw new Error('غير مصرح لك بالوصول إلى بيانات شركة أخرى.');
  const role = access.membership.companyId === cid ? access.membership.role : access.role;
  if (action && !canPerformAction(role, action)) throw new Error(POLICY_EDIT_DENIED_MESSAGE);
  const { data: row } = await client.from('companies').select('*').eq('id', cid).single().throwOnError();
  if (!row) throw new Error('الشركة المطلوبة غير موجودة.');
  return { ...access, client, identity: verified, role, company: companyDto(row) };
}
async function privilegedAdmin(identity: AuthenticatedIdentity, companyId?: string) {
  const access = await requireMember(identity, companyId, 'manage_members');
  const { data: allowed } = await access.client.rpc('has_role', { _user_id: access.identity.userId, _role: 'system_admin' }).throwOnError();
  if (!allowed) throw new Error('Forbidden');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { ...access, admin: supabaseAdmin };
}
function signingSecret() {
  const secret = process.env['NUKHBA_SIGNING_SECRET'] || process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!secret) throw new Error('خدمة الروابط الآمنة غير متاحة.');
  return secret;
}
function sign(payload: object) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${crypto.createHmac('sha256', signingSecret()).update(data).digest('base64url')}`;
}
function readSigned(token: string): unknown {
  const [data, signature] = token.split('.');
  if (!data || !signature) return null;
  const expected = crypto.createHmac('sha256', signingSecret()).update(data).digest('base64url');
  if (expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  try { return JSON.parse(Buffer.from(data, 'base64url').toString()); } catch { return null; }
}
export function createSignedResumeToken(params: Params<'createSignedResumeToken'>) {
  return sign({ ...params, exp: Date.now() + Math.min(3600, Math.max(30, params.ttlSeconds ?? 300)) * 1000 });
}
export async function createSignedResumeUrlForMember(params: Params<'createSignedResumeUrlForMember'>) {
  const { identity } = await userClient();
  if (identity.userId !== params.userId || !params.storagePath.startsWith(`${params.companyId}/`)) throw new Error('Forbidden');
  await requireMember(identity, params.companyId, 'view_applications');
  return `/api/resumes/download?token=${encodeURIComponent(createSignedResumeToken(params))}`;
}
async function publicJobs() {
  const { data } = await makeClient().rpc('list_public_jobs').throwOnError();
  return (data ?? []).map(j => ({ jobId: j.job_id, title: j.title, department: j.department, requirements: j.requirements, companyName: j.company_name, cityOrRef: j.city_or_ref }));
}
export async function getPublicJobPosting(jobId: string) { return (await publicJobs()).find(j => j.jobId === jobId) ?? null; }
export async function getAuthenticatedWorkspaceSnapshot(identity: AuthenticatedIdentity, requestedCompanyId?: string): Promise<WorkspaceSnapshotDto> {
  const access = await ensureAuthenticatedProfile(identity);
  const { client } = await userClient(identity);
  const empty = { authenticated: true as const, ...access, hasCompanyMembership: false, activeCompany: null, companies: [], policyVersions: [], applications: [], notifications: [], unreadCount: 0, auditLogs: [], members: [], pendingMembers: [] };
  if (!access.membership) {
    const { data } = await client.from('applications').select('*').eq('applicant_user_id', identity.userId).order('created_at', { ascending: false }).limit(200).throwOnError();
    return { ...empty, candidatePortalJobs: await publicJobs(), myApplications: (data ?? []).map(r => ({ id: r.id, referenceNumber: r.reference_number, jobTitle: r.job_title, resumeFileName: r.resume_file_name, status: applicationDto(r).status, createdAt: r.created_at })) };
  }
  const { data: companies } = await client.from('companies').select('*').order('created_at').limit(200).throwOnError();
  const cid = companies?.find(c => c.id === requestedCompanyId)?.id ?? access.membership.companyId;
  const member = await requireMember(identity, cid);
  const canView = canPerformAction(member.role, 'view_applications');
  const [jobs, versions, applications, notifications, audits, memberships, profiles, pending] = await Promise.all([
    client.from('job_templates').select('*').in('company_id', (companies ?? []).map(c => c.id)).order('updated_at', { ascending: false }).limit(500).throwOnError(),
    client.from('policy_versions').select('*').eq('company_id',cid).order('version_number',{ascending:false}).limit(200).throwOnError(),
    client.from('applications').select('*').eq('company_id',cid).order('created_at',{ascending:false}).limit(canView ? 200 : 0).throwOnError(),
    client.from('notifications').select('*').eq('company_id',cid).order('created_at',{ascending:false}).limit(canView ? 200 : 0).throwOnError(),
    client.from('audit_logs').select('*').eq('company_id',cid).order('created_at',{ascending:false}).limit(canPerformAction(member.role,'view_audit_log') ? 200 : 0).throwOnError(),
    client.from('company_memberships').select('*').eq('company_id',cid).limit(200).throwOnError(),
    client.from('profiles').select('*').order('created_at').limit(500).throwOnError(),
    client.from('staff_email_roles').select('*').eq('company_id',cid).limit(200).throwOnError(),
  ]);
  const formatted = (companies ?? []).map(c => ({ ...companyDto(c), jobTemplates: (jobs.data ?? []).filter(j => j.company_id === c.id).map(jobDto) }));
  const signed = (path: string) => `/api/resumes/download?token=${encodeURIComponent(createSignedResumeToken({ userId: identity.userId, companyId: cid, storagePath: path }))}`;
  const notificationDtos = (notifications.data ?? []).map(n => ({ id:n.id, companyId:n.company_id, applicationId:n.application_id ?? '', candidateName:n.candidate_name, jobTitle:n.job_title, referenceNumber:n.reference_number, resumeStoragePath:n.resume_storage_path, isRead:n.is_read, createdAt:n.created_at, signedResumeUrl:signed(n.resume_storage_path) }));
  return { ...empty, role: member.role, hasCompanyMembership: true, activeCompany: formatted.find(c => c.id === cid) ?? null, companies: formatted, policyVersions:(versions.data ?? []).map(versionDto), applications:(applications.data ?? []).map(a => ({...applicationDto(a),signedResumeUrl:signed(a.resume_storage_path)})), notifications:notificationDtos, unreadCount:notificationDtos.filter(n=>!n.isRead).length, auditLogs:(audits.data ?? []).map(auditDto), members:canPerformAction(member.role,'manage_members') ? (memberships.data ?? []).map(m => { const p=profiles.data?.find(p=>p.id===m.user_id); return {userId:m.user_id,email:p?.email ?? '',fullName:p?.full_name ?? '',role:roleFromDb(m.role),createdAt:m.created_at}; }) : [], pendingMembers:(pending.data ?? []).map(p=>({email:p.email,role:roleFromDb(p.role)})) };
}
export async function logAuditFromServerFn(params: Params<'logAuditFromServerFn'>): Promise<ServerAuditLogRecord> {
  const { client, identity, role } = await requireMember(params.identity, params.companyId);
  const { data } = await client.from('audit_logs').insert({ id:crypto.randomUUID(),company_id:params.companyId,actor_user_id:identity.userId,actor_name:identity.fullName,actor_email:identity.email,actor_role:role,action:params.action,target_label:params.targetLabel,details:params.details }).select().single().throwOnError();
  if (!data) throw new Error('تعذّر تسجيل العملية.');
  return auditDto(data);
}
async function savePolicy(identity: AuthenticatedIdentity, companyId: string, kind: 'handbook'|'hiring_policy', value: string, summary: string, action: 'edit'|'revert'='edit') {
  const access = await requireMember(identity,companyId,action==='revert' ? 'revert_policies' : 'edit_policies');
  const { data: version } = await access.client.rpc('save_company_policy', { _company_id:companyId,_kind:kind,_content:value,_summary:summary,_action:action }).throwOnError();
  const first = version?.[0];
  if (!first) throw new Error('تعذّر حفظ السياسة.');
  return { version:versionDto(first), handbook:kind==='handbook' ? value : access.company.handbook, hiringPolicy:kind==='hiring_policy' ? hiringPolicySchema.parse(JSON.parse(value)) : access.company.hiringPolicy };
}
export async function updateCompanyHandbookServer(params: Params<'updateCompanyHandbookServer'>) { return savePolicy(params.identity,params.companyId,'handbook',params.handbook.trim(),params.summary ?? 'تحديث دليل الشركة'); }
export async function updateCompanyHiringPolicyServer(params: Params<'updateCompanyHiringPolicyServer'>) { return savePolicy(params.identity,params.companyId,'hiring_policy',JSON.stringify(params.hiringPolicy),params.summary ?? 'تحديث سياسة التوظيف'); }
export async function revertPolicyVersionServer(params: Params<'revertPolicyVersionServer'>) {
  const { client } = await requireMember(params.identity,params.companyId,'revert_policies');
  const { data } = await client.from('policy_versions').select('*').eq('id',params.versionId).eq('company_id',params.companyId).single().throwOnError();
  if (!data) throw new Error('الإصدار المطلوب غير موجود.');
  const kind = data.policy_type==='handbook' ? 'handbook' : 'hiring_policy';
  return {...await savePolicy(params.identity,params.companyId,kind,data.previous_content,`استرجاع المحتوى لما قبل الإصدار #${data.version_number}`,'revert'),policyType:kind};
}
export async function updateCompanyProfileServer(params: Params<'updateCompanyProfileServer'>) {
  const { client }=await requireMember(params.identity,params.companyId,'edit_policies');
  const p=params.profilePatch;
  await client.from('companies').update({name:p.companyName,department:p.department,hiring_manager:p.hiringManager,city_or_ref:p.cityOrRef,closing_notes:p.closingNotes,updated_at:new Date().toISOString()}).eq('id',params.companyId).throwOnError();
  await logAuditFromServerFn({identity:params.identity,companyId:params.companyId,action:'edit',targetLabel:p.companyName,details:'تحديث بيانات الشركة'}); return p;
}
export async function upsertCompanyJobTemplateServer(params: Params<'upsertCompanyJobTemplateServer'>) {
  const { client,identity }=await requireMember(params.identity,params.companyId,'manage_jobs');
  const id=params.editingId ?? `job-${crypto.randomUUID()}`;
  if(params.editingId) { const {data}=await client.from('job_templates').select('company_id').eq('id',id).single().throwOnError(); if(data?.company_id!==params.companyId)throw new Error('لا يمكن تعديل وظيفة تابعة لشركة أخرى.'); }
  const {data}=await client.from('job_templates').upsert({id,company_id:params.companyId,...params.input,created_by:identity.userId,updated_at:new Date().toISOString()}).select().single().throwOnError();
  if(!data)throw new Error('تعذّر حفظ الوظيفة.');
  await logAuditFromServerFn({identity,companyId:params.companyId,action:params.editingId?'edit':'create',targetLabel:data.title,details:'حفظ مسمى وظيفي'});return jobDto(data);
}
export async function deleteCompanyJobTemplateServer(params: Params<'deleteCompanyJobTemplateServer'>) {
  const {client}=await requireMember(params.identity,params.companyId,'delete_jobs');
  await client.from('job_templates').delete().eq('id',params.jobId).eq('company_id',params.companyId).throwOnError();
  await logAuditFromServerFn({identity:params.identity,companyId:params.companyId,action:'delete',targetLabel:params.jobId,details:'حذف مسمى وظيفي'});
}
export async function createCompanyWorkspaceServer(params: Params<'createCompanyWorkspaceServer'>) {
  const {client,identity}=await requireMember(params.identity,undefined,'manage_companies');
  const {data}=await client.from('companies').insert({id:`comp-${crypto.randomUUID()}`,name:params.input.companyName,department:params.input.department ?? 'إدارة الموارد البشرية',hiring_manager:params.input.hiringManager ?? identity.fullName,city_or_ref:params.input.cityOrRef ?? 'الرياض',handbook:params.input.handbook ?? DEFAULT_COMPANY_GUIDE,hiring_policy:DEFAULT_HIRING_POLICY,owner_user_id:identity.userId}).select().single().throwOnError();
  if(!data)throw new Error('تعذّر إنشاء الشركة.');
  await logAuditFromServerFn({identity,companyId:data.id,action:'create',targetLabel:data.name,details:'إنشاء شركة جديدة'});return companyDto(data);
}
export async function assignMemberRoleServer(params: Params<'assignMemberRoleServer'>) {
  const {client}=await privilegedAdmin(params.identity,params.companyId);
  const {data}=await client.rpc('assign_company_role',{_company_id:params.companyId,_email:params.targetEmail.trim().toLowerCase(),_role:params.targetRole==='candidate'?'viewer':params.targetRole}).throwOnError();
  return {email:params.targetEmail.trim().toLowerCase(),role:params.targetRole,status:data==='assigned'?'assigned' as const:'pending' as const};
}
export async function updateUserRoleByIdServer(params: Params<'updateUserRoleByIdServer'>) {
  const {client}=await privilegedAdmin(params.identity,params.companyId);
  const {data:profile}=await client.from('profiles').select('*').eq('id',params.targetUserId).single().throwOnError();
  if(!profile)throw new Error('المستخدم المطلوب غير موجود.');
  await assignMemberRoleServer({identity:params.identity,companyId:params.companyId ?? MAIN_COMPANY_ID,targetEmail:profile.email,targetRole:params.targetRole});
  const {data:m}=await client.from('company_memberships').select('company_id').eq('user_id',profile.id).maybeSingle().throwOnError();
  return {userId:profile.id,email:profile.email,fullName:profile.full_name,avatarUrl:profile.avatar_url,roles:[params.targetRole],primaryRole:params.targetRole,companyId:m?.company_id ?? null,createdAt:profile.created_at,updatedAt:new Date().toISOString()};
}
export async function markNotificationReadServer(params: Params<'markNotificationReadServer'>) {
  const {client}=await requireMember(params.identity,params.companyId,'view_applications');
  let q=client.from('notifications').update({is_read:true}).eq('company_id',params.companyId);
  if(params.notificationId)q=q.eq('id',params.notificationId);
  await q.throwOnError();
}
export async function deleteApplicationServer(params: Params<'deleteApplicationServer'>) {
  const {client}=await requireMember(params.identity,params.companyId,'delete_records');
  const {data:app}=await client.from('applications').select('*').eq('id',params.applicationId).eq('company_id',params.companyId).single().throwOnError();
  if(!app)throw new Error('طلب التوظيف غير موجود.');
  await client.rpc('delete_company_application',{_company_id:params.companyId,_application_id:params.applicationId}).throwOnError();
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  await storageData(supabaseAdmin.storage.from('resumes').remove([app.resume_storage_path]));
}
export async function getSystemStatusServer(identity: AuthenticatedIdentity): Promise<SystemStatusDto> {
  const {client}=await privilegedAdmin(identity);
  const access=await ensureAuthenticatedProfile(identity);
  const key=process.env['SUPABASE_PUBLISHABLE_KEY']; const url=process.env['SUPABASE_URL'];
  let enabled=false;
  if(key&&url) {const response=await fetch(`${url}/auth/v1/settings`,{headers:{apikey:key}});const settings:unknown=await response.json();enabled=typeof settings==='object'&&settings!==null&&'external' in settings&&typeof settings.external==='object'&&settings.external!==null&&'google' in settings.external&&settings.external.google===true;}
  void client;
  return {supabaseUrlSet:Boolean(url),supabaseAnonKeySet:Boolean(key),supabaseServiceRoleSet:Boolean(process.env['SUPABASE_SERVICE_ROLE_KEY']),googleProviderEnabled:enabled,googleProviderMessage:enabled?'تسجيل الدخول عبر Google جاهز.':'تعذّر التحقق من Google.',adminBootstrapDone:access.adminBootstrapDone,userId:identity.userId,userEmail:identity.email,roles:access.roles};
}
export async function getAdminUsersAndStatusServer(identity: AuthenticatedIdentity): Promise<AdminUsersAndStatusDto> {
  const {client}=await privilegedAdmin(identity);
  const [p,r,m,c]=await Promise.all([client.from('profiles').select('*').order('created_at',{ascending:false}).limit(500).throwOnError(),client.from('user_roles').select('*').limit(500).throwOnError(),client.from('company_memberships').select('*').limit(500).throwOnError(),client.from('companies').select('id,name').limit(200).throwOnError()]);
  return {users:(p.data??[]).map(u=>{const assigned=(r.data??[]).filter(r=>r.user_id===u.id).map(r=>roleFromDb(r.role));return {userId:u.id,email:u.email,fullName:u.full_name,avatarUrl:u.avatar_url,roles:assigned,primaryRole:assigned[0]??null,companyId:m.data?.find(m=>m.user_id===u.id)?.company_id??null,createdAt:u.created_at,updatedAt:u.updated_at};}),companies:c.data??[],systemStatus:await getSystemStatusServer(identity)};
}
import { z } from 'zod';
const captchaPayload=z.object({nonce:z.string(),ans:z.number(),exp:z.number()});
const resumePayload=z.object({companyId:z.string(),storagePath:z.string(),userId:z.string(),exp:z.number()});
export function createPublicCaptchaChallenge() {
  const a=crypto.randomInt(2,10), b=crypto.randomInt(1,10);
  const arabic=(n:number)=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]??d);
  return {token:sign({nonce:crypto.randomUUID(),ans:a+b,exp:Date.now()+600000}),question:`تحقق أمني: كم ناتج ${arabic(a)} + ${arabic(b)}؟`};
}
export async function verifyPublicCaptchaChallenge(token:string,answer:string) {
  const parsed=captchaPayload.safeParse(readSigned(token));
  if(!parsed.success||parsed.data.exp<Date.now())return {ok:false as const,error:'رمز التحقق الأمني غير صالح أو انتهت صلاحيته.'};
  const n=Number(answer.trim().replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
  if(n!==parsed.data.ans)return {ok:false as const,error:'إجابة التحقق الأمني غير صحيحة.'};
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data}=await supabaseAdmin.rpc('consume_captcha_nonce',{_nonce:parsed.data.nonce,_expiry:parsed.data.exp}).throwOnError();
  return data?{ok:true as const}:{ok:false as const,error:'تم استخدام رمز التحقق هذا مسبقاً.'};
}
export async function checkPublicApplyRateLimit(key:string,maxRequests=5,windowMs=600000) {
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data}=await supabaseAdmin.rpc('consume_apply_rate_limit',{_key:crypto.createHash('sha256').update(key).digest('hex'),_max:maxRequests,_window:windowMs}).throwOnError();
  return data?{ok:false as const,retryAfterSeconds:data}:{ok:true as const};
}
const submissionInput=z.object({applicantName:z.string().trim().min(2).max(160),applicantEmail:z.string().trim().email().max(254),applicantPhone:z.string().max(40),coverNote:z.string().max(2000),cvText:z.string().max(100000),fileName:z.string().min(1).max(255),mimeType:z.string().max(150)});
async function saveApplication(params: z.infer<typeof submissionInput>&{jobId:string,fileBytes:Uint8Array,applicantUserId?:string}) {
  const clean=submissionInput.parse(params);
  if(params.fileBytes.byteLength===0||params.fileBytes.byteLength>8*1024*1024)throw new Error('حجم ملف السيرة الذاتية غير صالح.');
  if(!/\.(pdf|docx|txt|md)$/i.test(clean.fileName))throw new Error('صيغة الملف غير مدعومة.');
  const posting=await getPublicJobPosting(params.jobId);
  if(!posting)throw new Error('الوظيفة المطلوبة غير متاحة.');
  // Only a validated public submission or verified applicant reaches this privileged operation.
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:job}=await supabaseAdmin.from('job_templates').select('id,company_id,title').eq('id',params.jobId).eq('is_active',true).single().throwOnError();
  if(!job)throw new Error('الوظيفة غير موجودة.');
  const id=crypto.randomUUID();const now=new Date().toISOString();
  const reference=`NKH-${now.slice(0,10).replace(/-/g,'')}-${crypto.randomUUID().slice(0,5).toUpperCase()}`;
  const fileName=clean.fileName.replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g,'_').slice(0,80);
  const path=`${job.company_id}/${id}/${fileName}`;
  await storageData(supabaseAdmin.storage.from('resumes').upload(path,params.fileBytes,{contentType:clean.mimeType,upsert:false}));
  const record:Tables['applications']['Insert']={id,reference_number:reference,company_id:job.company_id,job_id:job.id,job_title:job.title,applicant_user_id:params.applicantUserId??null,applicant_name:clean.applicantName,applicant_email:clean.applicantEmail.toLowerCase(),applicant_phone:clean.applicantPhone,cover_note:clean.coverNote,cv_text:clean.cvText,resume_storage_path:path,resume_file_name:fileName,resume_mime_type:clean.mimeType,status:'new',created_at:now};
  try {await supabaseAdmin.rpc('save_job_application',{_record:record as Json}).throwOnError();}
  catch(e){await supabaseAdmin.storage.from('resumes').remove([path]);throw e;}
  return {applicationId:id,referenceNumber:reference,jobTitle:job.title,companyName:posting.companyName,createdAt:now};
}
export async function submitPublicApplicationServer(params: Params<'submitPublicApplicationServer'>) {
  const rate=await checkPublicApplyRateLimit(params.clientKey);
  if(!rate.ok)throw new Error(`تم تجاوز الحد المسموح. حاول بعد ${rate.retryAfterSeconds} ثانية.`);
  const captcha=await verifyPublicCaptchaChallenge(params.captchaToken,params.captchaAnswer);
  if(!captcha.ok)throw new Error(captcha.error);
  return saveApplication(params);
}
export async function submitCandidateCvServer(params: Params<'submitCandidateCvServer'>) {
  const {identity}=await userClient(params.identity);
  await ensureAuthenticatedProfile(identity);
  const rate=await checkPublicApplyRateLimit(`cand::${identity.userId}`,10);
  if(!rate.ok)throw new Error(`تم تجاوز الحد المسموح. حاول بعد ${rate.retryAfterSeconds} ثانية.`);
  const publicJob=params.jobId?await getPublicJobPosting(params.jobId):null;
  const selected=publicJob?.jobId??GENERAL_APPLICATION_JOB_ID;
  const {client}=await userClient(identity);
  const {data:job}=await client.from('job_templates').select('company_id').eq('id',selected).single().throwOnError();
  const jobId=job?.company_id===MAIN_COMPANY_ID?selected:GENERAL_APPLICATION_JOB_ID;
  return saveApplication({...params,jobId,applicantEmail:identity.email,applicantUserId:identity.userId});
}
export async function verifyAndReadPrivateResumeAsync(params: Params<'verifyAndReadPrivateResumeAsync'>) {
  const parsed=resumePayload.safeParse(readSigned(params.token));
  if(!parsed.success||parsed.data.exp<Date.now()||!parsed.data.storagePath.startsWith(`${parsed.data.companyId}/`))throw new Error('رابط السيرة الذاتية غير صالح أو انتهت صلاحيته.');
  const p=parsed.data;
  let requester=p.userId;
  if(getRequest().headers.has('authorization'))requester=(await verifyBearerRequestUser(getRequest())).userId;
  // Signature authorizes this download capability; re-check durable membership before storage access.
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:allowed}=await supabaseAdmin.rpc('has_company_role',{_user_id:requester,_company_id:p.companyId,_roles:['system_admin','hr_admin','hiring_manager']}).throwOnError();
  if(!allowed)throw new Error('غير مصرح لك بعرض ملفات السير الذاتية.');
  const data=await storageData(supabaseAdmin.storage.from('resumes').download(p.storagePath));
  if(!data)throw new Error('ملف السيرة الذاتية غير موجود.');
  await supabaseAdmin.from('audit_logs').insert({id:crypto.randomUUID(),company_id:p.companyId,actor_user_id:requester,actor_name:'عضو مصرح',actor_role:'staff',action:'view',target_label:p.storagePath,details:'فتح ملف سيرة ذاتية عبر رابط موقّع مؤقت'}).throwOnError();
  return {fileName:p.storagePath.split('/').pop()??'resume.pdf',mimeType:data.type||'application/octet-stream',bytes:new Uint8Array(await data.arrayBuffer())};
}
export async function setStaffPasswordServer(params: { identity: AuthenticatedIdentity; companyId: string; targetEmail: string; password: string }) {
  const { admin } = await privilegedAdmin(params.identity, params.companyId);
  const email = params.targetEmail.trim().toLowerCase();
  const { data: staff } = await admin.from('staff_email_roles').select('email').eq('email', email).maybeSingle().throwOnError();
  if (!staff) throw new Error('أضف هذا البريد أولاً كمدير أو HR ثم عيّن كلمة المرور.');
  const { data: existing } = await admin.from('profiles').select('id').ilike('email', email).maybeSingle().throwOnError();
  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, { password: params.password });
    if (error) throw new Error('تعذّر تحديث كلمة المرور.');
    return { status: 'updated' as const };
  }
  await admin.from('staff_email_roles').update({ allow_password_signup: true }).eq('email', email).throwOnError();
  const { error } = await admin.auth.admin.createUser({ email, password: params.password, email_confirm: true });
  if (error) { await admin.from('staff_email_roles').update({ allow_password_signup: false }).eq('email', email); throw new Error('تعذّر إنشاء الحساب.'); }
  return { status: 'created' as const };
}
