import { Client } from '@xchainjs/xchain-mayachain'
import { describe, expect, it } from 'vitest'
import { formatDerivationPath, normalizeScanMaxIndex } from './derivation'
import { TEST_PHRASE } from '../test/fixture'

describe('MAYA derivation', () => {
  it('matches known XChainJS address vectors', () => {
    const client = new Client({ phrase: TEST_PHRASE })
    expect(client.getAddress(0)).toBe(
      'maya1gm00vwsfcp48enm4uv9e5dhm37jtd0ye2fs0sl',
    )
    expect(client.getAddress(1)).toBe(
      'maya1lq2ufla82u5s85gyhe422w6mt02hrxf53hmyzz',
    )
  })

  it('formats and limits scan indexes', () => {
    expect(formatDerivationPath(7)).toBe("m/44'/931'/0'/0/7")
    expect(normalizeScanMaxIndex(-1)).toBe(0)
    expect(normalizeScanMaxIndex(500)).toBe(100)
  })
})
