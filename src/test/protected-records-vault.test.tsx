import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProtectedRecordsVault } from "@/components/protected-records-vault";
import {
  buildVaultCandidateRecord,
  getVaultStatusSummary,
  PREVIEW_DEFAULT_PASSCODE,
  saveEncryptedRecordsDelta,
  type UnlockedVaultSession,
} from "@/lib/records-vault";

function VaultHarness() {
  const [session, setSession] = useState<UnlockedVaultSession | null>(null);
  const [status, setStatus] = useState(() => getVaultStatusSummary());

  return (
    <ProtectedRecordsVault
      session={session}
      vaultStatus={status}
      onUnlock={(nextSession) => setSession(nextSession)}
      onLock={() => setSession(null)}
      onPayloadChange={(nextPayload) =>
        setSession((prev) => (prev ? { ...prev, payload: nextPayload } : null))
      }
      onStatusRefresh={() => setStatus(getVaultStatusSummary())}
    />
  );
}

describe("ProtectedRecordsVault component", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("locks records by default, unlocks via role/passcode, filters by name/job title, and re-locks", async () => {
    const c1 = buildVaultCandidateRecord({
      id: "cand-a",
      candidateName: "خالد العتيبي",
      jobTitle: "مهندس برمجيات",
      result: {
        match_score: 90,
        strengths: ["React و TypeScript"],
        gaps: [],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
        policy_compliance: [],
        criteria_breakdown: [],
      },
    });
    const c2 = buildVaultCandidateRecord({
      id: "cand-b",
      candidateName: "نورة الدوسري",
      jobTitle: "أخصائي موارد بشرية",
      result: {
        match_score: 82,
        strengths: ["إدارة شؤون الموظفين"],
        gaps: [],
        interview_questions: [],
        onboarding: { days_1_2: [], days_3_5: [] },
        policy_compliance: [],
        criteria_breakdown: [],
      },
    });

    await saveEncryptedRecordsDelta({ candidates: [c1, c2] }, null);

    render(<VaultHarness />);

    expect(
      screen.getByText("وصول مقيّد — خاص بصاحب الشركة ومسؤول الموارد البشرية (HR)"),
    ).toBeInTheDocument();
    expect(screen.queryByText("خالد العتيبي")).not.toBeInTheDocument();
    expect(screen.queryByText("حفظ كملف نصي (.txt)")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "موظف HR" }));
    fireEvent.change(screen.getByLabelText(/رمز الدخول/), {
      target: { value: PREVIEW_DEFAULT_PASSCODE },
    });
    fireEvent.click(screen.getByRole("button", { name: /فتح السجلات المحفوظة/ }));

    await waitFor(() => {
      expect(screen.getByText("خالد العتيبي")).toBeInTheDocument();
    });
    expect(screen.getByText("نورة الدوسري")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /حفظ كملف نصي/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /تصدير جدول Excel/ })).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("ابحث عن مرشح بالاسم أو المسمى الوظيفي...");
    fireEvent.change(searchInput, { target: { value: "موارد بشريه" } });

    expect(screen.queryByText("خالد العتيبي")).not.toBeInTheDocument();
    expect(screen.getByText("نورة الدوسري")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /قفل السجلات \/ تسجيل خروج/ }));
    expect(
      screen.getByText("وصول مقيّد — خاص بصاحب الشركة ومسؤول الموارد البشرية (HR)"),
    ).toBeInTheDocument();
    expect(screen.queryByText("نورة الدوسري")).not.toBeInTheDocument();
  });
});
