import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const SEAL_VERSION = "v1";

function deriveAes256Key(masterKey: string): Buffer {
  const trimmed = masterKey.trim();
  if (!trimmed) {
    throw new Error("KYRIN_MASTER_KEY must be a non-empty secret.");
  }
  return createHash("sha256").update(trimmed, "utf8").digest();
}

/**
 * Encrypts a managed merchant quote signing key with AES-256-GCM bound to optional AAD context
 * (e.g. `${chainId}:${ownerAddress}:${handleHash}`).
 */
export function sealManagedQuoteKey(
  plaintextHex: string,
  masterKey: string,
  aadContext?: string,
): string {
  const key = deriveAes256Key(masterKey);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  if (aadContext) {
    cipher.setAAD(Buffer.from(aadContext, "utf8"));
  }
  const encrypted = Buffer.concat([
    cipher.update(plaintextHex, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    SEAL_VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function unsealManagedQuoteKey(
  sealedBlob: string,
  masterKey: string,
  aadContext?: string,
): string {
  const parts = sealedBlob.split(".");
  if (parts.length !== 4 || parts[0] !== SEAL_VERSION) {
    throw new Error("Invalid sealed quote key format.");
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const key = deriveAes256Key(masterKey);
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ctB64, "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  if (aadContext) {
    decipher.setAAD(Buffer.from(aadContext, "utf8"));
  }
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}
