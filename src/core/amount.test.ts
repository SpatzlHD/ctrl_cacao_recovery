import { describe, expect, it } from 'vitest'
import { formatBaseCacao, recoverableBase } from './amount'

describe('CACAO amounts', () => {
  it('formats ten-decimal base amounts without precision loss', () => {
    expect(formatBaseCacao('12345678901234567890')).toBe('1,234,567,890.123456789')
  })

  it('subtracts fees and never returns a negative sweep amount', () => {
    expect(recoverableBase('1000', '250')).toBe('750')
    expect(recoverableBase('250', '250')).toBe('0')
    expect(recoverableBase('100', '250')).toBe('0')
  })
})
