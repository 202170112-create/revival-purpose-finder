import { z } from "zod";
import {
  criterionBreakdownSchema,
  type AnalysisResult,
  type CriterionBreakdownItem,
  type PolicyComplianceItem,
} from "@/lib/analyze.functions";
import type { AnswerEvaluationResult } from "@/lib/answer-simulator";
import { getAutoDecision, type HrDecisionStatus } from "@/lib/cv-decision";

export const ENCRYPTED_VAULT_STORAGE_KEY = "nukhba_encrypted_vault_v1";
export const PREVIEW_DEFAULT_PASSCODE = "2026";
export const MIN_VAULT_PASSCODE_LENGTH = 4;

export type VaultRole = "owner" | "hr";

export const VAULT_ROLE_LABELS: Record<VaultRole, string> = {
  owner: "صاحب الشركة",
  hr: "موظف HR",
};

export type VaultCandidateRecord = {
  id: string;
  candidateName: string;
  jobTitle: string;
  matchScore: number;
  decisionTier: "recommended" | "review" | "reject";
  decisionLabel: string;
  hrDecision?: HrDecisionStatus;
  hrNote?: string;
  policySummary: string;
  strengths: string[];
  gaps: string[];
  interviewQuestions: string[];
  onboarding: { days_1_2: string[]; days_3_5: string[] };
  policyCompliance: PolicyComplianceItem[];
  criteriaBreakdown?: CriterionBreakdownItem[];
  savedAt: string;
};

export type VaultSimulatorRecord = {
  id: string;
  candidateName: string;
  jobTitle: string;
  scenarioTitle: string;
  scenarioQuestion: string;
  candidateAnswer: string;
  score: number;
  status: AnswerEvaluationResult["status"];
  correctiveGuidance: string;
  evaluatedAt: string;
};

export type VaultPayload = {
  candidates: VaultCandidateRecord[];
  simulatorEvaluations: VaultSimulatorRecord[];
};

const policyComplianceItemSchema = z.object({
  rule: z.string(),
  status: z.enum(["met", "partial", "missing"]),
  note: z.string(),
});

const vaultCandidateRecordSchema = z.object({
  id: z.string(),
  candidateName: z.string(),
  jobTitle: z.string(),
  matchScore: z.number(),
  decisionTier: z.enum(["recommended", "review", "reject"]),
  decisionLabel: z.string(),
  hrDecision: z.enum(["approved", "review", "rejected"]).optional(),
  hrNote: z.string().optional(),
  policySummary: z.string(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  interviewQuestions: z.array(z.string()),
  onboarding: z.object({
    days_1_2: z.array(z.string()),
    days_3_5: z.array(z.string()),
  }),
  policyCompliance: z.array(policyComplianceItemSchema),
  criteriaBreakdown: z.array(criterionBreakdownSchema).default([]),
  savedAt: z.string(),
});

const vaultSimulatorRecordSchema = z.object({
  id: z.string(),
  candidateName: z.string(),
  jobTitle: z.string(),
  scenarioTitle: z.string(),
  scenarioQuestion: z.string(),
  candidateAnswer: z.string(),
  score: z.number(),
  status: z.enum(["مطابق للدليل", "مطابق جزئياً", "غير مطابق / مخالف للدليل"]),
  correctiveGuidance: z.string(),
  evaluatedAt: z.string(),
});

const vaultPayloadSchema = z.object({
  candidates: z.array(vaultCandidateRecordSchema),
  simulatorEvaluations: z.array(vaultSimulatorRecordSchema),
});

const roleWrapSchema = z.object({
  salt: z.string(),
  iv: z.string(),
  wrappedMasterKey: z.string(),
  isDefault: z.boolean(),
});

const pendingEntrySchema = z.object({
  ephemeralPublicKey: z.record(z.string(), z.unknown()),
  iv: z.string(),
  ciphertext: z.string(),
});

const encryptedVaultEnvelopeSchema = z.object({
  version: z.literal(1),
  publicKeyJwk: z.record(z.string(), z.unknown()),
  encryptedPrivateKey: z.object({
    iv: z.string(),
    ciphertext: z.string(),
  }),
  roleWraps: z.object({
    owner: roleWrapSchema,
    hr: roleWrapSchema,
  }),
  encryptedPayload: z
    .object({
      iv: z.string(),
      ciphertext: z.string(),
    })
    .nullable(),
  pendingSealedEntries: z.array(pendingEntrySchema),
});

type EncryptedVaultEnvelope = z.infer<typeof encryptedVaultEnvelopeSchema>;
type RoleWrap = z.infer<typeof roleWrapSchema>;

export type VaultStatusSummary = {
  initialized: boolean;
  roleDefaults: Record<VaultRole, boolean>;
  pendingCount: number;
  hasEncryptedData: boolean;
};

export type UnlockedVaultSession = {
  role: VaultRole;
  masterKey: CryptoKey;
  payload: VaultPayload;
};

const EMPTY_PAYLOAD: VaultPayload = {
  candidates: [],
  simulatorEvaluations: [],
};

function getSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error("المتصفح الحالي لا يدعم واجهة التشفير الآمن (Web Crypto API).");
  }
  return cryptoObj.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeUtf8(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const view = new Uint8Array(buffer);
  view.set(encoded);
  return view;
}

function decodeUtf8(buffer: ArrayBuffer): string {
  return new TextDecoder().decode(buffer);
}

async function deriveKeyEncryptionKey(
  passcode: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const baseKey = await subtle.importKey("raw", encodeUtf8(passcode), { name: "PBKDF2" }, false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100_000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptWithAesGcm(
  key: CryptoKey,
  plaintext: Uint8Array<ArrayBuffer>,
): Promise<{ iv: string; ciphertext: string }> {
  const subtle = getSubtle();
  const iv = getRandomBytes(12);
  const encrypted = await subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

async function decryptWithAesGcm(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string,
): Promise<ArrayBuffer> {
  const subtle = getSubtle();
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);
  return subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
}

async function wrapMasterKeyForPasscode(
  masterKeyRaw: Uint8Array<ArrayBuffer>,
  passcode: string,
  isDefault: boolean,
): Promise<RoleWrap> {
  const salt = getRandomBytes(16);
  const kek = await deriveKeyEncryptionKey(passcode, salt);
  const wrapped = await encryptWithAesGcm(kek, masterKeyRaw);
  return {
    salt: bytesToBase64(salt),
    iv: wrapped.iv,
    wrappedMasterKey: wrapped.ciphertext,
    isDefault,
  };
}

async function unwrapMasterKeyWithPasscode(wrap: RoleWrap, passcode: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const salt = base64ToBytes(wrap.salt);
  const kek = await deriveKeyEncryptionKey(passcode, salt);
  const rawBuffer = await decryptWithAesGcm(kek, wrap.iv, wrap.wrappedMasterKey);
  return subtle.importKey("raw", rawBuffer, { name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

function readEnvelopeFromStorage(): EncryptedVaultEnvelope | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ENCRYPTED_VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = encryptedVaultEnvelopeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeEnvelopeToStorage(envelope: EncryptedVaultEnvelope): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ENCRYPTED_VAULT_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota errors safely
  }
}

async function createFreshEnvelope(): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtle();
  const masterKeyRaw = getRandomBytes(32);
  const masterKey = await subtle.importKey(
    "raw",
    masterKeyRaw,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );

  const ecdhPair = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveKey",
  ]);
  const publicKeyJwk = (await subtle.exportKey("jwk", ecdhPair.publicKey)) as Record<
    string,
    unknown
  >;
  const privateKeyJwk = await subtle.exportKey("jwk", ecdhPair.privateKey);
  const encryptedPrivateKey = await encryptWithAesGcm(
    masterKey,
    encodeUtf8(JSON.stringify(privateKeyJwk)),
  );

  const ownerWrap = await wrapMasterKeyForPasscode(masterKeyRaw, PREVIEW_DEFAULT_PASSCODE, true);
  const hrWrap = await wrapMasterKeyForPasscode(masterKeyRaw, PREVIEW_DEFAULT_PASSCODE, true);

  const envelope: EncryptedVaultEnvelope = {
    version: 1,
    publicKeyJwk,
    encryptedPrivateKey,
    roleWraps: {
      owner: ownerWrap,
      hr: hrWrap,
    },
    encryptedPayload: null,
    pendingSealedEntries: [],
  };
  writeEnvelopeToStorage(envelope);
  return envelope;
}

async function ensureEnvelope(): Promise<EncryptedVaultEnvelope> {
  const existing = readEnvelopeFromStorage();
  if (existing) return existing;
  return createFreshEnvelope();
}

export function getVaultStatusSummary(): VaultStatusSummary {
  const envelope = readEnvelopeFromStorage();
  if (!envelope) {
    return {
      initialized: false,
      roleDefaults: { owner: true, hr: true },
      pendingCount: 0,
      hasEncryptedData: false,
    };
  }
  return {
    initialized: true,
    roleDefaults: {
      owner: envelope.roleWraps.owner.isDefault,
      hr: envelope.roleWraps.hr.isDefault,
    },
    pendingCount: envelope.pendingSealedEntries.length,
    hasEncryptedData:
      Boolean(envelope.encryptedPayload) || envelope.pendingSealedEntries.length > 0,
  };
}

function mergePayloadDelta(current: VaultPayload, delta: Partial<VaultPayload>): VaultPayload {
  const candidateMap = new Map<string, VaultCandidateRecord>();
  for (const item of current.candidates) {
    candidateMap.set(item.id, item);
  }
  for (const incoming of delta.candidates ?? []) {
    const existing = candidateMap.get(incoming.id);
    if (!existing) {
      candidateMap.set(incoming.id, incoming);
      continue;
    }
    const resolvedDecision = incoming.hrDecision ?? existing.hrDecision;
    const resolvedNote = incoming.hrNote ?? existing.hrNote;
    const { hrDecision: _d1, hrNote: _n1, ...existingBase } = existing;
    const { hrDecision: _d2, hrNote: _n2, ...incomingBase } = incoming;
    candidateMap.set(incoming.id, {
      ...existingBase,
      ...incomingBase,
      ...(resolvedDecision ? { hrDecision: resolvedDecision } : {}),
      ...(resolvedNote !== undefined ? { hrNote: resolvedNote } : {}),
    });
  }

  const simMap = new Map<string, VaultSimulatorRecord>();
  for (const sim of current.simulatorEvaluations) {
    simMap.set(sim.id, sim);
  }
  for (const incoming of delta.simulatorEvaluations ?? []) {
    simMap.set(incoming.id, incoming);
  }

  const candidates = Array.from(candidateMap.values()).sort((a, b) =>
    b.savedAt.localeCompare(a.savedAt),
  );
  const simulatorEvaluations = Array.from(simMap.values()).sort((a, b) =>
    b.evaluatedAt.localeCompare(a.evaluatedAt),
  );

  return {
    candidates: candidates.slice(0, 200),
    simulatorEvaluations: simulatorEvaluations.slice(0, 200),
  };
}

async function sealDeltaWithPublicKey(
  envelope: EncryptedVaultEnvelope,
  delta: Partial<VaultPayload>,
): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtle();
  const vaultPubKey = await subtle.importKey(
    "jwk",
    envelope.publicKeyJwk as JsonWebKey,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ephemeral = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveKey",
  ]);
  const sharedAesKey = await subtle.deriveKey(
    { name: "ECDH", public: vaultPubKey },
    ephemeral.privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const encrypted = await encryptWithAesGcm(sharedAesKey, encodeUtf8(JSON.stringify(delta)));
  const ephPubJwk = (await subtle.exportKey("jwk", ephemeral.publicKey)) as Record<string, unknown>;

  const nextEnvelope: EncryptedVaultEnvelope = {
    ...envelope,
    pendingSealedEntries: [
      ...envelope.pendingSealedEntries,
      {
        ephemeralPublicKey: ephPubJwk,
        iv: encrypted.iv,
        ciphertext: encrypted.ciphertext,
      },
    ],
  };
  writeEnvelopeToStorage(nextEnvelope);
  return nextEnvelope;
}

async function persistUnlockedPayload(
  envelope: EncryptedVaultEnvelope,
  masterKey: CryptoKey,
  payload: VaultPayload,
): Promise<EncryptedVaultEnvelope> {
  const encryptedPayload = await encryptWithAesGcm(masterKey, encodeUtf8(JSON.stringify(payload)));
  const next: EncryptedVaultEnvelope = {
    ...envelope,
    encryptedPayload,
    pendingSealedEntries: [],
  };
  writeEnvelopeToStorage(next);
  return next;
}

export async function unlockEncryptedVault(
  role: VaultRole,
  passcode: string,
): Promise<{ ok: true; session: UnlockedVaultSession } | { ok: false; error: string }> {
  const cleanCode = passcode.trim();
  if (!cleanCode) {
    return { ok: false, error: "يرجى إدخال رمز الدخول الخاص بالصلاحية." };
  }

  try {
    const envelope = await ensureEnvelope();
    const wrap = envelope.roleWraps[role];

    let masterKey: CryptoKey;
    try {
      masterKey = await unwrapMasterKeyWithPasscode(wrap, cleanCode);
    } catch {
      return {
        ok: false,
        error: `رمز الدخول غير صحيح لصلاحية «${VAULT_ROLE_LABELS[role]}».`,
      };
    }

    let payload: VaultPayload = EMPTY_PAYLOAD;
    if (envelope.encryptedPayload) {
      const payloadBuffer = await decryptWithAesGcm(
        masterKey,
        envelope.encryptedPayload.iv,
        envelope.encryptedPayload.ciphertext,
      );
      const parsed = vaultPayloadSchema.safeParse(JSON.parse(decodeUtf8(payloadBuffer)));
      if (parsed.success) {
        payload = {
          candidates: parsed.data.candidates.map(({ hrDecision, hrNote, ...rest }) => ({
            ...rest,
            ...(hrDecision ? { hrDecision } : {}),
            ...(hrNote !== undefined ? { hrNote } : {}),
          })),
          simulatorEvaluations: parsed.data.simulatorEvaluations,
        };
      }
    }

    if (envelope.pendingSealedEntries.length > 0) {
      const subtle = getSubtle();
      const privateKeyBuf = await decryptWithAesGcm(
        masterKey,
        envelope.encryptedPrivateKey.iv,
        envelope.encryptedPrivateKey.ciphertext,
      );
      const privateKeyJwk = JSON.parse(decodeUtf8(privateKeyBuf)) as JsonWebKey;
      const vaultPrivateKey = await subtle.importKey(
        "jwk",
        privateKeyJwk,
        { name: "ECDH", namedCurve: "P-256" },
        false,
        ["deriveKey"],
      );

      for (const entry of envelope.pendingSealedEntries) {
        const ephPub = await subtle.importKey(
          "jwk",
          entry.ephemeralPublicKey as JsonWebKey,
          { name: "ECDH", namedCurve: "P-256" },
          false,
          [],
        );
        const sharedKey = await subtle.deriveKey(
          { name: "ECDH", public: ephPub },
          vaultPrivateKey,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"],
        );
        const decryptedDeltaBuf = await decryptWithAesGcm(sharedKey, entry.iv, entry.ciphertext);
        const deltaRaw = JSON.parse(decodeUtf8(decryptedDeltaBuf)) as Partial<VaultPayload>;
        payload = mergePayloadDelta(payload, deltaRaw);
      }

      await persistUnlockedPayload(envelope, masterKey, payload);
    }

    return {
      ok: true,
      session: {
        role,
        masterKey,
        payload,
      },
    };
  } catch (err) {
    console.error("unlockEncryptedVault failed", err);
    return {
      ok: false,
      error: "تعذّر فك تشفير السجلات. تأكد من سلامة التخزين المحلي وحاول مجدداً.",
    };
  }
}

export async function updateVaultPasscode(params: {
  role: VaultRole;
  currentPasscode: string;
  newPasscode: string;
  applyToBothRoles?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const newCode = params.newPasscode.trim();
  if (newCode.length < MIN_VAULT_PASSCODE_LENGTH) {
    return {
      ok: false,
      error: `يجب ألا يقل رمز الدخول الجديد عن ${MIN_VAULT_PASSCODE_LENGTH.toLocaleString("ar")} أحرف أو أرقام.`,
    };
  }

  try {
    const subtle = getSubtle();
    const envelope = await ensureEnvelope();
    const roleWrap = envelope.roleWraps[params.role];

    const verifyCode =
      params.currentPasscode.trim() || (roleWrap.isDefault ? PREVIEW_DEFAULT_PASSCODE : "");
    if (!verifyCode) {
      return { ok: false, error: "يرجى إدخال رمز الدخول الحالي للتحقق قبل تغييره." };
    }

    let masterKey: CryptoKey;
    try {
      masterKey = await unwrapMasterKeyWithPasscode(roleWrap, verifyCode);
    } catch {
      return {
        ok: false,
        error: `رمز الدخول الحالي غير صحيح لصلاحية «${VAULT_ROLE_LABELS[params.role]}».`,
      };
    }

    const masterRaw = new Uint8Array(await subtle.exportKey("raw", masterKey));
    const nextOwnerWrap =
      params.role === "owner" || params.applyToBothRoles
        ? await wrapMasterKeyForPasscode(masterRaw, newCode, false)
        : envelope.roleWraps.owner;
    const nextHrWrap =
      params.role === "hr" || params.applyToBothRoles
        ? await wrapMasterKeyForPasscode(masterRaw, newCode, false)
        : envelope.roleWraps.hr;

    const updatedEnvelope: EncryptedVaultEnvelope = {
      ...envelope,
      roleWraps: {
        owner: nextOwnerWrap,
        hr: nextHrWrap,
      },
    };
    writeEnvelopeToStorage(updatedEnvelope);
    return { ok: true };
  } catch (err) {
    console.error("updateVaultPasscode failed", err);
    return { ok: false, error: "تعذّر تحديث رمز الدخول حالياً." };
  }
}

export async function saveEncryptedRecordsDelta(
  delta: Partial<VaultPayload>,
  unlockedSession: UnlockedVaultSession | null,
): Promise<VaultPayload | null> {
  const envelope = await ensureEnvelope();
  if (unlockedSession) {
    const nextPayload = mergePayloadDelta(unlockedSession.payload, delta);
    await persistUnlockedPayload(envelope, unlockedSession.masterKey, nextPayload);
    return nextPayload;
  }

  await sealDeltaWithPublicKey(envelope, delta);
  return null;
}

export async function deleteVaultRecord(params: {
  session: UnlockedVaultSession;
  type: "candidate" | "simulator";
  id: string;
}): Promise<VaultPayload> {
  const envelope = await ensureEnvelope();
  const nextPayload: VaultPayload =
    params.type === "candidate"
      ? {
          ...params.session.payload,
          candidates: params.session.payload.candidates.filter((c) => c.id !== params.id),
        }
      : {
          ...params.session.payload,
          simulatorEvaluations: params.session.payload.simulatorEvaluations.filter(
            (s) => s.id !== params.id,
          ),
        };
  await persistUnlockedPayload(envelope, params.session.masterKey, nextPayload);
  return nextPayload;
}

export async function bulkDeleteVaultCandidates(params: {
  session: UnlockedVaultSession;
  ids: string[];
}): Promise<VaultPayload> {
  const envelope = await ensureEnvelope();
  const idSet = new Set(params.ids);
  const nextPayload: VaultPayload = {
    ...params.session.payload,
    candidates: params.session.payload.candidates.filter((c) => !idSet.has(c.id)),
  };
  await persistUnlockedPayload(envelope, params.session.masterKey, nextPayload);
  return nextPayload;
}

export async function replaceVaultCandidates(params: {
  session: UnlockedVaultSession;
  candidates: VaultCandidateRecord[];
}): Promise<VaultPayload> {
  const envelope = await ensureEnvelope();
  const nextPayload: VaultPayload = {
    ...params.session.payload,
    candidates: params.candidates,
  };
  await persistUnlockedPayload(envelope, params.session.masterKey, nextPayload);
  return nextPayload;
}

export async function clearUnlockedVaultRecords(
  session: UnlockedVaultSession,
): Promise<VaultPayload> {
  const envelope = await ensureEnvelope();
  const nextPayload: VaultPayload = { candidates: [], simulatorEvaluations: [] };
  await persistUnlockedPayload(envelope, session.masterKey, nextPayload);
  return nextPayload;
}

export function buildVaultCandidateRecord(params: {
  id: string;
  candidateName: string;
  jobTitle: string;
  result: AnalysisResult;
  hrDecision?: HrDecisionStatus;
  hrNote?: string;
  savedAt?: string;
}): VaultCandidateRecord {
  const auto = getAutoDecision(params.result);
  const compliance = params.result.policy_compliance;
  const missingMandatory = compliance.filter(
    (c) => c.status === "missing" && c.rule.startsWith("شرط إلزامي:"),
  ).length;
  const metCount = compliance.filter((c) => c.status === "met").length;

  const policySummary =
    compliance.length === 0
      ? "السياسة القياسية للوظيفة"
      : missingMandatory > 0
        ? `فشل شرطاً إلزامياً (${metCount.toLocaleString("ar")}/${compliance.length.toLocaleString("ar")})`
        : `${metCount.toLocaleString("ar")}/${compliance.length.toLocaleString("ar")} مستوفى`;

  return {
    id: params.id,
    candidateName: params.candidateName.trim() || "مرشح",
    jobTitle: params.jobTitle.trim() || "غير محدد",
    matchScore: params.result.match_score,
    decisionTier: auto.tier,
    decisionLabel: auto.label,
    ...(params.hrDecision ? { hrDecision: params.hrDecision } : {}),
    ...(params.hrNote?.trim() ? { hrNote: params.hrNote.trim() } : {}),
    policySummary,
    strengths: params.result.strengths,
    gaps: params.result.gaps,
    interviewQuestions: params.result.interview_questions,
    onboarding: params.result.onboarding,
    policyCompliance: compliance,
    criteriaBreakdown: params.result.criteria_breakdown ?? [],
    savedAt: params.savedAt ?? new Date().toISOString(),
  };
}
