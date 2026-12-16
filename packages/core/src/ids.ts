// Identifiers and tokens. Randomness comes from crypto.getRandomValues (NFR6.3, NFR6.7).

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

let lastTime = -1;
let lastRandom: number[] = [];

/**
 * ULID: 48-bit time + 80-bit randomness, Crockford base32, lexically sortable.
 * Monotonic: ids made within the same millisecond (or with a time that went backwards, e.g. a fake
 * clock) keep increasing, so items of one order keep the order they were created in.
 */
export function ulid(time: number = Date.now()): string {
  let t = Math.max(time, lastTime);
  if (t === lastTime) {
    // Same millisecond: increment the previous random part (carry across digits).
    const next = [...lastRandom];
    let i = next.length - 1;
    while (i >= 0 && next[i] === 31) {
      next[i] = 0;
      i--;
    }
    if (i < 0) {
      t = lastTime + 1;
      lastRandom = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b % 32);
    } else {
      next[i] = (next[i] ?? 0) + 1;
      lastRandom = next;
    }
  } else {
    lastRandom = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b % 32);
  }
  lastTime = t;
  let out = "";
  let rest = t;
  for (let i = 0; i < 10; i++) {
    out = CROCKFORD.charAt(rest % 32) + out;
    rest = Math.floor(rest / 32);
  }
  return out + lastRandom.map((d) => CROCKFORD.charAt(d)).join("");
}

export type RandomBytes = (length: number) => Uint8Array;

export const secureRandomBytes: RandomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

export function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

/** Opaque token of `bytes` random bytes, base64url encoded. */
export function newToken(bytes: number, random: RandomBytes = secureRandomBytes): string {
  return base64url(random(bytes));
}

/** Letters and digits without the look-alikes 0/O and 1/I/L: 31 characters. */
export const SHORT_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const SHORT_CODE_LENGTH = 6;

/** A short code to type by hand. Unbiased: bytes at or above the largest multiple of the alphabet size are skipped. */
export function newShortCode(random: RandomBytes = secureRandomBytes): string {
  const size = SHORT_CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let out = "";
  while (out.length < SHORT_CODE_LENGTH) {
    for (const byte of random(SHORT_CODE_LENGTH * 2)) {
      if (byte < limit && out.length < SHORT_CODE_LENGTH) out += SHORT_CODE_ALPHABET.charAt(byte % size);
    }
  }
  return out;
}

/** What a person typed, made comparable: upper case, without spaces and dashes. */
export function normalizeShortCode(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

/** A link code is 22 characters; anything this short is looked up as a short code. */
export const SHORT_CODE_MAX_INPUT = 12;

/** One-way SHA-256 hex digest; only hashes of tokens and QR codes are stored. */
export function sha256(value: string): string {
  return new Bun.CryptoHasher("sha256").update(value).digest("hex");
}
