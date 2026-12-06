import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
const upload = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser } }),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("https://app.test/api/resumes/download") }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (...args: unknown[]) => ({ throwOnError: () => rpc(...args) }),
    storage: { from: () => ({ upload, remove: vi.fn() }) },
  },
}));

const store = await import("@/lib/security-store.server");

function bearer(token?: string) {
  return new Request("https://app.test/api", token === undefined ? {} : { headers: { authorization: `Bearer ${token}` } });
}

beforeEach(() => {
  process.env["SUPABASE_URL"] = "https://cloud.test";
  process.env["SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test";
  process.env["NUKHBA_SIGNING_SECRET"] = "test-signing-secret-1234567890";
  getUser.mockReset(); rpc.mockReset(); upload.mockReset();
});

describe("Lovable Cloud sign-in gate", () => {
  it("rejects requests with no or an empty bearer token without contacting Cloud", async () => {
    await expect(store.verifyBearerRequestUser(bearer())).rejects.toThrow("Unauthorized");
    await expect(store.verifyBearerRequestUser(bearer(" "))).rejects.toThrow("Unauthorized");
    expect(getUser).not.toHaveBeenCalled();
  });

  it("rejects tokens Cloud does not accept", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error("invalid JWT") });
    await expect(store.verifyBearerRequestUser(bearer("forged"))).rejects.toThrow("Unauthorized");
  });

  it("rejects accounts whose email is not verified", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@b.sa", email_confirmed_at: null, user_metadata: {} } }, error: null });
    await expect(store.verifyBearerRequestUser(bearer("tok"))).rejects.toThrow("Unauthorized");
  });

  it("accepts a verified account and returns its identity", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1", email: "mohammedf@gmail.com", email_confirmed_at: "2026-01-01", user_metadata: { full_name: "محمد" } } }, error: null });
    await expect(store.verifyBearerRequestUser(bearer("tok"))).resolves.toEqual({ userId: "u1", email: "mohammedf@gmail.com", fullName: "محمد", avatarUrl: null });
  });
});

describe("Public application protections", () => {
  function answerOf(question: string) {
    const digits = (question.match(/[٠-٩]+/g) ?? []).map((s) => Number(s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))));
    return String(digits[0]! + digits[1]!);
  }

  it("rejects a wrong security answer and a tampered challenge", async () => {
    const c = store.createPublicCaptchaChallenge();
    expect((await store.verifyPublicCaptchaChallenge(c.token, "999")).ok).toBe(false);
    expect((await store.verifyPublicCaptchaChallenge(c.token + "x", answerOf(c.question))).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accepts a correct answer once and refuses a reused challenge", async () => {
    const c = store.createPublicCaptchaChallenge();
    rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: false });
    expect((await store.verifyPublicCaptchaChallenge(c.token, answerOf(c.question))).ok).toBe(true);
    expect((await store.verifyPublicCaptchaChallenge(c.token, answerOf(c.question))).ok).toBe(false);
    expect(rpc).toHaveBeenCalledWith("consume_captcha_nonce", expect.anything());
  });

  it("blocks an applicant once Cloud reports the rate limit is reached", async () => {
    rpc.mockResolvedValueOnce({ data: 0 }).mockResolvedValueOnce({ data: 120 });
    expect(await store.checkPublicApplyRateLimit("1.2.3.4")).toEqual({ ok: true });
    expect(await store.checkPublicApplyRateLimit("1.2.3.4")).toEqual({ ok: false, retryAfterSeconds: 120 });
    const [, args] = rpc.mock.calls[0] as [string, { _key: string }];
    expect(args._key).not.toContain("1.2.3.4");
  });
});

describe("Private resume links", () => {
  it("refuses tampered resume tokens", async () => {
    const token = store.createSignedResumeToken({ companyId: "comp-nukhba", storagePath: "comp-nukhba/a/cv.pdf", userId: "u1" });
    await expect(store.verifyAndReadPrivateResumeAsync({ token: token.slice(0, -2) + "zz" })).rejects.toThrow();
  });

  it("refuses a valid link once the person is no longer company staff", async () => {
    const token = store.createSignedResumeToken({ companyId: "comp-nukhba", storagePath: "comp-nukhba/a/cv.pdf", userId: "u1" });
    rpc.mockResolvedValueOnce({ data: false });
    await expect(store.verifyAndReadPrivateResumeAsync({ token })).rejects.toThrow("غير مصرح");
    expect(rpc).toHaveBeenCalledWith("has_company_role", expect.objectContaining({ _user_id: "u1", _company_id: "comp-nukhba" }));
  });
});
