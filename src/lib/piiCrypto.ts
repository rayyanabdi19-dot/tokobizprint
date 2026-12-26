import crypto from 'node:crypto';

const ENC_PREFIX = 'enc:v1:';

function getEncryptionKey(): Buffer | null {
  const raw = process.env['DATA_ENCRYPTION_KEY']?.trim();
  if (!raw || raw.length < 16) return null;
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function isFieldEncryptionConfigured(): boolean {
  return getEncryptionKey() !== null;
}

/**
 * Encrypts sensitive customer PII (phone, address, notes) using AES-256-GCM
 * with a fresh random 12-byte IV when DATA_ENCRYPTION_KEY is configured.
 * If unset, returns trimmed input so Cloud SQL's built-in encryption at rest
 * still protects records without risking unreadable data across restarts.
 */
export function encryptPii(value: string): string {
  const clean = value.trim();
  if (!clean) return '';
  if (clean.startsWith(ENC_PREFIX)) return clean;

  const key = getEncryptionKey();
  if (!key) return clean;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/**
 * Decrypts AES-256-GCM values prefixed with `enc:v1:`.
 * Fails safely to a redacted placeholder if key is missing or tag verification fails.
 */
export function decryptPii(value: string): string {
  if (!value) return '';
  if (!value.startsWith(ENC_PREFIX)) return value;

  const key = getEncryptionKey();
  if (!key) return '[terenkripsi]';

  const parts = value.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) return '[terenkripsi]';

  try {
    const [ivB64, tagB64, cipherB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(cipherB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString('utf8');
  } catch {
    return '[terenkripsi]';
  }
}

/**
 * Produces a deterministic, non-reversible customer lookup key so raw phone numbers
 * are not stored verbatim in the indexed customer_key column.
 */
export function deriveCustomerLookupKey(rawKey: string): string {
  const normalized = rawKey.trim().toLowerCase();
  if (!normalized) return '';
  const key = getEncryptionKey();
  const digest = key
    ? crypto.createHmac('sha256', key).update(normalized, 'utf8').digest('hex')
    : crypto.createHash('sha256').update(`bizprint-customer:${normalized}`, 'utf8').digest('hex');
  return `ck_${digest.slice(0, 40)}`;
}
