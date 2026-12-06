import type { CompanyProfile } from "@/lib/company-profile";
import type { HiringPolicy } from "@/lib/hiring-policy";
import type { JobTemplate } from "@/lib/job-templates";
import type { WorkspaceRole } from "@/lib/workspace-auth";

export type UserProfileDto = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  jobTitle: string;
  createdAt: string;
  updatedAt: string;
};

export type CompanyJobDto = JobTemplate & {
  companyId: string;
  isActive: boolean;
  createdBy: string | null;
};

export type CompanyDto = {
  id: string;
  profile: CompanyProfile;
  handbook: string;
  hiringPolicy: HiringPolicy;
  jobTemplates: CompanyJobDto[];
  updatedAt: string;
};

export type PolicyVersionDto = {
  id: string;
  companyId: string;
  policyType: "handbook" | "hiring_policy";
  versionNumber: number;
  changedByUserId: string;
  changedByName: string;
  changedByEmail: string;
  previousContent: string;
  newContent: string;
  changeSummary: string;
  createdAt: string;
};

export type ApplicationDto = {
  id: string;
  referenceNumber: string;
  companyId: string;
  jobId: string;
  jobTitle: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  coverNote: string;
  cvText: string;
  resumeStoragePath: string;
  resumeFileName: string;
  resumeMimeType: string;
  status: "new" | "reviewed" | "shortlisted" | "rejected";
  createdAt: string;
  signedResumeUrl: string;
};

export type NotificationDto = {
  id: string;
  companyId: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  referenceNumber: string;
  resumeStoragePath: string;
  isRead: boolean;
  createdAt: string;
  signedResumeUrl: string;
};

export type ServerAuditAction =
  | "upload"
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "bulk_delete"
  | "export"
  | "purge_expired"
  | "revert";

export type ServerAuditLogDto = {
  id: string;
  companyId: string;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: ServerAuditAction;
  targetLabel: string;
  details: string;
  createdAt: string;
};

export type CompanyMemberDto = {
  userId: string;
  email: string;
  fullName: string;
  role: WorkspaceRole;
  createdAt: string;
};

export type PendingCompanyMemberDto = {
  email: string;
  role: WorkspaceRole;
};

export type CandidatePortalJobDto = {
  jobId: string;
  title: string;
  department: string;
  requirements: string;
  companyName: string;
  cityOrRef: string;
};

export type CandidateOwnApplicationDto = {
  id: string;
  referenceNumber: string;
  jobTitle: string;
  resumeFileName: string;
  status: "new" | "reviewed" | "shortlisted" | "rejected";
  createdAt: string;
};

export type WorkspaceSnapshotDto = {
  authenticated: true;
  hasCompanyMembership: boolean;
  hasAssignedRole: boolean;
  adminBootstrapDone: boolean;
  profile: UserProfileDto;
  role: WorkspaceRole;
  roles: WorkspaceRole[];
  activeCompany: CompanyDto | null;
  companies: CompanyDto[];
  policyVersions: PolicyVersionDto[];
  applications: ApplicationDto[];
  notifications: NotificationDto[];
  unreadCount: number;
  auditLogs: ServerAuditLogDto[];
  members: CompanyMemberDto[];
  pendingMembers?: PendingCompanyMemberDto[];
  candidatePortalJobs?: CandidatePortalJobDto[];
  myApplications?: CandidateOwnApplicationDto[];
};

export type AdminUserRecordDto = {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: WorkspaceRole[];
  primaryRole: WorkspaceRole | null;
  companyId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SystemStatusDto = {
  supabaseUrlSet: boolean;
  supabaseAnonKeySet: boolean;
  supabaseServiceRoleSet: boolean;
  googleProviderEnabled: boolean | null;
  googleProviderMessage: string;
  adminBootstrapDone: boolean;
  userId: string;
  userEmail: string;
  roles: WorkspaceRole[];
};

export type AdminUsersAndStatusDto = {
  users: AdminUserRecordDto[];
  companies: Array<{ id: string; name: string }>;
  systemStatus: SystemStatusDto;
};
