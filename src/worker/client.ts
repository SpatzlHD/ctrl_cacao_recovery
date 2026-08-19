import type { WorkerRequest, WorkerResponse } from './types'

type ProgressHandler = (message: WorkerResponse) => void
type WorkerCommand = WorkerRequest extends infer Request
  ? Request extends { id: string }
    ? Omit<Request, 'id'>
    : never
  : never

type PendingRequest = {
  resolve: (message: WorkerResponse) => void
  reject: (error: Error) => void
  onProgress?: ProgressHandler
}

export class RecoveryWorkerClient {
  private worker: Worker
  private pending = new Map<string, PendingRequest>()
  private expiryHandler?: () => void

  constructor() {
    this.worker = this.createWorker()
  }

  private createWorker() {
    const worker = new Worker(new URL('./recovery.worker.ts', import.meta.url), {
      type: 'module',
      name: 'ctrl-cacao-recovery',
    })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data
      if (message.type === 'expired') {
        this.expiryHandler?.()
        return
      }

      const pending = this.pending.get(message.id)
      if (!pending) return
      if (message.type === 'scan-progress' || message.type === 'transfer-progress') {
        pending.onProgress?.(message)
        return
      }
      this.pending.delete(message.id)
      if (message.type === 'error') {
        pending.reject(new Error(message.error))
      } else {
        pending.resolve(message)
      }
    }
    worker.onerror = () => {
      this.failPending('The secure recovery worker stopped unexpectedly.')
    }
    return worker
  }

  onExpired(handler: () => void) {
    this.expiryHandler = handler
  }

  request(
    request: WorkerCommand,
    onProgress?: ProgressHandler,
  ): Promise<WorkerResponse> {
    const id = crypto.randomUUID()
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress })
      this.worker.postMessage({ ...request, id } as WorkerRequest)
    })
  }

  async clear() {
    try {
      await this.request({ type: 'clear' })
    } finally {
      this.restart()
    }
  }

  terminate() {
    this.worker.terminate()
    this.failPending('The recovery session was cleared.')
  }

  private restart() {
    this.worker.terminate()
    this.failPending('The recovery session was cleared.')
    this.worker = this.createWorker()
  }

  private failPending(message: string) {
    for (const pending of this.pending.values()) pending.reject(new Error(message))
    this.pending.clear()
  }
}
