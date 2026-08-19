import { validatePhrase } from '@xchainjs/xchain-crypto'

/** Canonicalizes human-entered BIP-39 text without attempting word correction. */
export function normalizeRecoveryPhrase(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function isValidRecoveryPhrase(value: string): boolean {
  return validatePhrase(normalizeRecoveryPhrase(value))
}
