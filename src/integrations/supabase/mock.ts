import type { JwtPayload, Session, User } from "@supabase/supabase-js";
import type { Database, Json } from "./types";

const STORAGE_KEY = "nukhba_mock_supabase_session";
const USERS_STORAGE_KEY = "nukhba_mock_supabase_users";

type MockUserRecord = {
  id: string;
  email: string;
  password: string;
  fullName: string;
};

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type CandidateRow = Database["public"]["Tables"]["candidates"]["Row"];
type AnalysisRow = Database["public"]["Tables"]["analyses"]["Row"];

type MockDb = {
  profiles: Map<string, ProfileRow>;
  candidates: Map<string, CandidateRow>;
  analyses: Map<string, AnalysisRow>;
};

const globalForMock = globalThis as unknown as {
  __nukhbaMockDb?: MockDb;
};

function getMockDb(): MockDb {
  if (!globalForMock.__nukhbaMockDb) {
    globalForMock.__nukhbaMockDb = {
      profiles: new Map(),
      candidates: new Map(),
      analyses: new Map(),
    };
  }
  return globalForMock.__nukhbaMockDb;
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(str: string): string {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function isProductionRuntime(): boolean {
  if (typeof import.meta !== "undefined" && import.meta.env?.PROD === true) {
    return true;
  }
  if (typeof process !== "undefined" && process.env) {
    if (process.env["NODE_ENV"] === "production") return true;
    if (process.env["VERCEL"] === "1" || Boolean(process.env["VERCEL_ENV"])) return true;
  }
  return false;
}

export function hasSupabaseEnvVars(): boolean {
  const metaEnv =
    typeof import.meta !== "undefined"
      ? (import.meta as unknown as { env?: Record<string, unknown> }).env
      : undefined;
  const url =
    (typeof metaEnv?.["VITE_SUPABASE_URL"] === "string" ? metaEnv["VITE_SUPABASE_URL"] : "") ||
    (typeof process !== "undefined" ? (process.env?.["SUPABASE_URL"] ?? "") : "") ||
    (typeof process !== "undefined" ? (process.env?.["VITE_SUPABASE_URL"] ?? "") : "");
  const key =
    (typeof metaEnv?.["VITE_SUPABASE_PUBLISHABLE_KEY"] === "string"
      ? metaEnv["VITE_SUPABASE_PUBLISHABLE_KEY"]
      : "") ||
    (typeof process !== "undefined" ? (process.env?.["SUPABASE_PUBLISHABLE_KEY"] ?? "") : "") ||
    (typeof process !== "undefined" ? (process.env?.["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "") : "");
  return Boolean(url.trim() && key.trim());
}

export function isLocalDevMockEnabled(): boolean {
  if (isProductionRuntime()) return false;
  return !hasSupabaseEnvVars();
}

function assertLocalDevMockEnabled(): void {
  if (!isLocalDevMockEnabled()) {
    throw new Error(
      "Mock Supabase client and mock tokens are disabled in production or when Supabase keys are configured.",
    );
  }
}

export function createMockJwt(payload: { sub: string; email?: string; fullName?: string }): string {
  assertLocalDevMockEnabled();
  const header = encodeBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = encodeBase64Url(
    JSON.stringify({
      iss: "https://mock.supabase.local/auth/v1",
      sub: payload.sub,
      aud: "authenticated",
      iat: now,
      exp: now + 60 * 60 * 24 * 7,
      role: "authenticated",
      aal: "aal1",
      session_id: `session-${payload.sub}`,
      email: payload.email ?? "demo@nukhba.local",
      full_name: payload.fullName ?? "مستخدم تجريبي",
    }),
  );
  return `${header}.${body}.mock-signature`;
}

export function parseMockJwt(token: string): JwtPayload | null {
  if (!isLocalDevMockEnabled()) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const parsed = JSON.parse(decodeBase64Url(parts[1])) as {
      sub?: unknown;
      email?: unknown;
      full_name?: unknown;
      exp?: unknown;
      iat?: unknown;
    };
    if (typeof parsed.sub !== "string" || !parsed.sub) return null;
    const now = Math.floor(Date.now() / 1000);
    return {
      iss: "https://mock.supabase.local/auth/v1",
      sub: parsed.sub,
      aud: "authenticated",
      iat: typeof parsed.iat === "number" ? parsed.iat : now,
      exp: typeof parsed.exp === "number" ? parsed.exp : now + 3600,
      role: "authenticated",
      aal: "aal1",
      session_id: `session-${parsed.sub}`,
      ...(typeof parsed.email === "string" ? { email: parsed.email } : {}),
      ...(typeof parsed.full_name === "string" ? { full_name: parsed.full_name } : {}),
    };
  } catch {
    return null;
  }
}

function readStoredUsers(): MockUserRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MockUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStoredUsers(users: MockUserRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSession(userId: string, email: string, fullName: string): Session {
  const now = new Date().toISOString();
  const user: User = {
    id: userId,
    app_metadata: { provider: "email" },
    user_metadata: { full_name: fullName },
    aud: "authenticated",
    created_at: now,
    email,
  };
  const accessToken = createMockJwt({ sub: userId, email, fullName });
  return {
    access_token: accessToken,
    refresh_token: `refresh-${userId}`,
    expires_in: 60 * 60 * 24 * 7,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    token_type: "bearer",
    user,
  };
}

function readStoredSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

function writeStoredSession(session: Session | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

type AuthListener = (event: string, session: Session | null) => void;
const authListeners = new Set<AuthListener>();

function notifyListeners(event: string, session: Session | null) {
  for (const listener of authListeners) {
    try {
      listener(event, session);
    } catch {
      // Ignore listener errors
    }
  }
}

export function createMockBrowserSupabaseClient() {
  assertLocalDevMockEnabled();
  return {
    auth: {
      async getSession() {
        return { data: { session: readStoredSession() }, error: null };
      },
      onAuthStateChange(callback: AuthListener) {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const normalizedEmail = email.trim().toLowerCase();
        const users = readStoredUsers();
        const existing = users.find((u) => u.email === normalizedEmail);
        if (existing && existing.password !== password) {
          return { data: { user: null, session: null }, error: new Error("Invalid credentials") };
        }
        const record: MockUserRecord = existing ?? {
          id: `mock-user-${encodeBase64Url(normalizedEmail).slice(0, 16)}`,
          email: normalizedEmail,
          password,
          fullName: normalizedEmail.split("@")[0] || "مستخدم نخبة",
        };
        if (!existing) {
          writeStoredUsers([...users, record]);
        }
        const session = buildSession(record.id, record.email, record.fullName);
        writeStoredSession(session);
        notifyListeners("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      async signUp({
        email,
        password,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { full_name?: string } };
      }) {
        const normalizedEmail = email.trim().toLowerCase();
        const fullName =
          options?.data?.full_name?.trim() || normalizedEmail.split("@")[0] || "مستخدم نخبة";
        const users = readStoredUsers();
        const userId = `mock-user-${encodeBase64Url(normalizedEmail).slice(0, 16)}`;
        const updated = [
          ...users.filter((u) => u.email !== normalizedEmail),
          { id: userId, email: normalizedEmail, password, fullName },
        ];
        writeStoredUsers(updated);
        const session = buildSession(userId, normalizedEmail, fullName);
        writeStoredSession(session);
        notifyListeners("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      async signOut() {
        writeStoredSession(null);
        notifyListeners("SIGNED_OUT", null);
        return { error: null };
      },
      async resetPasswordForEmail(_email: string, _options?: unknown) {
        return { data: {}, error: null };
      },
      async updateUser({ password: _password }: { password?: string }) {
        const session = readStoredSession();
        if (!session) {
          return { data: { user: null }, error: new Error("Not signed in") };
        }
        notifyListeners("USER_UPDATED", session);
        return { data: { user: session.user }, error: null };
      },
      async setSession(tokens: { access_token: string; refresh_token: string }) {
        const parsed = parseMockJwt(tokens.access_token);
        const session = buildSession(
          parsed?.sub ?? "mock-oauth-user",
          parsed?.email ?? "demo@nukhba.local",
          typeof parsed?.["full_name"] === "string" ? parsed["full_name"] : "مستخدم نخبة",
        );
        writeStoredSession(session);
        notifyListeners("SIGNED_IN", session);
        return { data: { session, user: session.user }, error: null };
      },
    },
  };
}

function makeId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createMockServerSupabaseClient(userId: string) {
  assertLocalDevMockEnabled();
  const db = getMockDb();

  return {
    from(table: "profiles" | "candidates" | "analyses") {
      if (table === "profiles") {
        return {
          select(_cols: string) {
            return {
              eq(_col: string, val: string) {
                return {
                  async maybeSingle() {
                    const row = db.profiles.get(val) ?? null;
                    return { data: row, error: null };
                  },
                  async single() {
                    const row = db.profiles.get(val) ?? null;
                    return row
                      ? { data: row, error: null }
                      : { data: null, error: new Error("Not found") };
                  },
                };
              },
            };
          },
          insert(values: {
            id: string;
            email?: string;
            full_name?: string;
            avatar_url?: string | null;
            job_title?: string;
          }) {
            const now = new Date().toISOString();
            const row: ProfileRow = {
              id: values.id,
              email: values.email ?? "",
              full_name: values.full_name ?? "مستخدم نخبة",
              avatar_url: values.avatar_url ?? null,
              job_title: values.job_title ?? "",
              created_at: now,
              updated_at: now,
            };
            db.profiles.set(row.id, row);
            return {
              select(_cols: string) {
                return {
                  async single() {
                    return { data: row, error: null };
                  },
                };
              },
            };
          },
          update(values: {
            email?: string;
            full_name?: string;
            job_title?: string;
            avatar_url?: string | null;
          }) {
            return {
              eq(_col: string, val: string) {
                return {
                  select(_cols: string) {
                    return {
                      async single() {
                        const existing = db.profiles.get(val);
                        const now = new Date().toISOString();
                        const updated: ProfileRow = {
                          id: val,
                          email: values.email ?? existing?.email ?? "",
                          full_name: values.full_name ?? existing?.full_name ?? "مستخدم نخبة",
                          job_title: values.job_title ?? existing?.job_title ?? "",
                          avatar_url:
                            values.avatar_url !== undefined
                              ? values.avatar_url
                              : (existing?.avatar_url ?? null),
                          created_at: existing?.created_at ?? now,
                          updated_at: now,
                        };
                        db.profiles.set(val, updated);
                        return { data: updated, error: null };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }

      if (table === "candidates") {
        return {
          insert(values: {
            user_id: string;
            full_name: string;
            job_title: string;
            cv_text: string;
            company_id?: string | null;
            resume_storage_path?: string | null;
          }) {
            const now = new Date().toISOString();
            const row: CandidateRow = {
              id: makeId(),
              user_id: values.user_id,
              company_id: values.company_id ?? null,
              resume_storage_path: values.resume_storage_path ?? null,
              full_name: values.full_name,
              job_title: values.job_title,
              cv_text: values.cv_text,
              created_at: now,
              updated_at: now,
            };
            db.candidates.set(row.id, row);
            return {
              select(_cols: string) {
                return {
                  async single() {
                    return { data: { id: row.id }, error: null };
                  },
                };
              },
            };
          },
          delete() {
            let targetId: string | undefined;
            let targetUser: string | undefined;
            const chain = {
              eq(col: string, val: string) {
                if (col === "id") targetId = val;
                if (col === "user_id") targetUser = val;
                return chain;
              },
              then(resolve: (res: { error: null }) => void) {
                if (targetId) {
                  const row = db.candidates.get(targetId);
                  if (row && (!targetUser || row.user_id === targetUser)) {
                    db.candidates.delete(targetId);
                  }
                }
                resolve({ error: null });
              },
            };
            return chain;
          },
          select(_cols: string) {
            let maxRows = 100;
            const chain = {
              order(_col: string, _opts?: { ascending?: boolean; foreignTable?: string }) {
                return chain;
              },
              async limit(count: number) {
                maxRows = count;
                const candidates = [...db.candidates.values()]
                  .filter((c) => c.user_id === userId)
                  .sort((a, b) => b.created_at.localeCompare(a.created_at))
                  .slice(0, maxRows)
                  .map((c) => ({
                    id: c.id,
                    full_name: c.full_name,
                    job_title: c.job_title,
                    cv_text: c.cv_text,
                    created_at: c.created_at,
                    analyses: [...db.analyses.values()]
                      .filter((a) => a.candidate_id === c.id && a.user_id === userId)
                      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
                  }));
                return { data: candidates, error: null };
              },
            };
            return chain;
          },
        };
      }

      // analyses
      return {
        insert(values: {
          candidate_id: string;
          user_id: string;
          company_id?: string | null;
          requirements: string;
          handbook: string;
          match_score: number;
          strengths: Json;
          gaps: Json;
          interview_questions: Json;
          onboarding: Json;
        }) {
          const row: AnalysisRow = {
            id: makeId(),
            candidate_id: values.candidate_id,
            company_id: values.company_id ?? null,
            user_id: values.user_id,
            requirements: values.requirements,
            handbook: values.handbook,
            match_score: values.match_score,
            strengths: values.strengths ?? [],
            gaps: values.gaps ?? [],
            interview_questions: values.interview_questions ?? [],
            onboarding: values.onboarding ?? {},
            created_at: new Date().toISOString(),
          };
          db.analyses.set(row.id, row);
          return {
            select(_cols: string) {
              return {
                async single() {
                  return { data: { id: row.id }, error: null };
                },
              };
            },
          };
        },
      };
    },
  };
}
