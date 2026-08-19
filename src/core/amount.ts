import BigNumber from 'bignumber.js'

export const CACAO_DECIMALS = 10

export function formatBaseCacao(value: string): string {
  return new BigNumber(value)
    .shiftedBy(-CACAO_DECIMALS)
    .decimalPlaces(CACAO_DECIMALS)
    .toFormat({
      decimalSeparator: '.',
      groupSeparator: ',',
      groupSize: 3,
      fractionGroupSeparator: '',
    })
}

export function recoverableBase(balance: string, fee: string): string {
  const recoverable = new BigNumber(balance).minus(fee)
  return recoverable.isPositive() ? recoverable.toFixed(0) : '0'
}
