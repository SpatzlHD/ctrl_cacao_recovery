# Ctrl CACAO Recovery

A small, local-first web interface for recovering native CACAO held at legacy
Ctrl/XDEFI wallet derivation indexes. Users can unlock with a legacy backup,
a direct XChain keystore JSON file, or a BIP-39 recovery phrase.

The application is independent of the main CacaoTracker frontend and has no
backend, accounts, analytics, cookies, or browser storage. Keystore decryption
and transaction signing happen in a short-lived Web Worker. Only public MAYA
addresses and signed transactions are sent to configured MAYAChain RPC nodes.

## Supported scope

- XChain-compatible mnemonic keystores, either direct or nested in a legacy
  Ctrl/XDEFI JSON backup wrapper
- Direct 12, 15, 18, 21, or 24-word BIP-39 recovery phrases
- MAYAChain mainnet
- Native CACAO balances
- The XChainJS MAYA derivation family `m/44'/931'/0'/0/{index}`
- Direct native CACAO transfers to a user-provided `maya1...` address

The first public mainnet release must not happen until the parser and derived
addresses have been compared against a disposable legacy Ctrl backup or the
original Ctrl parser source. Never use a funded backup as a fixture.

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

Copy `.env.example` to `.env.local` for local configuration. Mainnet signing is
deliberately disabled by default. Set `VITE_ENABLE_MAINNET_RECOVERY=true` only
after completing the compatibility check described above; balance discovery is
available while the gate remains closed.

The project is a static Vite build. It can be deployed independently to Vercel
using the included `vercel.json`, which also supplies the production security
headers. Point `ctrl.cacaotracker.xyz` at that standalone deployment rather than
mounting it inside the CacaoTracker application.

### Dependency compatibility note

The `@scure/base` 2.0.0 override under `@cosmjs/encoding` is intentional.
CosmJS 0.37 passes `Infinity` as the Bech32 length limit, while newer
`@scure/base` releases reject that argument before validating the address. The
regression tests cover both a valid MAYAChain address and an invalid checksum;
do not remove the override without updating CosmJS and running those tests.

## Security model

- The JSON file is size-limited and structurally validated before decryption.
- Supported cipher and KDF parameters are allow-listed.
- Secrets are not persisted, logged, or sent over the network. A directly
  entered recovery phrase is removed from the form as soon as it is submitted
  to the worker.
- Recovery state expires after ten minutes and can be cleared immediately.
- Dependencies are version-pinned and production security headers are defined
  in `vercel.json`.

JavaScript runtimes cannot guarantee that immutable strings have been erased
from process memory. Users should close the recovery tab after completing or
abandoning a session.

Any wallet imported into this recovery utility must be treated as compromised
afterward. Users should move all remaining assets to a newly created wallet
with a different recovery phrase and permanently retire the imported wallet
and seed. The interface repeats this warning before recovery, requires an
explicit acknowledgement at confirmation, and shows it again on completion.

## License

MIT
