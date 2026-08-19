import { describe, expect, it } from 'vitest'
import { MAX_BACKUP_BYTES, parseBackupJson } from './keystore'
import { TEST_KEYSTORE } from '../test/fixture'

describe('parseBackupJson', () => {
  it('accepts a direct XChain keystore', () => {
    const result = parseBackupJson(JSON.stringify(TEST_KEYSTORE))
    expect(result).toEqual([TEST_KEYSTORE])
  })

  it('finds nested keystores and removes duplicates', () => {
    const result = parseBackupJson(
      JSON.stringify({
        version: 'legacy-backup',
        wallets: [{ encrypted: TEST_KEYSTORE }, { duplicate: TEST_KEYSTORE }],
      }),
    )
    expect(result).toHaveLength(1)
    expect(result[0].crypto.mac).toBe(TEST_KEYSTORE.crypto.mac)
  })

  it('supports the legacy capitalized Crypto property', () => {
    const { crypto, ...metadata } = TEST_KEYSTORE
    const [result] = parseBackupJson(JSON.stringify({ ...metadata, Crypto: crypto }))
    expect(result.crypto).toEqual(crypto)
  })

  it('rejects unsupported cipher parameters', () => {
    const unsupported = structuredClone(TEST_KEYSTORE) as unknown as {
      crypto: { cipher: string }
    }
    unsupported.crypto.cipher = 'aes-256-gcm'
    expect(() => parseBackupJson(JSON.stringify(unsupported))).toThrow(
      'No supported Ctrl/XChain mnemonic keystore',
    )
  })

  it('enforces the backup size limit', () => {
    const oversized = JSON.stringify({ value: 'x'.repeat(MAX_BACKUP_BYTES) })
    expect(() => parseBackupJson(oversized)).toThrow('2 MB safety limit')
  })
})
