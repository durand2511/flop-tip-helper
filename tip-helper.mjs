// tip-helper — re-sign one of your miner's own stuck fee-0 calls with a tip.
//
// On a congested Substrate chain (mempool full), the miner worker submits its
// startup calls (calibration accept/renew, capacity, offers) with tip 0 and they
// never get included. This tool re-signs the SAME call from your miner key with a
// tip, an explicit nonce and a short mortal era, so a valid attempt either lands
// quickly or expires quickly instead of squatting your nonce.
//
// It signs locally with your own keystore. It sends nothing anywhere except the
// RPC endpoints you pass. Read the README before using it.
//
// Usage:
//   node tip-helper.mjs --call 0x<callhex> --tip <FLOP> --nonce <n> [--era <blocks>] [--rpc wss://...] [--keystore ./keystore.json] [--pass-file ./keystore.pass]
//
// All of --call, --tip and --nonce are required. Prefer passing them explicitly;
// relying on the node's reported nonce is unreliable while you have pending txs.

import { readFileSync } from "node:fs";
import { ApiPromise, WsProvider, Keyring } from "@polkadot/api";
import { cryptoWaitReady } from "@polkadot/util-crypto";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1 && i + 1 < process.argv.length) return process.argv[i + 1];
  return fallback;
}

const callHex = arg("call");
const tipFlop = arg("tip");
const nonceArg = arg("nonce");
const eraArg = arg("era", "64");                       // short era by default (see README, pitfall 3)
const rpcArg = arg("rpc", process.env.FLOP_RPC || "");  // comma-separated; override with your own node first
const keystorePath = arg("keystore", process.env.KEYSTORE || "./keystore.json");
const passFile = arg("pass-file", process.env.KEYSTORE_PASS_FILE || "./keystore.pass");

if (!callHex || tipFlop === undefined || nonceArg === undefined) {
  console.error("required: --call 0x<callhex> --tip <FLOP> --nonce <n>");
  console.error("see README.md");
  process.exit(2);
}
if (!rpcArg) {
  console.error("no RPC given: pass --rpc wss://... or set FLOP_RPC (comma-separated, your own node first)");
  process.exit(2);
}

await cryptoWaitReady();

// Keystore (polkadot-js JSON export) + its password. Both stay on your machine.
const keypair = new Keyring({ type: "sr25519" }).addFromJson(JSON.parse(readFileSync(keystorePath, "utf8")));
keypair.decodePkcs8(readFileSync(passFile, "utf8").trim());

const api = await ApiPromise.create({
  provider: new WsProvider(rpcArg.split(",").map((s) => s.trim()).filter(Boolean)),
  noInitWarn: true,
});

const call = api.createType("Call", callHex);
const tx = api.tx(call);
const nonce = Number(nonceArg);
const era = Number(eraArg);
// FLOP has 18 decimals; a tip of X FLOP = X * 1e6 microFLOP * 1e12.
const tip = BigInt(Math.round(Number(tipFlop) * 1e6)) * 10n ** 12n;

console.log(`signer ${keypair.address}`);
console.log(`call   ${call.section}.${call.method}`);
console.log(`nonce  ${nonce}  tip ${tipFlop} FLOP  era ${era}`);
if (/acceptGpuProbeCap|renewGpuProbeCap/i.test(`${call.section}.${call.method}`)) {
  console.warn("note: credential-bound calibration calls already get max priority; a tip will NOT raise it.");
  console.warn("      keep the era SHORT so a wrong/failed attempt expires fast and frees the nonce.");
}

const result = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve("TIMEOUT (still in pool or not propagated)"), 150000);
  tx.signAndSend(keypair, { nonce, tip, era }, ({ status, dispatchError, events }) => {
    if (status.isReady) console.log("READY in pool", tx.hash.toHex());
    if (status.isInBlock) {
      clearTimeout(timer);
      let err = "";
      if (dispatchError) {
        err = dispatchError.isModule
          ? JSON.stringify(api.registry.findMetaError(dispatchError.asModule).name)
          : dispatchError.toString();
      }
      const ev = events.map((e) => `${e.event.section}.${e.event.method}`).join(",");
      resolve(`inBlock ${status.asInBlock.toHex()}${err ? " ERROR " + err : " ok"} events ${ev}`);
    }
  }).catch((e) => {
    clearTimeout(timer);
    resolve("SUBMIT-ERROR " + String(e.message).slice(0, 200));
  });
});

console.log(result);
console.log("nonce after", (await api.query.system.account(keypair.address)).nonce.toString());
process.exit(0);
