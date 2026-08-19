# Security

Never include a keystore, backup file, password, recovery phrase, seed, or
private key in an issue, pull request, screenshot, email, or support message.

This project has no legitimate support flow that requires wallet secrets.
Anyone asking for them is attempting to steal funds.

Report vulnerabilities privately to the security contact published on
https://cacaotracker.xyz. Include reproduction steps that use synthetic,
fundless test wallets only.

The hosted application is designed so that wallet secrets remain inside a
short-lived browser worker. Public addresses are sent to configured MAYAChain
RPC nodes to query balances, and signed transactions are sent to those nodes
when the user explicitly confirms recovery.

When using direct phrase entry, verify the complete `ctrl.cacaotracker.xyz`
hostname before typing. The phrase briefly exists in the page input, is moved
to the recovery worker on submission, and is immediately cleared from the
form. Clipboard contents remain under the browser and operating system's
control, so typing is preferable on an untrusted device.

After using this tool, consider the imported wallet and recovery phrase
compromised. Move every remaining asset to a newly generated wallet whose seed
has never been entered here, remove the old wallet from applications and
devices, and never use the old seed phrase again.
