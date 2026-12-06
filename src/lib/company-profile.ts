import { z } from "zod";

export const COMPANY_PROFILE_STORAGE_KEY = "nukhba_company_profile_v1";

export const companyProfileSchema = z.object({
  companyName: z.string().trim().max(200).default("شركة نخبة للأعمال"),
  department: z.string().trim().max(150).default("إدارة الموارد البشرية والتوظيف"),
  hiringManager: z.string().trim().max(150).default("مسؤول التوظيف والموارد البشرية"),
  cityOrRef: z.string().trim().max(150).default("الرياض"),
  closingNotes: z.string().trim().max(1500).default(""),
});

export type CompanyProfile = z.infer<typeof companyProfileSchema>;

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  companyName: "شركة نخبة للأعمال",
  department: "إدارة الموارد البشرية والتوظيف",
  hiringManager: "مسؤول التوظيف والموارد البشرية",
  cityOrRef: "الرياض",
  closingNotes: "",
};

export function loadCompanyProfile(): CompanyProfile {
  if (typeof window === "undefined") {
    return DEFAULT_COMPANY_PROFILE;
  }
  try {
    const raw = window.localStorage.getItem(COMPANY_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY_PROFILE;
    const parsed = companyProfileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_COMPANY_PROFILE;
  } catch {
    return DEFAULT_COMPANY_PROFILE;
  }
}

export function saveCompanyProfile(profile: CompanyProfile): CompanyProfile {
  const valid = companyProfileSchema.parse(profile);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COMPANY_PROFILE_STORAGE_KEY, JSON.stringify(valid));
    } catch {
      // Ignore storage quota errors
    }
  }
  return valid;
}

export function resetCompanyProfile(): CompanyProfile {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(COMPANY_PROFILE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return DEFAULT_COMPANY_PROFILE;
}
