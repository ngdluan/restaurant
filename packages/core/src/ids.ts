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

/** One-way SHA-256 hex digest; only hashes of tokens and QR codes are stored. */
export function sha256(value: string): string {
  return new Bun.CryptoHasher("sha256").update(value).digest("hex");
}
