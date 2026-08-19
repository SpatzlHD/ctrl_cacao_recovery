import { describe, expect, it } from 'vitest'
import { TEST_PHRASE } from '../test/fixture'
import { isValidRecoveryPhrase, normalizeRecoveryPhrase } from './mnemonic'

describe('recovery phrase handling', () => {
  it('normalizes whitespace and letter case', () => {
    expect(normalizeRecoveryPhrase(`  ${TEST_PHRASE.toUpperCase()}\n`)).toBe(
      TEST_PHRASE,
    )
  })

  it('accepts a valid BIP-39 phrase', () => {
    expect(isValidRecoveryPhrase(TEST_PHRASE)).toBe(true)
  })

  it('rejects invalid words and checksums', () => {
    expect(isValidRecoveryPhrase('abandon abandon abandon')).toBe(false)
    expect(isValidRecoveryPhrase(`${TEST_PHRASE} abandon`)).toBe(false)
  })
})
