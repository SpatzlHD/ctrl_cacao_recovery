import { describe, expect, it } from 'vitest'
import { decryptKeystore } from './decrypt'
import { TEST_KEYSTORE, TEST_PASSWORD, TEST_PHRASE } from '../test/fixture'

describe('decryptKeystore', () => {
  it('decrypts a synthetic XChain keystore with Web Crypto', async () => {
    await expect(decryptKeystore(TEST_KEYSTORE, TEST_PASSWORD)).resolves.toBe(
      TEST_PHRASE,
    )
  })

  it('rejects an incorrect password', async () => {
    await expect(decryptKeystore(TEST_KEYSTORE, 'wrong password')).rejects.toThrow(
      'Invalid password',
    )
  })
})
