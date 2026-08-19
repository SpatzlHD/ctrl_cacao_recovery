import type { Keystore } from '@xchainjs/xchain-crypto'
import { z } from 'zod'

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024
const MAX_OBJECTS_VISITED = 20_000
const MAX_NESTING_DEPTH = 12
const MAX_KEYSTORES = 50

const hex = (minimumBytes: number, maximumBytes: number) =>
  z
    .string()
    .regex(/^[0-9a-fA-F]+$/, 'Expected hexadecimal data')
    .refine(
      (value) =>
        value.length % 2 === 0 &&
        value.length >= minimumBytes * 2 &&
        value.length <= maximumBytes * 2,
      'Unexpected hexadecimal data length',
    )
    .transform((value) => value.toLowerCase())

const cryptoSchema = z
  .object({
    cipher: z.literal('aes-128-ctr'),
    ciphertext: hex(1, 512),
    cipherparams: z.object({ iv: hex(16, 16) }).strict(),
    kdf: z.literal('pbkdf2'),
    kdfparams: z
      .object({
        prf: z.literal('hmac-sha256'),
        dklen: z.literal(32),
        salt: hex(16, 64),
        c: z.number().int().min(1_000).max(5_000_000),
      })
      .strict(),
    mac: hex(32, 32),
  })
  .strict()

const keystoreSchema = z.object({
  crypto: cryptoSchema,
  id: z.string().max(200).optional().default(''),
  version: z.number().int().min(1).max(3).optional().default(1),
  meta: z.string().max(200).optional().default('xchain-keystore'),
})

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupFormatError'
  }
}

const byteLength = (value: string) => new TextEncoder().encode(value).byteLength

const normalizeCandidate = (value: Record<string, unknown>) => {
  if ('crypto' in value) return value
  if ('Crypto' in value) return { ...value, crypto: value.Crypto }
  return value
}

/**
 * Finds and validates XChain-compatible keystores without retaining the rest
 * of the uploaded backup object.
 */
export function parseBackupJson(raw: string): Keystore[] {
  if (byteLength(raw) > MAX_BACKUP_BYTES) {
    throw new BackupFormatError('The backup is larger than the 2 MB safety limit.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new BackupFormatError('This is not a valid JSON backup file.')
  }

  const found: Keystore[] = []
  const fingerprints = new Set<string>()
  const stack: Array<{ value: unknown; depth: number }> = [{ value: parsed, depth: 0 }]
  let visited = 0

  while (stack.length > 0) {
    const current = stack.pop()
    if (!current) break
    visited += 1

    if (visited > MAX_OBJECTS_VISITED) {
      throw new BackupFormatError('The backup contains too many nested values.')
    }
    if (current.depth > MAX_NESTING_DEPTH) {
      throw new BackupFormatError('The backup is nested more deeply than expected.')
    }

    if (Array.isArray(current.value)) {
      for (const item of current.value) {
        stack.push({ value: item, depth: current.depth + 1 })
      }
      continue
    }

    if (!current.value || typeof current.value !== 'object') continue
    const record = current.value as Record<string, unknown>
    const candidate = normalizeCandidate(record)

    if ('crypto' in candidate) {
      const result = keystoreSchema.safeParse(candidate)
      if (result.success) {
        const keystore = result.data as Keystore
        const fingerprint = `${keystore.crypto.mac}:${keystore.crypto.ciphertext}`
        if (!fingerprints.has(fingerprint)) {
          fingerprints.add(fingerprint)
          found.push(keystore)
          if (found.length > MAX_KEYSTORES) {
            throw new BackupFormatError('The backup contains too many keystores.')
          }
        }
      }
    }

    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') {
        stack.push({ value, depth: current.depth + 1 })
      }
    }
  }

  if (found.length === 0) {
    throw new BackupFormatError(
      'No supported Ctrl/XChain mnemonic keystore was found in this file.',
    )
  }

  return found
}
