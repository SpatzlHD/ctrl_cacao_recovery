export type RecoverySource = {
  id: string
  address: string
  balanceBase: string
  balanceCacao: string
  derivationPath: string
  feeBase: string
  feeCacao: string
  recoverableBase: string
  recoverableCacao: string
  walletIndex: number
}

export type TransferResult = {
  sourceId: string
  address: string
  amountCacao: string
  status: 'success' | 'failed' | 'skipped'
  txHash?: string
  message?: string
}

export type WorkerRequest =
  | { id: string; type: 'unlock'; rawBackup: string; password: string }
  | { id: string; type: 'unlock-phrase'; phrase: string }
  | { id: string; type: 'scan'; maxIndex: number }
  | { id: string; type: 'validate-destination'; destination: string }
  | { id: string; type: 'recover'; destination: string; sourceIds: string[] }
  | { id: string; type: 'clear' }

export type WorkerResponse =
  | {
      id: string
      type: 'unlocked'
      data: { keystoreCount: number; walletCount: number }
    }
  | {
      id: string
      type: 'scan-progress'
      data: { completed: number; total: number }
    }
  | {
      id: string
      type: 'scan-complete'
      data: { scanned: number; sources: RecoverySource[]; unavailable: number }
    }
  | {
      id: string
      type: 'destination-result'
      data: { valid: boolean; isSource: boolean }
    }
  | {
      id: string
      type: 'transfer-progress'
      data: { completed: number; total: number; result: TransferResult }
    }
  | { id: string; type: 'recovery-complete'; data: { results: TransferResult[] } }
  | { id: string; type: 'cleared' }
  | { id: string; type: 'error'; error: string; code?: string }
  | { id: '*'; type: 'expired' }
