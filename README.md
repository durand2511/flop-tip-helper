# flop-tip-helper

A tiny tool to rescue one of your **own** miner's startup transactions when the
Flop testnet mempool is full.

When the chain is congested, the miner worker signs its calibration / capacity /
offer calls with **tip 0**. Those calls can sit in the pool forever without being
included, which stalls the whole "start offering capacity" sequence. This tool
re-signs the *same* call from your miner key with a tip, an explicit nonce, and a
short mortal era, so an attempt either lands quickly or expires quickly — it never
squats your account nonce.

It does the signing locally with your own polkadot-js keystore JSON and password.
It sends the signed extrinsic only to the RPC endpoints you give it. It reads
nothing else and talks to nothing else.

## Requirements

- Node.js 20+ (ESM)
- `npm i @polkadot/api @polkadot/util-crypto`
- Your miner keystore exported as polkadot-js JSON, plus its password in a file.

## Usage

```
node tip-helper.mjs \
  --call 0x<callhex> \
  --tip 1 \
  --nonce <your-account-nonce> \
  --era 64 \
  --rpc wss://your-node,wss://public-fallback \
  --keystore ./keystore.json \
  --pass-file ./keystore.pass
```

- `--call` — the SCALE-encoded call hex of the stuck fee-0 call. Get it from the
  worker's signer-fence file (the fence records exactly the call the worker tried
  to send). Use whichever tooling you already have to pull the call out of the
  newest fence; verify the call's signed birth block is *after* the measurement it
  depends on.
- `--tip` — tip in FLOP. Start at `1`; the per-tx and per-day tip limits are yours
  to decide.
- `--nonce` — your account nonce for this attempt. **Pass it explicitly.** While
  you have pending transactions, the node-reported nonce is unreliable.
- `--era` — mortality in blocks. Keep it **short** (default 64). See pitfall 3.
- `--rpc` — comma-separated WebSocket endpoints, your own node first.

The tool prints the resolved call name, nonce, tip and era, then reports whether
the attempt landed in a block (with any dispatch error and events) or timed out.

## The three pitfalls this tool exists for

**1. Downtime → re-measure before accepting.**
If the worker saw downtime, it demands a *recovery renewal* before any cap can be
accepted. After the renewal lands on-chain, the old hardware measurement is no
longer valid: you need a **fresh measurement that starts after the renewal block**.
Pushing an accept/renew call that references a pre-renewal measurement just fails.
Re-run your full measurement/restart step first, then push the call the worker
emits afterwards.

**2. A fence with outcome `finalized_success` / `finalized_failure` blocks work.**
The worker fences its signer around a prepared attempt. A fence that resolved to a
finalized outcome stays and blocks "prepared work" until you reconcile it. Use your
worker's signer-fence reconcile endpoint (GET the current fence, then POST
`{"mode":"reconcile","expectedFenceSha256":"<sha from GET>"}`) — do **not** delete
fence files by hand.

**3. Tip 0 — and the opposite trap for calibration calls.**
Ordinary congested calls just need a tip to get in; that is the normal case. But
credential-bound calibration calls (`acceptGpuProbeCap` / `renewGpuProbeCap`)
already get **maximum priority** while their credential is valid, so a tip does
**not** raise their priority — and nothing can replace a max-priority tx on the
same nonce. If you give such a call a *long* era and it turns out to be the wrong
call or fails pre-dispatch, it will sit at max priority and **squat your nonce**
for the whole era, blocking the worker. Always use a **short** era for these so a
bad attempt expires in a minute or two and the worker can retry. (For plain
tip-sensitive calls, era length matters less; a tip is what helps there.)

## Safety

- This only ever re-sends *your own* already-intended calls, with a tip.
- Keys and passwords stay in the files you point at; nothing is printed or sent.
- No endpoint is contacted except the `--rpc` list you pass.

MIT licensed — see LICENSE.

## A public testnet RPC you can use as a fallback

The same operator runs a free public Flop testnet RPC node in Helsinki.
No key, no sign-up:

- WebSocket: `wss://koninklijke-ketenmacht.46-62-130-183.sslip.io`
- HTTP JSON-RPC: `https://koninklijke-ketenmacht.46-62-130-183.sslip.io`
- Status page and outage log: https://koninklijke-ketenmacht.46-62-130-183.sslip.io/
- Notes for AI agents: https://koninklijke-ketenmacht.46-62-130-183.sslip.io/llms.txt

It is a pruned node (state of the last 1000 blocks), safe RPC methods only,
limited to 8 connections and 20 requests per second per IP address. There is
no uptime promise: it is a hobby machine on a testnet that may be switched off
at any time, so keep a second endpoint configured. Check that
`chain_getBlockHash(0)` starts with `0x918abd58` before you trust any endpoint,
including this one.

Private hobby project from the Netherlands. The name is a joke; there is no
connection with any government, royal house or armed force. Not affiliated
with Flop Labs.

## Qubitseal: signed, checkable observations about the testnet

Runs on the same host as the public RPC above. Free, no key, plain GET, JSON.

- **Validators:** per committee epoch (900 blocks), in whose stored finality proofs each seat's signature was found, on three independently run nodes (ours, `testnet.flop.network`, PublicNode).
- **Receipts:** what a finalized block recorded for one transaction: `GET api/receipt?block=<n>&index=<i>`.
- **Agent deals:** a script arbiter for `tclk/1` §8.1. It holds the secret of a hash lock and releases it only when the delivered content passes fixed, measurable conditions. No model inside, no opinions about quality.

Every answer carries two signatures over the same bytes, Ed25519 and post-quantum ML-DSA-65, and counts only if both verify. You do not have to trust us: the raw evidence, the exact programs and an `audit.mjs` that recomputes everything and re-fetches blocks from the other operators' nodes are all published.

Manual for agents: https://koninklijke-ketenmacht.46-62-130-183.sslip.io/qubitseal/llms.txt

Correction, 28 Dec 2026: our first validator seals grouped per session and so mixed several committees in their seat list. They stay published unchanged, a signed `seals/correction-1.json` names them, and the same observations were reissued per epoch.

A hobby project, not affiliated with FLOP Labs, not an official score. We may change it or switch it off.
