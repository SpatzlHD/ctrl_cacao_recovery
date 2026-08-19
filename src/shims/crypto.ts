/**
 * XChain crypto imports Node's `crypto` module even when only its BIP39 helpers
 * are used. Sensitive decryption in this app uses Web Crypto directly. These
 * stubs prevent an unnecessary crypto-browserify bundle from being shipped.
 */
const unsupported = () => {
  throw new Error('Node crypto is unavailable in this browser build.')
}

type HashAlgorithm = 'sha256' | 'rmd160' | 'ripemd160'

export function createHash(algorithm: HashAlgorithm) {
  const chunks: Uint8Array[] = []
  const hash = {
    update(value: Uint8Array) {
      chunks.push(new Uint8Array(value))
      return hash
    },
    digest() {
      const value = concatBytes(...chunks)
      return algorithm === 'sha256' ? sha256(value) : ripemd160(value)
    },
  }
  return hash
}

const cryptoShim = {
  createHash,
  createCipheriv: unsupported,
  createDecipheriv: unsupported,
  pbkdf2: unsupported,
  randomBytes: unsupported,
  timingSafeEqual: undefined,
}

export default cryptoShim
import { ripemd160 } from '@noble/hashes/ripemd160'
import { sha256 } from '@noble/hashes/sha256'
import { concatBytes } from '@noble/hashes/utils'
