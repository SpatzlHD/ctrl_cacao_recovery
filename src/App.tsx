import BigNumber from 'bignumber.js'
import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  ArrowIcon,
  CheckIcon,
  ExternalIcon,
  FileIcon,
  LockIcon,
  SearchIcon,
  ShieldIcon,
  WarningIcon,
} from './components/Icons'
import { ProgressSteps } from './components/ProgressSteps'
import { formatBaseCacao } from './core/amount'
import { DEFAULT_SCAN_MAX_INDEX } from './core/derivation'
import { MAX_BACKUP_BYTES } from './core/keystore'
import { RecoveryWorkerClient } from './worker/client'
import type { RecoverySource, TransferResult, WorkerResponse } from './worker/types'

type Screen =
  | 'welcome'
  | 'backup'
  | 'ready'
  | 'scanning'
  | 'funds'
  | 'confirm'
  | 'recovering'
  | 'complete'

type InputMode = 'keystore' | 'phrase'

const MAINNET_RECOVERY_ENABLED =
  import.meta.env.VITE_ENABLE_MAINNET_RECOVERY === 'true'
const SOURCE_URL = 'https://github.com/SpatzlHD/ctrl_cacao_recovery'

const shortAddress = (address: string) =>
  `${address.slice(0, 12)}…${address.slice(-8)}`

function App() {
  const [worker] = useState(() => new RecoveryWorkerClient())
  const [screen, setScreen] = useState<Screen>('welcome')
  const [inputMode, setInputMode] = useState<InputMode>('keystore')
  const [fileName, setFileName] = useState('')
  const [rawBackup, setRawBackup] = useState('')
  const [password, setPassword] = useState('')
  const [recoveryPhrase, setRecoveryPhrase] = useState('')
  const [error, setError] = useState('')
  const [walletCount, setWalletCount] = useState(0)
  const [scanMaxIndex, setScanMaxIndex] = useState(DEFAULT_SCAN_MAX_INDEX)
  const [scanProgress, setScanProgress] = useState({ completed: 0, total: 1 })
  const [scannedCount, setScannedCount] = useState(0)
  const [unavailableCount, setUnavailableCount] = useState(0)
  const [sources, setSources] = useState<RecoverySource[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [destination, setDestination] = useState('')
  const [acceptedDestination, setAcceptedDestination] = useState(false)
  const [acceptedRetirement, setAcceptedRetirement] = useState(false)
  const [transferProgress, setTransferProgress] = useState({ completed: 0, total: 1 })
  const [results, setResults] = useState<TransferResult[]>([])

  useEffect(() => {
    worker.onExpired(() => {
      setError('The secure session expired after ten minutes. Start again to continue.')
      setScreen('backup')
      setFileName('')
      setRawBackup('')
      setPassword('')
      setRecoveryPhrase('')
      setSources([])
      setDestination('')
    })
    return () => worker.terminate()
  }, [worker])

  const selectedSources = useMemo(
    () => sources.filter(({ id }) => selectedIds.has(id)),
    [selectedIds, sources],
  )
  const recoverableSources = useMemo(
    () => sources.filter(({ recoverableBase }) => recoverableBase !== '0'),
    [sources],
  )
  const hasRecoverableCacao = recoverableSources.length > 0
  const totalRecoverableBase = useMemo(
    () =>
      selectedSources
        .reduce(
          (total, source) => total.plus(source.recoverableBase),
          new BigNumber(0),
        )
        .toFixed(0),
    [selectedSources],
  )

  const reset = async () => {
    await worker.clear()
    setScreen('backup')
    setInputMode('keystore')
    setFileName('')
    setRawBackup('')
    setPassword('')
    setRecoveryPhrase('')
    setError('')
    setWalletCount(0)
    setSources([])
    setSelectedIds(new Set())
    setDestination('')
    setAcceptedDestination(false)
    setAcceptedRetirement(false)
    setResults([])
  }

  const loadFile = async (file?: File) => {
    setError('')
    setRawBackup('')
    setFileName('')
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) {
      setError('The backup is larger than the 2 MB safety limit.')
      return
    }
    if (!file.name.toLowerCase().endsWith('.json')) {
      setError('Choose a Ctrl/XDEFI backup or XChain keystore with a .json extension.')
      return
    }
    try {
      const text = await file.text()
      setRawBackup(text)
      setFileName(file.name)
    } catch {
      setError('The browser could not read this file.')
    }
  }

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    void loadFile(event.target.files?.[0])
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    void loadFile(event.dataTransfer.files?.[0])
  }

  const changeInputMode = (mode: InputMode) => {
    setInputMode(mode)
    setFileName('')
    setRawBackup('')
    setPassword('')
    setRecoveryPhrase('')
    setError('')
  }

  const unlock = async (event: FormEvent) => {
    event.preventDefault()
    const isPhraseMode = inputMode === 'phrase'
    if (isPhraseMode ? !recoveryPhrase.trim() : !rawBackup || !password) return
    setError('')
    const unlockRequest = isPhraseMode
      ? worker.request({ type: 'unlock-phrase', phrase: recoveryPhrase })
      : worker.request({ type: 'unlock', rawBackup, password })
    setRawBackup('')
    setPassword('')
    setRecoveryPhrase('')
    try {
      const response = await unlockRequest
      if (response.type !== 'unlocked') throw new Error('Unexpected worker response')
      setWalletCount(response.data.walletCount)
      setScreen('ready')
    } catch (unlockError) {
      setError(
        unlockError instanceof Error
          ? unlockError.message
          : 'The backup could not be unlocked.',
      )
    }
  }

  const scan = async () => {
    setError('')
    setScreen('scanning')
    setScanProgress({ completed: 0, total: (scanMaxIndex + 1) * walletCount })
    try {
      const response = await worker.request(
        { type: 'scan', maxIndex: scanMaxIndex },
        (progress: WorkerResponse) => {
          if (progress.type === 'scan-progress') setScanProgress(progress.data)
        },
      )
      if (response.type !== 'scan-complete') throw new Error('Unexpected worker response')
      setSources(response.data.sources)
      setScannedCount(response.data.scanned)
      setUnavailableCount(response.data.unavailable)
      setSelectedIds(
        new Set(
          response.data.sources
            .filter(({ recoverableBase }) => recoverableBase !== '0')
            .map(({ id }) => id),
        ),
      )
      setScreen('funds')
    } catch (scanError) {
      setError(
        scanError instanceof Error
          ? scanError.message
          : 'MAYAChain could not be reached.',
      )
      setScreen('ready')
    }
  }

  const reviewDestination = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const response = await worker.request({
        type: 'validate-destination',
        destination: destination.trim(),
      })
      if (response.type !== 'destination-result') {
        throw new Error('Unexpected worker response')
      }
      if (!response.data.valid) {
        setError('Enter a valid MAYAChain mainnet address beginning with maya1.')
        return
      }
      if (response.data.isSource) {
        setError('The destination cannot be one of the legacy source addresses.')
        return
      }
      setAcceptedDestination(false)
      setAcceptedRetirement(false)
      setScreen('confirm')
    } catch (destinationError) {
      setError(
        destinationError instanceof Error
          ? destinationError.message
          : 'The destination could not be validated.',
      )
    }
  }

  const recover = async () => {
    if (!MAINNET_RECOVERY_ENABLED || !acceptedDestination || !acceptedRetirement) return
    setError('')
    setResults([])
    setTransferProgress({ completed: 0, total: selectedIds.size })
    setScreen('recovering')
    try {
      const response = await worker.request(
        {
          type: 'recover',
          destination: destination.trim(),
          sourceIds: [...selectedIds],
        },
        (progress: WorkerResponse) => {
          if (progress.type === 'transfer-progress') {
            setTransferProgress({
              completed: progress.data.completed,
              total: progress.data.total,
            })
            setResults((current) => [...current, progress.data.result])
          }
        },
      )
      if (response.type !== 'recovery-complete') {
        throw new Error('Unexpected worker response')
      }
      setResults(response.data.results)
      setScreen('complete')
    } catch (recoveryError) {
      setError(
        recoveryError instanceof Error
          ? recoveryError.message
          : 'Recovery stopped before all transfers completed.',
      )
      setScreen('complete')
    }
  }

  const toggleSource = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const activeStep =
    screen === 'backup' || screen === 'ready'
      ? 0
      : screen === 'scanning' || screen === 'funds'
        ? 1
        : 2

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="site-header">
        <button className="brand" type="button" onClick={() => void reset()}>
          <span className="brand-mark"><img src="/maya.svg" alt="" /></span>
          <span>
            <strong>CacaoTracker</strong>
            <small>CACAO RECOVERY</small>
          </span>
        </button>
        <a className="source-link" href={SOURCE_URL} target="_blank" rel="noreferrer">
          Open source <ExternalIcon width={15} height={15} />
        </a>
      </header>

      <section className="recovery-frame">
        {screen !== 'welcome' && <ProgressSteps active={activeStep} />}

        <div className="panel" aria-live="polite">
          {screen === 'welcome' && (
            <div className="welcome-screen">
              <div className="eyebrow"><ShieldIcon /> Local-first recovery</div>
              <h1>Bring your CACAO home.</h1>
              <p className="lede">
                Recover native CACAO from legacy Ctrl wallet addresses using an
                XChain keystore, Ctrl backup, or recovery phrase.
              </p>
              <div className="trust-grid">
                <div><LockIcon /><span><strong>Stays on this device</strong>Your keystore, password, and phrase never leave the browser.</span></div>
                <div><SearchIcon /><span><strong>Finds legacy addresses</strong>Scans the verified MAYA derivation index range.</span></div>
                <div><ArrowIcon /><span><strong>You choose the destination</strong>Review every amount and address before signing.</span></div>
              </div>
              <div className="notice neutral">
                <WarningIcon />
                <p><strong>Independent community tool.</strong> Not affiliated with Ctrl. Nobody from CacaoTracker will ever ask for your file, password, or recovery phrase.</p>
              </div>
              <div className="notice critical">
                <WarningIcon />
                <p><strong>Retire this wallet after recovery.</strong> Treat the imported wallet and its seed phrase as compromised after using this tool. Move any remaining assets to a newly created wallet, then never use the old wallet or seed phrase again.</p>
              </div>
              <div className="notice critical">
                <WarningIcon />
                <p><strong>Use at your own risk</strong> This tool was build as a small hobby project and we are not responsible for <strong>any loss of funds</strong></p>
              </div>
              <button className="button primary wide" type="button" onClick={() => setScreen('backup')}>
                Start recovery <ArrowIcon />
              </button>
              <p className="microcopy">MAYAChain mainnet · Native CACAO only</p>
            </div>
          )}

          {screen === 'backup' && (
            <form className="form-screen" onSubmit={unlock}>
              <div className="section-icon">{inputMode === 'keystore' ? <FileIcon /> : <LockIcon />}</div>
              <div className="section-copy">
                <span className="kicker">Step 1 of 3</span>
                <h1>Access your legacy wallet</h1>
                <p>Use an encrypted JSON file or enter its recovery phrase directly.</p>
              </div>

              <div className="input-modes" role="group" aria-label="Wallet access method">
                <button className={inputMode === 'keystore' ? 'active' : ''} type="button" aria-pressed={inputMode === 'keystore'} onClick={() => changeInputMode('keystore')}>JSON keystore</button>
                <button className={inputMode === 'phrase' ? 'active' : ''} type="button" aria-pressed={inputMode === 'phrase'} onClick={() => changeInputMode('phrase')}>Seed phrase</button>
              </div>

              {inputMode === 'keystore' ? (
                <>
                  <label
                    className={`drop-zone ${fileName ? 'has-file' : ''}`}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={handleDrop}
                  >
                    <input type="file" accept="application/json,.json" onChange={handleFileInput} />
                    {fileName ? <CheckIcon /> : <FileIcon />}
                    <span>
                      <strong>{fileName || 'Choose your JSON file'}</strong>
                      <small>{fileName ? 'Ready to unlock locally' : 'Ctrl/XDEFI backup or XChain keystore · max 2 MB'}</small>
                    </span>
                  </label>

                  <label className="field">
                    <span>Keystore password</span>
                    <div className="field-input"><LockIcon /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="Enter the password used to encrypt it" /></div>
                  </label>
                </>
              ) : (
                <>
                  <label className="field">
                    <span>BIP-39 recovery phrase</span>
                    <textarea className="phrase-input" aria-label="BIP-39 recovery phrase" value={recoveryPhrase} onChange={(event) => setRecoveryPhrase(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Enter the 12, 15, 18, 21, or 24 words in order" rows={4} />
                  </label>
                  <div className="notice warning"><WarningIcon /><p><strong>Your phrase controls your wallet.</strong> Only enter it on this recovery page. It is passed directly to the isolated worker and cleared from the form immediately. Retire this seed after recovery.</p></div>
                </>
              )}

              {error && <div className="notice error"><WarningIcon /><p>{error}</p></div>}

              <button className="button primary wide" type="submit" disabled={inputMode === 'keystore' ? !rawBackup || !password : !recoveryPhrase.trim()}>
                {inputMode === 'keystore' ? 'Unlock keystore locally' : 'Use recovery phrase'} <ArrowIcon />
              </button>
              <p className="privacy-line"><LockIcon /> Validation and signing run in an isolated browser worker. Nothing is uploaded.</p>
            </form>
          )}

          {screen === 'ready' && (
            <div className="form-screen centered">
              <div className="success-orb"><CheckIcon /></div>
              <div className="section-copy">
                <span className="kicker">Wallet unlocked</span>
                <h1>Ready to find your CACAO</h1>
                <p>{walletCount} unique recovery {walletCount === 1 ? 'phrase was' : 'phrases were'} found. No network request has been made yet.</p>
              </div>
              <label className="field compact-select">
                <span>Scan derivation indexes</span>
                <select value={scanMaxIndex} onChange={(event) => setScanMaxIndex(Number(event.target.value))}>
                  <option value={20}>0 through 20 — recommended</option>
                  <option value={50}>0 through 50</option>
                  <option value={100}>0 through 100</option>
                </select>
              </label>
              {error && <div className="notice error"><WarningIcon /><p>{error}</p></div>}
              <button className="button primary wide" type="button" onClick={() => void scan()}>
                Find CACAO <SearchIcon />
              </button>
              <button className="button text" type="button" onClick={() => void reset()}>Forget this wallet</button>
            </div>
          )}

          {screen === 'scanning' && (
            <div className="form-screen centered scan-screen">
              <div className="scan-orb"><SearchIcon /></div>
              <div className="section-copy">
                <span className="kicker">Scanning MAYAChain</span>
                <h1>Looking through legacy addresses</h1>
                <p>Only public addresses are being sent to the configured MAYAChain RPC nodes.</p>
              </div>
              <div className="progress-block">
                <div className="progress-label"><span>Addresses checked</span><strong>{scanProgress.completed} / {scanProgress.total}</strong></div>
                <div className="progress-track"><span style={{ width: `${Math.round((scanProgress.completed / scanProgress.total) * 100)}%` }} /></div>
              </div>
            </div>
          )}

          {screen === 'funds' && (
            <form className="funds-screen" onSubmit={reviewDestination}>
              <div className="section-copy">
                <span className="kicker">Step 2 of 3</span>
                <h1>{hasRecoverableCacao ? 'CACAO found' : 'No recoverable CACAO found'}</h1>
                <p>{scannedCount} addresses checked across {walletCount} {walletCount === 1 ? 'wallet' : 'wallets'}.</p>
              </div>

              {hasRecoverableCacao ? (
                <div className="source-list">
                  {recoverableSources.map((source) => (
                    <label className={`source-card ${selectedIds.has(source.id) ? 'selected' : ''}`} key={source.id}>
                      <input type="checkbox" checked={selectedIds.has(source.id)} onChange={() => toggleSource(source.id)} />
                      <span className="custom-check"><CheckIcon /></span>
                      <span className="source-details"><strong>{source.balanceCacao} CACAO</strong><small title={source.address}>{shortAddress(source.address)}</small><code>{source.derivationPath}</code></span>
                      <span className="source-recoverable"><small>After fee</small><strong>{source.recoverableCacao}</strong></span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="empty-state"><SearchIcon /><p>{sources.length > 0 ? `${sources.length} tiny native CACAO ${sources.length === 1 ? 'balance was' : 'balances were'} found, but none currently cover the network fee.` : `No native CACAO balance appeared in indexes 0–${scanMaxIndex}.`}</p></div>
              )}

              {unavailableCount > 0 && <div className="notice warning"><WarningIcon /><p>{unavailableCount} balance {unavailableCount === 1 ? 'request was' : 'requests were'} unavailable. Scan again before recovering.</p></div>}

              {hasRecoverableCacao && (
                <>
                  <label className="field">
                    <span>New, uncompromised MAYAChain destination</span>
                    <div className="field-input address-input"><ArrowIcon /><input value={destination} onChange={(event) => { setDestination(event.target.value.trim()); setError('') }} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="maya1…" /></div>
                  </label>
                  <div className="total-row"><span>Total selected after fees</span><strong>{formatBaseCacao(totalRecoverableBase)} <small>CACAO</small></strong></div>
                </>
              )}
              {error && <div className="notice error"><WarningIcon /><p>{error}</p></div>}
              {hasRecoverableCacao ? (
                <button className="button primary wide" type="submit" disabled={!destination || selectedIds.size === 0 || unavailableCount > 0}>Review recovery <ArrowIcon /></button>
              ) : (
                <div className="button-row"><button className="button secondary" type="button" onClick={() => { setScanMaxIndex(scanMaxIndex === 20 ? 50 : 100); setScreen('ready') }}>Scan a wider range</button><button className="button text" type="button" onClick={() => void reset()}>Use another wallet</button></div>
              )}
            </form>
          )}

          {screen === 'confirm' && (
            <div className="confirm-screen">
              <div className="section-copy">
                <span className="kicker">Final review</span>
                <h1>Confirm the destination</h1>
                <p>Transfers cannot be reversed. Compare the complete address with your receiving wallet.</p>
              </div>
              <div className="review-amount"><small>You will recover approximately</small><strong>{formatBaseCacao(totalRecoverableBase)} <span>CACAO</span></strong><p>from {selectedSources.length} legacy {selectedSources.length === 1 ? 'address' : 'addresses'}</p></div>
              <div className="destination-card"><small>Destination</small><code>{destination}</code></div>
              <label className="confirmation-check"><input type="checkbox" checked={acceptedDestination} onChange={(event) => setAcceptedDestination(event.target.checked)} /><span className="custom-check"><CheckIcon /></span><span>I have checked the full address and I control this destination.</span></label>
              <label className="confirmation-check"><input type="checkbox" checked={acceptedRetirement} onChange={(event) => setAcceptedRetirement(event.target.checked)} /><span className="custom-check"><CheckIcon /></span><span>I understand that I must treat the imported wallet as compromised, move any other assets, and never use its seed phrase again.</span></label>
              <div className="notice critical"><WarningIcon /><p><strong>Do not recover into another address from the imported seed.</strong> The destination should belong to a newly created wallet with a different recovery phrase.</p></div>
              {!MAINNET_RECOVERY_ENABLED && <div className="notice warning"><WarningIcon /><p><strong>Compatibility gate active.</strong> Mainnet broadcasting remains locked until a disposable legacy Ctrl backup reproduces known wallet addresses.</p></div>}
              {error && <div className="notice error"><WarningIcon /><p>{error}</p></div>}
              <button className="button danger wide" type="button" disabled={!acceptedDestination || !acceptedRetirement || !MAINNET_RECOVERY_ENABLED} onClick={() => void recover()}>Sign and recover CACAO <ArrowIcon /></button>
              <button className="button text" type="button" onClick={() => setScreen('funds')}>Back and edit</button>
            </div>
          )}

          {screen === 'recovering' && (
            <div className="form-screen centered scan-screen">
              <div className="scan-orb transfer"><ArrowIcon /></div>
              <div className="section-copy"><span className="kicker">Signing locally</span><h1>Recovering your CACAO</h1><p>Keep this tab open. Each source address is submitted separately.</p></div>
              <div className="progress-block"><div className="progress-label"><span>Transactions submitted</span><strong>{transferProgress.completed} / {transferProgress.total}</strong></div><div className="progress-track"><span style={{ width: `${Math.round((transferProgress.completed / transferProgress.total) * 100)}%` }} /></div></div>
            </div>
          )}

          {screen === 'complete' && (
            <div className="complete-screen">
              <div className="success-orb"><CheckIcon /></div>
              <div className="section-copy centered-copy"><span className="kicker">Session cleared</span><h1>Recovery finished</h1><p>The encrypted backup and signing keys have been removed from the recovery worker.</p></div>
              <div className="notice critical"><WarningIcon /><p><strong>Retire the imported wallet now.</strong> Move any remaining assets to a newly created wallet, remove the old wallet from your apps and devices, and never use its seed phrase again.</p></div>
              <div className="result-list">
                {results.map((result) => (
                  <div className={`result-row ${result.status}`} key={result.sourceId}><span className="result-status">{result.status === 'success' ? <CheckIcon /> : <WarningIcon />}</span><span><strong>{result.amountCacao} CACAO</strong><small>{shortAddress(result.address)}</small></span>{result.txHash ? <a href={`https://www.explorer.mayachain.info/tx/${result.txHash}`} target="_blank" rel="noreferrer">View transaction <ExternalIcon /></a> : <small>{result.message}</small>}</div>
                ))}
              </div>
              {error && <div className="notice error"><WarningIcon /><p>{error}</p></div>}
              <button className="button secondary wide" type="button" onClick={() => void reset()}>Start another recovery</button>
              <p className="privacy-line"><LockIcon /> Close this tab when you are finished.</p>
            </div>
          )}
        </div>
      </section>

      <footer className="site-footer">
        <span>Independent recovery utility</span>
        <span className="footer-dot" />
        <span>No tracking · No storage · Build {__BUILD_COMMIT__}</span>
      </footer>
    </main>
  )
}

export default App
