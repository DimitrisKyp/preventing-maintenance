import { hash, verify } from "@node-rs/argon2";

// Argon2id with OWASP-recommended minimums (19 MiB memory, 2 iterations).
// No 'server-only' import here so CLI scripts (create-admin) can reuse it.
const OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

// Used when the username doesn't exist, so the response takes about as long
// as a real check and doesn't reveal which usernames are valid.
let dummyHash: Promise<string> | undefined;
export async function fakeVerify(password: string): Promise<void> {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(await dummyHash, password);
}

// Length matters far more than complexity rules. 8 is the common floor;
// login rate limiting (rate-limit.ts) makes online guessing impractical.
export const PASSWORD_MIN_LENGTH = 8;
