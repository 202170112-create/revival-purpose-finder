import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ApplicantPortal } from "@/components/landing/applicant-portal";
import { CANDIDATE_SAMPLE_PROFILES, createSampleCvFile } from "@/lib/candidate-sample-profiles";
import { getCvFileExtension } from "@/lib/cv-file";
import type { WorkspaceSnapshotDto } from "@/lib/workspace-security.types";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return {
    ...actual,
    useServerFn: () =>
      vi.fn().mockResolvedValue({
        applicationId: "app-1",
        referenceNumber: "NKH-20261205-TEST1",
        jobTitle: "محاسب مالي أول",
        companyName: "نخبة",
        createdAt: "2026-12-05T00:00:00.000Z",
      }),
  };
});

const MOCK_CANDIDATE_SNAPSHOT: WorkspaceSnapshotDto = {
  authenticated: true,
  hasCompanyMembership: false,
  hasAssignedRole: false,
  adminBootstrapDone: true,
  profile: {
    id: "cand-user-1",
    email: "applicant@example.com",
    fullName: "متقدم تجريبي",
    avatarUrl: null,
    jobTitle: "",
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
  },
  role: "candidate",
  roles: [],
  activeCompany: null,
  companies: [],
  policyVersions: [],
  applications: [],
  notifications: [],
  unreadCount: 0,
  auditLogs: [],
  members: [],
  candidatePortalJobs: [
    {
      jobId: "job-1",
      title: "محاسب مالي أول",
      department: "المالية",
      requirements: "خبرة لا تقل عن 5 سنوات في معايير IFRS ونظام SAP.",
      companyName: "نخبة",
      cityOrRef: "الرياض",
    },
  ],
  myApplications: [],
};

describe("Candidate sample CV fill button", () => {
  it("generates valid CV files accepted by getCvFileExtension", () => {
    for (const sample of CANDIDATE_SAMPLE_PROFILES) {
      const file = createSampleCvFile(sample);
      expect(getCvFileExtension(file.name)).toBe("txt");
      expect(file.size).toBeGreaterThan(100);
    }
  });

  it("fills all applicant fields, attaches a sample CV file, checks consent, and cycles samples on repeated clicks", () => {
    render(
      <ApplicantPortal
        workspaceSnapshot={MOCK_CANDIDATE_SNAPSHOT}
        onSubmitted={async () => {}}
        onSignOut={async () => {}}
      />,
    );

    const fillBtn = screen.getByRole("button", { name: "تعبئة تجريبية للسيرة الذاتية" });
    fireEvent.click(fillBtn);

    const nameInput = screen.getByLabelText("الاسم الكامل") as HTMLInputElement;
    const emailInput = screen.getByLabelText("البريد الإلكتروني المسجّل") as HTMLInputElement;
    const phoneInput = screen.getByLabelText("رقم الجوال (اختياري)") as HTMLInputElement;
    const coverInput = screen.getByLabelText(
      "نبذة مختصرة عن خبرتك (اختياري)",
    ) as HTMLTextAreaElement;

    expect(nameInput.value).toBe(CANDIDATE_SAMPLE_PROFILES[0]!.fullName);
    expect(emailInput.value).toBe("applicant@example.com");
    expect(phoneInput.value).toBe(CANDIDATE_SAMPLE_PROFILES[0]!.phone);
    expect(coverInput.value).toContain(CANDIDATE_SAMPLE_PROFILES[0]!.jobTitle);
    expect(coverInput.value).toContain(CANDIDATE_SAMPLE_PROFILES[0]!.yearsOfExperience);
    expect(screen.getByText(CANDIDATE_SAMPLE_PROFILES[0]!.fileName)).toBeInTheDocument();

    const consentCheckbox = screen.getByRole("checkbox");
    expect(consentCheckbox).toHaveAttribute("data-state", "checked");

    // Second click cycles to second sample
    fireEvent.click(fillBtn);
    expect(nameInput.value).toBe(CANDIDATE_SAMPLE_PROFILES[1]!.fullName);
    expect(screen.getByText(CANDIDATE_SAMPLE_PROFILES[1]!.fileName)).toBeInTheDocument();

    // Third click cycles to third sample
    fireEvent.click(fillBtn);
    expect(nameInput.value).toBe(CANDIDATE_SAMPLE_PROFILES[2]!.fullName);
    expect(screen.getByText(CANDIDATE_SAMPLE_PROFILES[2]!.fileName)).toBeInTheDocument();
  });
});
