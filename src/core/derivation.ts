export const MAYA_ROOT_DERIVATION_PATH = "m/44'/931'/0'/0/"
export const DEFAULT_SCAN_MAX_INDEX = 20
export const ABSOLUTE_MAX_INDEX = 100

export function formatDerivationPath(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > ABSOLUTE_MAX_INDEX) {
    throw new Error('Derivation index is outside the supported range.')
  }
  return `${MAYA_ROOT_DERIVATION_PATH}${index}`
}

export function normalizeScanMaxIndex(index: number): number {
  if (!Number.isFinite(index)) return DEFAULT_SCAN_MAX_INDEX
  return Math.min(ABSOLUTE_MAX_INDEX, Math.max(0, Math.trunc(index)))
}
