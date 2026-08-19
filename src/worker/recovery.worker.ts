/// <reference lib="webworker" />

import './polyfills'
import { Network } from '@xchainjs/xchain-client'
import { validatePhrase } from '@xchainjs/xchain-crypto'
import {
  AssetCacao,
  Client,
  type MayachainClientParams,
} from '@xchainjs/xchain-mayachain'
import { baseAmount } from '@xchainjs/xchain-util'
import BigNumber from 'bignumber.js'
import { isValidMayaMainnetAddress } from '../core/address'
import { formatBaseCacao, recoverableBase } from '../core/amount'
import { decryptKeystore } from '../core/decrypt'
import {
  formatDerivationPath,
  MAYA_ROOT_DERIVATION_PATH,
  normalizeScanMaxIndex,
} from '../core/derivation'
import { BackupFormatError, parseBackupJson } from '../core/keystore'
import { normalizeRecoveryPhrase } from '../core/mnemonic'
import type {
  RecoverySource,
  TransferResult,
  WorkerRequest,
  WorkerResponse,
} from './types'

const SESSION_TTL_MS = 10 * 60 * 1_000
const SCAN_CONCURRENCY = 4
const scope = self as unknown as DedicatedWorkerGlobalScope

type InternalSource = RecoverySource & { phraseIndex: number }

class RecoveryClient extends Client {
  override validateAddress(address: string): boolean {
    return isValidMayaMainnetAddress(address)
  }
}

let phrases: string[] = []
let clients: RecoveryClient[] = []
let sources = new Map<string, InternalSource>()
let expiryTimer: ReturnType<typeof setTimeout> | undefined

const post = (message: WorkerResponse) => scope.postMessage(message)

const clientConfig = (phrase: string): MayachainClientParams => ({
  network: Network.Mainnet,
  phrase,
  rootDerivationPaths: {
    [Network.Mainnet]: MAYA_ROOT_DERIVATION_PATH,
    [Network.Stagenet]: MAYA_ROOT_DERIVATION_PATH,
    [Network.Testnet]: MAYA_ROOT_DERIVATION_PATH,
  },
})

function clearSensitiveState() {
  for (const client of clients) client.purgeClient()
  phrases = []
  clients = []
  sources.clear()
  if (expiryTimer) clearTimeout(expiryTimer)
  expiryTimer = undefined
}

function touchSession() {
  if (expiryTimer) clearTimeout(expiryTimer)
  expiryTimer = setTimeout(() => {
    clearSensitiveState()
    post({ id: '*', type: 'expired' })
  }, SESSION_TTL_MS)
}

function safeError(error: unknown): { message: string; code?: string } {
  if (error instanceof BackupFormatError) {
    return { message: error.message, code: 'UNSUPPORTED_BACKUP' }
  }
  if (error instanceof Error && error.message === 'Invalid password') {
    return {
      message: 'The password is incorrect, or this backup uses an unsupported format.',
      code: 'UNLOCK_FAILED',
    }
  }
  if (error instanceof Error && error.message === 'Invalid recovery phrase') {
    return {
      message: 'Enter a valid BIP-39 recovery phrase with a correct checksum.',
      code: 'INVALID_PHRASE',
    }
  }
  return {
    message: 'The operation could not be completed. No wallet secrets were sent.',
    code: 'OPERATION_FAILED',
  }
}

function cacaoBalanceBase(
  balances: Awaited<ReturnType<Client['getBalance']>>,
): string {
  const cacao = balances.find(
    ({ asset }) => asset.chain === AssetCacao.chain && asset.ticker === AssetCacao.ticker,
  )
  return cacao?.amount.amount().toFixed(0) ?? '0'
}

async function unlock(request: Extract<WorkerRequest, { type: 'unlock' }>) {
  clearSensitiveState()
  const keystores = parseBackupJson(request.rawBackup)
  const uniquePhrases = new Set<string>()

  for (const keystore of keystores) {
    try {
      const phrase = (await decryptKeystore(keystore, request.password)).trim()
      if (validatePhrase(phrase)) uniquePhrases.add(phrase)
    } catch {
      // Backup-all files can contain unrelated encrypted account material.
    }
  }

  if (uniquePhrases.size === 0) {
    throw new Error('Invalid password')
  }

  phrases = [...uniquePhrases]
  clients = phrases.map((phrase) => new RecoveryClient(clientConfig(phrase)))
  request.rawBackup = ''
  request.password = ''
  touchSession()

  post({
    id: request.id,
    type: 'unlocked',
    data: { keystoreCount: keystores.length, walletCount: phrases.length },
  })
}

function unlockPhrase(
  request: Extract<WorkerRequest, { type: 'unlock-phrase' }>,
) {
  clearSensitiveState()
  const phrase = normalizeRecoveryPhrase(request.phrase)
  request.phrase = ''

  if (!validatePhrase(phrase)) {
    throw new Error('Invalid recovery phrase')
  }

  phrases = [phrase]
  clients = [new RecoveryClient(clientConfig(phrase))]
  touchSession()

  post({
    id: request.id,
    type: 'unlocked',
    data: { keystoreCount: 0, walletCount: 1 },
  })
}

async function scan(request: Extract<WorkerRequest, { type: 'scan' }>) {
  if (clients.length === 0) throw new Error('Session is locked')
  touchSession()
  sources.clear()

  const maxIndex = normalizeScanMaxIndex(request.maxIndex)
  const tasks = clients.flatMap((client, phraseIndex) =>
    Array.from({ length: maxIndex + 1 }, (_, walletIndex) => ({
      client,
      phraseIndex,
      walletIndex,
    })),
  )
  const fees = await Promise.all(clients.map((client) => client.getFees()))
  const feeBases = fees.map(({ average }) => average.amount().toFixed(0))
  let completed = 0
  let unavailable = 0
  let cursor = 0

  const run = async () => {
    while (cursor < tasks.length) {
      const taskIndex = cursor
      cursor += 1
      const task = tasks[taskIndex]
      try {
        const address = task.client.getAddress(task.walletIndex)
        const balanceBase = cacaoBalanceBase(
          await task.client.getBalance(address, [AssetCacao]),
        )
        if (new BigNumber(balanceBase).isPositive()) {
          const feeBase = feeBases[task.phraseIndex]
          const recoverable = recoverableBase(balanceBase, feeBase)
          const id = `wallet-${task.phraseIndex}-${task.walletIndex}`
          sources.set(id, {
            id,
            address,
            balanceBase,
            balanceCacao: formatBaseCacao(balanceBase),
            derivationPath: formatDerivationPath(task.walletIndex),
            feeBase,
            feeCacao: formatBaseCacao(feeBase),
            recoverableBase: recoverable,
            recoverableCacao: formatBaseCacao(recoverable),
            walletIndex: task.walletIndex,
            phraseIndex: task.phraseIndex,
          })
        }
      } catch {
        unavailable += 1
      } finally {
        completed += 1
        post({
          id: request.id,
          type: 'scan-progress',
          data: { completed, total: tasks.length },
        })
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(SCAN_CONCURRENCY, tasks.length) }, () => run()),
  )

  post({
    id: request.id,
    type: 'scan-complete',
    data: {
      scanned: tasks.length,
      sources: [...sources.values()].map(({ phraseIndex: _, ...source }) => source),
      unavailable,
    },
  })
}

function validateDestination(
  request: Extract<WorkerRequest, { type: 'validate-destination' }>,
) {
  if (clients.length === 0) throw new Error('Session is locked')
  touchSession()
  const destination = request.destination.trim()
  const valid = clients[0].validateAddress(destination) && destination.startsWith('maya1')
  const isSource = [...sources.values()].some(({ address }) => address === destination)
  post({
    id: request.id,
    type: 'destination-result',
    data: { valid, isSource },
  })
}

async function recover(request: Extract<WorkerRequest, { type: 'recover' }>) {
  if (clients.length === 0) throw new Error('Session is locked')
  touchSession()
  const destination = request.destination.trim()
  const destinationValid =
    clients[0].validateAddress(destination) && destination.startsWith('maya1')
  const destinationIsSource = [...sources.values()].some(
    ({ address }) => address === destination,
  )

  if (!destinationValid || destinationIsSource) {
    throw new Error('Invalid destination')
  }

  const selected = request.sourceIds
    .map((sourceId) => sources.get(sourceId))
    .filter((source): source is InternalSource => Boolean(source))
  if (selected.length === 0) throw new Error('No sources selected')

  const results: TransferResult[] = []
  for (const source of selected) {
    const client = clients[source.phraseIndex]
    let result: TransferResult
    try {
      const latestBalanceBase = cacaoBalanceBase(
        await client.getBalance(source.address, [AssetCacao]),
      )
      const { average } = await client.getFees()
      const feeBase = average.amount().toFixed(0)
      const amountBase = recoverableBase(latestBalanceBase, feeBase)

      if (amountBase === '0') {
        result = {
          sourceId: source.id,
          address: source.address,
          amountCacao: '0',
          status: 'skipped',
          message: 'The current balance does not cover the network fee.',
        }
      } else {
        const txHash = await client.transfer({
          walletIndex: source.walletIndex,
          recipient: destination,
          asset: AssetCacao,
          amount: baseAmount(amountBase, 10),
        })
        result = {
          sourceId: source.id,
          address: source.address,
          amountCacao: formatBaseCacao(amountBase),
          status: 'success',
          txHash,
        }
      }
    } catch {
      result = {
        sourceId: source.id,
        address: source.address,
        amountCacao: source.recoverableCacao,
        status: 'failed',
        message: 'The transaction was not accepted. This address was not retried.',
      }
    }

    results.push(result)
    post({
      id: request.id,
      type: 'transfer-progress',
      data: { completed: results.length, total: selected.length, result },
    })
  }

  post({ id: request.id, type: 'recovery-complete', data: { results } })
  clearSensitiveState()
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  try {
    switch (request.type) {
      case 'unlock':
        await unlock(request)
        break
      case 'unlock-phrase':
        unlockPhrase(request)
        break
      case 'scan':
        await scan(request)
        break
      case 'validate-destination':
        validateDestination(request)
        break
      case 'recover':
        await recover(request)
        break
      case 'clear':
        clearSensitiveState()
        post({ id: request.id, type: 'cleared' })
        break
    }
  } catch (error) {
    const safe = safeError(error)
    post({ id: request.id, type: 'error', error: safe.message, code: safe.code })
  }
}
