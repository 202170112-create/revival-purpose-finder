import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export async function upsertUserProfileFromUser(user: User | null | undefined): Promise<void> {
  if (!user) return;
  const configured = Boolean(
    import.meta.env["VITE_SUPABASE_URL"] && import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  );
  if (!configured) return;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    (typeof meta["full_name"] === "string" && meta["full_name"].trim()) ||
    (typeof meta["name"] === "string" && meta["name"].trim()) ||
    user.email?.split("@")[0] ||
    "مستخدم نخبة";
  const avatarUrl =
    (typeof meta["avatar_url"] === "string" && meta["avatar_url"]) ||
    (typeof meta["picture"] === "string" && meta["picture"]) ||
    null;

  try {
    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        email: (user.email ?? "").trim().toLowerCase(),
        full_name: fullName,
        avatar_url: avatarUrl,
      },
      { onConflict: "id" },
    );
    if (error) {
      // Fallback if the extended `email` column migration has not been applied yet
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          full_name: fullName,
          avatar_url: avatarUrl,
        },
        { onConflict: "id" },
      );
    }
  } catch (err) {
    console.warn("[Nukhba Profile Upsert]", err);
  }
}
