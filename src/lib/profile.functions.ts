import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type UserProfile = {
  fullName: string;
  avatarUrl: string | null;
  jobTitle: string;
};

const mapProfile = (profile: {
  full_name: string;
  avatar_url: string | null;
  job_title: string;
}): UserProfile => ({
  fullName: profile.full_name,
  avatarUrl: profile.avatar_url,
  jobTitle: profile.job_title,
});

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserProfile> => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("full_name, avatar_url, job_title")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error("تعذّر تحميل الملف الشخصي.");
    if (data) return mapProfile(data);

    const { data: created, error: createError } = await context.supabase
      .from("profiles")
      .insert({ id: context.userId })
      .select("full_name, avatar_url, job_title")
      .single();
    if (createError || !created) throw new Error("تعذّر إنشاء الملف الشخصي.");
    return mapProfile(created);
  });

export const updateProfileInputSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  jobTitle: z.string().trim().max(120),
  avatarUrl: z.union([z.string().trim().url().max(1000), z.literal("")]),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateProfileInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<UserProfile> => {
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .update({
        full_name: data.fullName,
        job_title: data.jobTitle,
        avatar_url: data.avatarUrl || null,
      })
      .eq("id", context.userId)
      .select("full_name, avatar_url, job_title")
      .single();
    if (error || !profile) throw new Error("تعذّر حفظ الملف الشخصي.");
    return mapProfile(profile);
  });
