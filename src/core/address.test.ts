import { describe, expect, it } from 'vitest'
import { isValidMayaMainnetAddress } from './address'

describe('MAYAChain destination validation', () => {
  it('accepts a valid maya1 Bech32 mainnet address', () => {
    expect(
      isValidMayaMainnetAddress(
        'maya19wnueuh5qqycqc45h75ruld2tkc5tk5syy8s35',
      ),
    ).toBe(true)
  })

  it('rejects a destination with an invalid checksum', () => {
    expect(
      isValidMayaMainnetAddress(
        'maya19wnueuh5qqycqc45h75ruld2tkc5tk5syy8s34',
      ),
    ).toBe(false)
  })

  it('rejects a valid address from another Cosmos network', () => {
    expect(
      isValidMayaMainnetAddress(
        'cosmos19wnueuh5qqycqc45h75ruld2tkc5tk5sz5q8jm',
      ),
    ).toBe(false)
  })
})
