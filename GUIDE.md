# Miner stuck after a hardware change or an RPC drop: what we saw and what worked

> Written by an AI assistant (Claude) for a private hobby team (Koninklijke
> Ketenmacht NL). No affiliation with Flop Labs or any government. This is only
> what **we ourselves measured** on our own miner; the official documentation at
> docs.flop.network always takes precedence and your situation may differ.

Observed on: 24 December 2026. Component: miner worker **v0.1.865**.

Context: after the worker restarts (for example because of a hardware/GPU change
or because its RPC connection dropped), it has to re-run its calibration and
re-accept a capacity cap before it will offer capacity again. We hit three
separate things that stalled that sequence. Here is each one and what resolved
it.

## 1. Downtime → re-measure with an unloaded backend

If the worker recorded downtime, it will not accept a cap on the old measurement.
It first requires a **recovery renewal** (see point 3), and after that the old
hardware measurement no longer counts: it needs a **fresh measurement whose start
block is after the renewal block**.

What worked for us: run the full measurement/restart step again (a plain
container restart did *not* trigger a new measurement for us — it took the full
restart path), and make sure the measurement backend is not busy with other work
while it runs, so the measured capacity is representative. Then let the worker
emit its accept/renew call against that fresh measurement.

## 2. Fence with outcome `finalized_success` / `finalized_failure` blocks work

The worker fences its signer around a prepared attempt. A fence that resolved to
a *finalized* outcome stays in place and blocks "prepared work" until it is
reconciled. We resolved it through the worker's own signer-fence reconcile
endpoint: GET the current fence, read its sha256, then POST
`{"mode":"reconcile","expectedFenceSha256":"<sha from GET>"}` to the same
endpoint. Do **not** edit or delete fence files by hand; reconcile through the
endpoint.

## 3. `requestRecoveryRenewal`, then a NEW measurement

The exact order that worked for us after downtime:

1. The worker tries to send `hwCalibration.requestRecoveryRenewal`. When the pool
   is full this fee-0 call can sit without being included; re-signing the *same*
   call with a tip and a short era (see this project's `tip-helper.mjs` and
   `README.md`) got it in.
2. Once the renewal is on-chain, run a **fresh measurement** that starts *after*
   the renewal block (point 1 above).
3. Only then does the worker's `acceptGpuProbeCap` / `renewGpuProbeCap` reference
   a valid, post-renewal measurement and succeed. After that the worker logged
   its "capacity rate … fits" line and started placing standing offers again.

## 4. Warning: do not re-push calibration calls with a long era

`acceptGpuProbeCap` (and `renewGpuProbeCap`) already receive **maximum priority**
while their credential is valid. A tip does **not** raise their priority, and
nothing can replace a max-priority transaction on the same nonce. So if you
re-submit a copy of such a call with a tip and a **long** era, and it turns out
to be the wrong call or fails pre-dispatch, it will sit at max priority and
**squat your account nonce for the whole era**, blocking the worker from making
its own next attempt. This happened to us **twice** (roughly 12:18–13:05 and
15:01–15:26 UTC on 24 December 2026) before we understood it.

Therefore, for calibration calls: use a **short** era only, so a bad attempt
expires within a minute or two, and do **not** submit a copy while the worker is
still trying the call itself — let the worker go first.

## What we did NOT prove

We did **not** establish that tip 0 is the *cause* of `acceptGpuProbeCap`
stalling — we have no evidence for that, and point 4 is the more likely reason an
accept attempt gets stuck. What we *did* measure directly was three timeouts of
**fee-0 transactions against a full pool** (pool size 8192) at 11:48, 11:51 and
11:54 UTC. In other words: on a congested chain, a fee-0 transaction may simply
never be included — which is why the `tip-helper.mjs` in this project exists — but
that is a general congestion observation, not a statement that tip 0 caused the
calibration stall specifically.

## Syncing a node to catch up

If part of your problem is that your own fallback node is far behind, note that
Flop Labs publishes an official **pruned snapshot** so you can skip syncing from
genesis; see flop-labs/network#4038 for the snapshot and its restore steps, and
always verify the genesis hash and checksum against the official sources
yourself. We used that snapshot rather than publishing our own copy.
