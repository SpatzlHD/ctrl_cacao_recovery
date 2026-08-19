import { bech32 } from '@scure/base'

const MAYA_MAINNET_PREFIX = 'maya'
const COSMOS_ACCOUNT_BYTES = 20
const MAX_BECH32_LENGTH = 90

/**
 * Validates a MAYAChain mainnet account without relying on CosmJS's default
 * Bech32 length argument, which has changed incompatibly across releases.
 */
export function isValidMayaMainnetAddress(address: string): boolean {
  if (address !== address.toLowerCase()) return false

  try {
    const decoded = bech32.decode(
      address as `${string}1${string}`,
      MAX_BECH32_LENGTH,
    )
    if (decoded.prefix !== MAYA_MAINNET_PREFIX) return false
    return bech32.fromWords(decoded.words).length === COSMOS_ACCOUNT_BYTES
  } catch {
    return false
  }
}
