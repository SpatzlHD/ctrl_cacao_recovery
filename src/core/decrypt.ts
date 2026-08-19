import { blake2b } from '@noble/hashes/blake2'
import type { Keystore } from '@xchainjs/xchain-crypto'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

function fromHex(value: string): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(new ArrayBuffer(value.length / 2))
  for (let index = 0; index < value.length; index += 2) {
    result[index / 2] = Number.parseInt(value.slice(index, index + 2), 16)
  }
  return result
}

function equalConstantTime(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index]
  }
  return difference === 0
}

/** Decrypts the XChain v1 keystore format using browser-native Web Crypto. */
export async function decryptKeystore(
  keystore: Keystore,
  password: string,
): Promise<string> {
  const salt = fromHex(keystore.crypto.kdfparams.salt)
  const ciphertext = fromHex(keystore.crypto.ciphertext)
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations: keystore.crypto.kdfparams.c,
    },
    passwordKey,
    keystore.crypto.kdfparams.dklen * 8,
  )
  const derivedKey = new Uint8Array(derivedBits)
  const macPayload = new Uint8Array(16 + ciphertext.length)
  macPayload.set(derivedKey.slice(16, 32), 0)
  macPayload.set(ciphertext, 16)
  const computedMac = blake2b(macPayload, { dkLen: 32 })
  const expectedMac = fromHex(keystore.crypto.mac)
  if (!equalConstantTime(computedMac, expectedMac)) {
    throw new Error('Invalid password')
  }

  const aesKey = await crypto.subtle.importKey(
    'raw',
    derivedKey.slice(0, 16),
    'AES-CTR',
    false,
    ['decrypt'],
  )
  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-CTR',
      counter: fromHex(keystore.crypto.cipherparams.iv),
      length: 128,
    },
    aesKey,
    ciphertext,
  )
  return decoder.decode(plaintext)
}
