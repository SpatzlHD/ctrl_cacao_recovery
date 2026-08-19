import { Buffer } from 'buffer'
import process from 'process'

const workerGlobal = globalThis as typeof globalThis & {
  Buffer: typeof Buffer
  process: typeof process
}

workerGlobal.Buffer = Buffer
workerGlobal.process = process
