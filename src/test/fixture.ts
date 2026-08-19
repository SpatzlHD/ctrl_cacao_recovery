import type { Keystore } from '@xchainjs/xchain-crypto'

export const TEST_PHRASE =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
export const TEST_PASSWORD = 'correct horse battery staple'

/** Synthetic, fundless fixture. Never replace with a real wallet backup. */
export const TEST_KEYSTORE: Keystore = {
  crypto: {
    cipher: 'aes-128-ctr',
    ciphertext:
      '3de95c9cf5a6b05a8e3891014c035909b6b9c9c1c02125710fb8767906cef6715c33c6239ec86e3a9cf4043ac5d97b9d174648992beb58fa7429431fc539241960d9585dd216cfac77167e5fae18efc8b72750db4e0c7eac0f3b00ec55',
    cipherparams: { iv: '202122232425262728292a2b2c2d2e2f' },
    kdf: 'pbkdf2',
    kdfparams: {
      prf: 'hmac-sha256',
      dklen: 32,
      salt: '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f',
      c: 1_000,
    },
    mac: '9f377f3e94ff34c5aade08a9272e890b0bce32c6b888025bc4806ed7bca8b1a1',
  },
  id: 'synthetic-fixture',
  version: 1,
  meta: 'xchain-keystore',
}
