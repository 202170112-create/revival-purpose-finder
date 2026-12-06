import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { GoogleAuthGate } from "@/components/google-auth-gate";

describe("GoogleAuthGate unified single-screen login", () => {
  it("renders a single unified email/password + Google form without signup tabs, quick-login shortcuts, or prefilled emails", () => {
    render(<GoogleAuthGate />);

    expect(screen.getByRole("button", { name: "متابعة / دخول" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /تسجيل الدخول عبر Google/ })).toBeInTheDocument();

    const emailInput = screen.getByLabelText("البريد الإلكتروني") as HTMLInputElement;
    expect(emailInput.value).toBe("");

    expect(screen.getByLabelText("كلمة المرور")).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "حساب جديد" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "تسجيل الدخول" })).not.toBeInTheDocument();
    expect(screen.queryByText(/حساب مالك الشركة/)).not.toBeInTheDocument();
    expect(screen.queryByText(/حساب زائر/)).not.toBeInTheDocument();
    expect(screen.queryByText(/الوضع المحلي/)).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue(/owner@nukhba\.app/i)).not.toBeInTheDocument();
  });
});
