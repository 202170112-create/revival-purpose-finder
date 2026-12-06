import { CompanyAdminPanel } from "@/components/company-admin-panel";
import { JobTemplatesAdmin } from "@/components/job-templates-admin";
import { NotificationsPanel } from "@/components/notifications-panel";
import { ProtectedRecordsVault } from "@/components/protected-records-vault";
import type { JobTemplate, JobTemplateInput } from "@/lib/job-templates";
import type { AuditActionType, AuditLogEntry, PrivacySettings } from "@/lib/privacy-governance";
import type { UnlockedVaultSession, VaultPayload, VaultStatusSummary } from "@/lib/records-vault";
import type { WorkspaceRole } from "@/lib/workspace-auth";
import type {
  ApplicationDto,
  CompanyDto,
  PendingCompanyMemberDto,
  ServerAuditLogDto,
  WorkspaceSnapshotDto,
} from "@/lib/workspace-security.types";

type NotificationsModuleProps = {
  hidden: boolean;
  canAccessNotifications: boolean;
  workspaceSnapshot: WorkspaceSnapshotDto | null;
  canDeleteRecords: boolean;
  onMarkRead: (notificationId?: string) => Promise<void>;
  onDeleteApplication: (applicationId: string) => Promise<void>;
  onSendToScreening: (app: ApplicationDto) => void;
};

export function NotificationsModule({
  hidden,
  canAccessNotifications,
  workspaceSnapshot,
  canDeleteRecords,
  onMarkRead,
  onDeleteApplication,
  onSendToScreening,
}: NotificationsModuleProps) {
  return (
    <div className="mx-auto max-w-5xl px-5 -mt-6" hidden={hidden}>
      {canAccessNotifications && workspaceSnapshot && (
        <NotificationsPanel
          notifications={workspaceSnapshot.notifications}
          applications={workspaceSnapshot.applications}
          unreadCount={workspaceSnapshot.unreadCount}
          canDeleteApplications={canDeleteRecords}
          onMarkRead={onMarkRead}
          onDeleteApplication={onDeleteApplication}
          onSendToScreening={onSendToScreening}
        />
      )}
    </div>
  );
}

type RecordsModuleProps = {
  hidden: boolean;
  vaultSession: UnlockedVaultSession | null;
  vaultStatus: VaultStatusSummary;
  onUnlock: (session: UnlockedVaultSession) => void;
  onLock: () => void;
  onPayloadChange: (payload: VaultPayload) => void;
  onStatusRefresh: () => void;
  canAccessRecords: boolean;
  canDeleteRecords: boolean;
  canManageRetention: boolean;
  canViewAuditLog: boolean;
  privacySettings: PrivacySettings;
  onPrivacySettingsChange: (next: PrivacySettings) => void;
  auditLogs: AuditLogEntry[];
  serverAuditLogs: ServerAuditLogDto[];
  onRecordAudit: (action: AuditActionType, targetLabel: string, details: string) => void;
  anonymousMode: boolean;
  companyApplications?: ApplicationDto[];
  onSendApplicationToScreening?: (app: ApplicationDto) => void;
  onDeleteCompanyApplication?: (applicationId: string) => Promise<void>;
};

export function RecordsModule({
  hidden,
  vaultSession,
  vaultStatus,
  onUnlock,
  onLock,
  onPayloadChange,
  onStatusRefresh,
  canAccessRecords,
  canDeleteRecords,
  canManageRetention,
  canViewAuditLog,
  privacySettings,
  onPrivacySettingsChange,
  auditLogs,
  serverAuditLogs,
  onRecordAudit,
  anonymousMode,
  companyApplications,
  onSendApplicationToScreening,
  onDeleteCompanyApplication,
}: RecordsModuleProps) {
  return (
    <div className="mx-auto max-w-5xl px-5 -mt-6" hidden={hidden}>
      <ProtectedRecordsVault
        session={vaultSession}
        vaultStatus={vaultStatus}
        onUnlock={onUnlock}
        onLock={onLock}
        onPayloadChange={onPayloadChange}
        onStatusRefresh={onStatusRefresh}
        canAccessRecords={canAccessRecords}
        canDeleteRecords={canDeleteRecords}
        canManageRetention={canManageRetention}
        canViewAuditLog={canViewAuditLog}
        privacySettings={privacySettings}
        onPrivacySettingsChange={onPrivacySettingsChange}
        auditLogs={auditLogs}
        serverAuditLogs={serverAuditLogs}
        onRecordAudit={onRecordAudit}
        anonymousMode={anonymousMode}
        {...(companyApplications !== undefined ? { companyApplications } : {})}
        {...(onSendApplicationToScreening ? { onSendApplicationToScreening } : {})}
        {...(onDeleteCompanyApplication ? { onDeleteCompanyApplication } : {})}
      />
    </div>
  );
}

type JobsModuleProps = {
  hidden: boolean;
  templates: JobTemplate[];
  selectedTemplateId: string | null;
  canManageJobs: boolean;
  canDeleteJobs: boolean;
  onSaveTemplate: (input: JobTemplateInput, editingId?: string) => Promise<JobTemplate>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onResetTemplates: () => Promise<void>;
  onUseTemplate: (template: JobTemplate) => void;
};

export function JobsModule({
  hidden,
  templates,
  selectedTemplateId,
  canManageJobs,
  canDeleteJobs,
  onSaveTemplate,
  onDeleteTemplate,
  onResetTemplates,
  onUseTemplate,
}: JobsModuleProps) {
  return (
    <div className="mx-auto max-w-6xl px-5 -mt-6" hidden={hidden}>
      <JobTemplatesAdmin
        templates={templates}
        selectedTemplateId={selectedTemplateId}
        onSaveTemplate={onSaveTemplate}
        onDeleteTemplate={onDeleteTemplate}
        onResetTemplates={onResetTemplates}
        canManageJobs={canManageJobs}
        canDeleteJobs={canDeleteJobs}
        onUseTemplate={onUseTemplate}
      />
    </div>
  );
}

type CompaniesModuleProps = {
  hidden: boolean;
  canAccessCompanies: boolean;
  currentRole: WorkspaceRole | null;
  activeCompany: CompanyDto | null;
  companies: CompanyDto[];
  members: WorkspaceSnapshotDto["members"];
  pendingMembers?: PendingCompanyMemberDto[];
  onSelectCompany: (companyId: string) => void;
  onCreateCompany: (input: {
    companyName: string;
    department: string;
    hiringManager: string;
    cityOrRef: string;
  }) => Promise<void>;
  onUpdateActiveCompanyProfile: (patch: {
    companyName: string;
    department: string;
    hiringManager: string;
    cityOrRef: string;
  }) => Promise<void>;
  onAssignMemberRole: (input: {
    targetEmail: string;
    targetRole: WorkspaceRole;
  }) => Promise<{ status: "assigned" | "pending" }>;
};

export function CompaniesModule({
  hidden,
  canAccessCompanies,
  currentRole,
  activeCompany,
  companies,
  members,
  pendingMembers,
  onSelectCompany,
  onCreateCompany,
  onUpdateActiveCompanyProfile,
  onAssignMemberRole,
}: CompaniesModuleProps) {
  return (
    <div className="mx-auto max-w-6xl px-5 -mt-6" hidden={hidden}>
      {canAccessCompanies && currentRole && activeCompany && (
        <CompanyAdminPanel
          companies={companies}
          activeCompanyId={activeCompany.id}
          actorRole={currentRole}
          members={members}
          {...(pendingMembers !== undefined ? { pendingMembers } : {})}
          onSelectCompany={onSelectCompany}
          onCreateCompany={onCreateCompany}
          onUpdateActiveCompanyProfile={onUpdateActiveCompanyProfile}
          onAssignMemberRole={onAssignMemberRole}
        />
      )}
    </div>
  );
}
