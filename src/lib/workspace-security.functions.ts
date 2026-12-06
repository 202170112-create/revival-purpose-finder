import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { companyProfileSchema } from "@/lib/company-profile";
import {
  getCvFileExtension,
  MAX_CV_FILE_BYTES,
  MAX_CV_TEXT_LENGTH,
  normalizeCvText,
} from "@/lib/cv-file";
import { hiringPolicySchema } from "@/lib/hiring-policy";
import type { WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

function extractIdentity(userId: string, claims: Record<string, unknown>) {
  const email = typeof claims["email"] === "string" ? claims["email"].trim().toLowerCase() : "";
  const fullName =
    typeof claims["name"] === "string" && claims["name"].trim()
      ? claims["name"].trim()
      : typeof claims["full_name"] === "string" && claims["full_name"].trim()
        ? claims["full_name"].trim()
        : email.split("@")[0] || "مستخدم نخبة";
  const avatarUrl =
    typeof claims["picture"] === "string"
      ? claims["picture"]
      : typeof claims["avatar_url"] === "string"
        ? claims["avatar_url"]
        : null;
  return { userId, email, fullName, avatarUrl };
}

export const getAuthenticatedWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ companyId: z.string().min(1).optional() })
      .optional()
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<WorkspaceSnapshotDto> => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.getAuthenticatedWorkspaceSnapshot(identity, data?.companyId);
  });

export const updateCompanyHandbook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        handbook: z.string().trim().min(1).max(20000),
        summary: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.updateCompanyHandbookServer({
      identity,
      companyId: data.companyId,
      handbook: data.handbook,
      ...(data.summary ? { summary: data.summary } : {}),
    });
  });

export const updateCompanyHiringPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        hiringPolicy: hiringPolicySchema,
        summary: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.updateCompanyHiringPolicyServer({
      identity,
      companyId: data.companyId,
      hiringPolicy: data.hiringPolicy,
      ...(data.summary ? { summary: data.summary } : {}),
    });
  });

export const revertPolicyVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        versionId: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.revertPolicyVersionServer({
      identity,
      companyId: data.companyId,
      versionId: data.versionId,
    });
  });

export const saveCompanyProfileAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        profile: companyProfileSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.updateCompanyProfileServer({
      identity,
      companyId: data.companyId,
      profilePatch: data.profile,
    });
  });

export const upsertCompanyJobTemplateAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        editingId: z.string().min(1).optional(),
        input: z.object({
          title: z.string().trim().min(2).max(120),
          department: z.string().trim().max(120),
          requirements: z.string().trim().min(30).max(8000),
          handbook: z.string().trim().max(12000),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.upsertCompanyJobTemplateServer({
      identity,
      companyId: data.companyId,
      ...(data.editingId ? { editingId: data.editingId } : {}),
      input: data.input,
    });
  });

export const deleteCompanyJobTemplateAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        jobId: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    await store.deleteCompanyJobTemplateServer({
      identity,
      companyId: data.companyId,
      jobId: data.jobId,
    });
    return { ok: true };
  });

export const createCompanyWorkspaceAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyName: z.string().trim().min(2).max(120),
        department: z.string().trim().max(120).optional(),
        hiringManager: z.string().trim().max(120).optional(),
        cityOrRef: z.string().trim().max(120).optional(),
        handbook: z.string().trim().max(20000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.createCompanyWorkspaceServer({
      identity,
      input: {
        companyName: data.companyName,
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.hiringManager !== undefined ? { hiringManager: data.hiringManager } : {}),
        ...(data.cityOrRef !== undefined ? { cityOrRef: data.cityOrRef } : {}),
        ...(data.handbook !== undefined ? { handbook: data.handbook } : {}),
      },
    });
  });

export const assignCompanyMemberRoleAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        targetEmail: z.string().trim().email(),
        targetRole: z.enum(["system_admin", "hr_admin", "hiring_manager", "candidate", "viewer"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.assignMemberRoleServer({
      identity,
      companyId: data.companyId,
      targetEmail: data.targetEmail,
      targetRole: data.targetRole,
    });
  });

export const markNotificationReadAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        notificationId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    await store.markNotificationReadServer({
      identity,
      companyId: data.companyId,
      ...(data.notificationId ? { notificationId: data.notificationId } : {}),
    });
    return { ok: true };
  });

export const deleteCompanyApplicationAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        applicationId: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    await store.deleteApplicationServer({
      identity,
      companyId: data.companyId,
      applicationId: data.applicationId,
    });
    return { ok: true };
  });

export const logCompanyAuditAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        action: z.enum([
          "upload",
          "view",
          "create",
          "edit",
          "delete",
          "bulk_delete",
          "export",
          "purge_expired",
          "revert",
        ]),
        targetLabel: z.string().trim().min(1).max(200),
        details: z.string().trim().max(500),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.logAuditFromServerFn({
      identity,
      companyId: data.companyId,
      action: data.action,
      targetLabel: data.targetLabel,
      details: data.details,
    });
  });

export const getAdminUsersAndStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.getAdminUsersAndStatusServer(identity);
  });

export const setAdminUserRoleAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        targetUserId: z.string().min(1),
        targetRole: z.enum(["system_admin", "hr_admin", "hiring_manager", "candidate", "viewer"]),
        companyId: z.string().min(1).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.updateUserRoleByIdServer({
      identity,
      targetUserId: data.targetUserId,
      targetRole: data.targetRole,
      ...(data.companyId !== undefined ? { companyId: data.companyId } : {}),
    });
  });

async function extractCandidateCvText(
  bytes: Uint8Array,
  extension: "pdf" | "docx" | "txt" | "md",
): Promise<string> {
  try {
    if (extension === "txt" || extension === "md") {
      return normalizeCvText(new TextDecoder().decode(bytes)).slice(0, MAX_CV_TEXT_LENGTH);
    }
    if (extension === "docx") {
      const mammoth = await import("mammoth");
      const arrayBuffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      const res = await mammoth.extractRawText({ arrayBuffer });
      return normalizeCvText(res.value ?? "").slice(0, MAX_CV_TEXT_LENGTH);
    }
    if (extension === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const raw = (await extractText(pdf, { mergePages: true })).text ?? "";
      return normalizeCvText(raw).slice(0, MAX_CV_TEXT_LENGTH);
    }
  } catch {
    // Allow file upload even if text extraction fails on scanned PDFs
  }
  return "";
}

export const submitCandidateCvAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        jobId: z.string().trim().max(120).optional(),
        applicantName: z.string().trim().min(2).max(160),
        applicantPhone: z.string().trim().max(40).optional(),
        coverNote: z.string().trim().max(2000).optional(),
        fileName: z.string().trim().min(1).max(255),
        mimeType: z.string().trim().max(150).optional(),
        fileBase64: z.string().min(1).max(12_000_000),
        consent: z.literal(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const extension = getCvFileExtension(data.fileName);
    if (!extension) {
      throw new Error("صيغة الملف غير مدعومة. الصيغ المقبولة: PDF أو DOCX أو TXT أو MD.");
    }

    const binary = atob(data.fileBase64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    if (bytes.byteLength === 0) {
      throw new Error("ملف السيرة الذاتية فارغ.");
    }
    if (bytes.byteLength > MAX_CV_FILE_BYTES) {
      throw new Error("حجم ملف السيرة الذاتية يتجاوز الحد الأقصى (8 ميجابايت).");
    }

    const extractedText = await extractCandidateCvText(bytes, extension);
    const mimeType =
      data.mimeType?.trim() ||
      (extension === "pdf"
        ? "application/pdf"
        : extension === "docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "text/plain; charset=utf-8");

    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.submitCandidateCvServer({
      identity,
      ...(data.jobId ? { jobId: data.jobId } : {}),
      applicantName: data.applicantName,
      applicantPhone: data.applicantPhone ?? "",
      coverNote: data.coverNote ?? "",
      cvText: extractedText || `ملف مرفق: ${data.fileName}`,
      fileName: data.fileName,
      mimeType,
      fileBytes: bytes,
    });
  });

export const setStaffPasswordAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        companyId: z.string().min(1),
        targetEmail: z.string().trim().email(),
        password: z.string().min(8).max(72),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const store = await import("@/lib/security-store.server");
    const identity = extractIdentity(
      context.userId,
      context.claims as unknown as Record<string, unknown>,
    );
    return store.setStaffPasswordServer({ identity, ...data });
  });
