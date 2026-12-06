import { describe, expect, it } from "vitest";
import { suggestEmailFix } from "@/components/google-auth-gate";
describe("suggestEmailFix", () => {
  it("flags common gmail typos", () => {
    expect(suggestEmailFix("ebraheemadel@gmial.com")).toBe("ebraheemadel@gmail.com");
    expect(suggestEmailFix("a@gamil.com")).toBe("a@gmail.com");
    expect(suggestEmailFix("a@gmal.com")).toBe("a@gmail.com");
  });
  it("leaves correct emails alone", () => expect(suggestEmailFix("a@gmail.com")).toBeNull());
});
