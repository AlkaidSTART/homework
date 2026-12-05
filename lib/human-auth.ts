import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const HUMAN_AUTH_COOKIE = "human_auth_token";

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const HUMAN_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_USED_NONCES = 2000;

type GlobalWithHumanAuth = typeof globalThis & {
  __humanAuthSecret?: string;
  __usedChallengeNonces?: Map<string, number>;
};

function getAuthSecret(): string {
  const envSecret = process.env.HUMAN_AUTH_SECRET || process.env.AUTH_SECRET;
  if (envSecret && envSecret.trim().length > 0) {
    return envSecret.trim();
  }
  const g = globalThis as GlobalWithHumanAuth;
  if (!g.__humanAuthSecret) {
    g.__humanAuthSecret = randomBytes(32).toString("hex");
  }
  return g.__humanAuthSecret;
}

function getUsedNonces(): Map<string, number> {
  const g = globalThis as GlobalWithHumanAuth;
  if (!g.__usedChallengeNonces) {
    g.__usedChallengeNonces = new Map<string, number>();
  }
  return g.__usedChallengeNonces;
}

function cleanupUsedNonces(now: number): void {
  const nonces = getUsedNonces();
  if (nonces.size === 0) return;
  for (const [nonce, exp] of nonces.entries()) {
    if (exp <= now) {
      nonces.delete(nonce);
    }
  }
  if (nonces.size > MAX_USED_NONCES) {
    const overflow = nonces.size - MAX_USED_NONCES;
    let removed = 0;
    for (const key of nonces.keys()) {
      nonces.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function verifySignature(encodedPayload: string, providedSig: string): boolean {
  const expectedSig = signPayload(encodedPayload);
  const a = Buffer.from(expectedSig, "utf8");
  const b = Buffer.from(providedSig, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function encodeSignedToken(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

function decodeSignedToken<T>(token: string): T | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig || !verifySignature(encoded, sig)) return null;
  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

interface ChallengePayload {
  kind: "math-challenge";
  a: number;
  b: number;
  nonce: string;
  exp: number;
}

interface HumanTokenPayload {
  kind: "human-verified";
  nonce: string;
  exp: number;
}

export interface MathChallenge {
  a: number;
  b: number;
  question: string;
  challengeToken: string;
  expiresAt: number;
}

export function createMathChallenge(): MathChallenge {
  const a = randomInt(1, 21); // 1..20
  const b = randomInt(1, 21); // 1..20
  const expiresAt = Date.now() + CHALLENGE_TTL_MS;
  const payload: ChallengePayload = {
    kind: "math-challenge",
    a,
    b,
    nonce: randomBytes(12).toString("base64url"),
    exp: expiresAt,
  };

  return {
    a,
    b,
    question: `${a} + ${b} = ?`,
    challengeToken: encodeSignedToken(payload),
    expiresAt,
  };
}

export function verifyMathChallenge(
  challengeToken: string,
  rawAnswer: unknown,
):
  | { ok: true; humanToken: string; expiresAt: number }
  | { ok: false; error: string; expired?: boolean } {
  const payload = decodeSignedToken<ChallengePayload>(challengeToken);
  const now = Date.now();
  cleanupUsedNonces(now);

  if (!payload || payload.kind !== "math-challenge") {
    return { ok: false, error: "验证题目无效，请刷新题目重试", expired: true };
  }

  if (payload.exp <= now) {
    return { ok: false, error: "验证题目已过期，请刷新题目重试", expired: true };
  }

  const usedNonces = getUsedNonces();
  if (usedNonces.has(payload.nonce)) {
    return { ok: false, error: "该题目已使用，请刷新获取新题目", expired: true };
  }

  const parsed =
    typeof rawAnswer === "number"
      ? rawAnswer
      : typeof rawAnswer === "string" && rawAnswer.trim() !== ""
        ? Number(rawAnswer.trim())
        : Number.NaN;

  if (!Number.isInteger(parsed)) {
    return { ok: false, error: "请输入有效的整数计算结果" };
  }

  const expected = payload.a + payload.b;
  if (parsed !== expected) {
    return { ok: false, error: "计算结果不正确，请重新计算" };
  }

  // Mark challenge nonce as consumed to prevent replay
  usedNonces.set(payload.nonce, payload.exp);

  const tokenExpiresAt = now + HUMAN_TOKEN_TTL_MS;
  const tokenPayload: HumanTokenPayload = {
    kind: "human-verified",
    nonce: randomBytes(12).toString("base64url"),
    exp: tokenExpiresAt,
  };

  return {
    ok: true,
    humanToken: encodeSignedToken(tokenPayload),
    expiresAt: tokenExpiresAt,
  };
}

export function verifyHumanToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const payload = decodeSignedToken<HumanTokenPayload>(token);
  if (!payload || payload.kind !== "human-verified") return false;
  return payload.exp > Date.now();
}

export function extractHumanTokenFromRequest(
  request: Request,
  bodyToken?: string,
): string | null {
  const headerToken = request.headers.get("x-human-auth")?.trim();
  if (headerToken) return headerToken;

  if (bodyToken && typeof bodyToken === "string" && bodyToken.trim()) {
    return bodyToken.trim();
  }

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === HUMAN_AUTH_COOKIE) {
      const val = rest.join("=").trim();
      return val ? decodeURIComponent(val) : null;
    }
  }

  return null;
}
