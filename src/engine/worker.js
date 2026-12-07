// Runs ONE bank login with the vendored library, in its own process.
// Started by src/engine/run.js with no secrets in its environment (no database, no keys);
// the login arrives over IPC. Before the library is even loaded, everything that could reach
// the outside world is locked down to the bank's own servers:
//   - TCP/TLS connections (this also covers fetch/undici and https) → only the bank's domains
//   - DNS lookups → only the bank's domains
//   - UDP, child processes, worker threads, http2, raw bindings, loader hooks → refused
//   - and the only one allowed to talk to the parent is this file (the library can't forge a reply)
// On top of that, run.js starts this process under Node's permission model: it may only READ
// its own code and libraries – not the app's data, keys or other processes – and may not write
// files, start processes or threads, or load native add-ons.
import net from 'node:net';
import dns from 'node:dns';
import http2 from 'node:http2';
import dgram from 'node:dgram';
import childProcess from 'node:child_process';
import workerThreads from 'node:worker_threads';
import nodeModule, { syncBuiltinESMExports } from 'node:module';
import { hostAllowed } from './domains.js';
import { remapMax } from './maxMap.js';

const blocked = [];
let company = null;

function refuse(what) {
  blocked.push(what);
  return new Error(`blocked: ${what}`);
}

function lockDown() {
  const hostOf = (args) => {
    const a = args[0];
    if (Array.isArray(a)) return hostOf(a);
    if (a && typeof a === 'object') return a.path ? `unix:${a.path}` : (a.host || a.hostname || 'localhost');
    if (typeof args[1] === 'string') return args[1];
    return 'localhost';
  };
  const connect = net.Socket.prototype.connect;
  const ownLookup = (args) => {
    const a = Array.isArray(args[0]) ? args[0][0] : args[0];
    return Boolean(a && typeof a === 'object' && typeof a.lookup === 'function');
  };
  net.Socket.prototype.connect = function guardedConnect(...args) {
    const host = String(hostOf(args));
    // a custom `lookup` could point an allowed name at any address – the library never uses one
    if (ownLookup(args)) {
      const err = refuse(`connect ${host} (own lookup)`);
      process.nextTick(() => this.destroy(err));
      return this;
    }
    if (!company || !hostAllowed(company, host)) {
      const err = refuse(`connect ${host}`);
      process.nextTick(() => this.destroy(err));
      return this;
    }
    return connect.apply(this, args);
  };
  const guardDns = (obj, name) => {
    const orig = obj[name];
    if (typeof orig !== 'function') return;
    obj[name] = function guardedDns(host, ...rest) {
      if (!company || !hostAllowed(company, host)) {
        const err = refuse(`dns ${host}`);
        const cb = rest.find((x) => typeof x === 'function');
        if (cb) { process.nextTick(() => cb(err)); return undefined; }
        return Promise.reject(err);
      }
      return orig.call(this, host, ...rest);
    };
  };
  for (const n of ['lookup', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCname', 'resolveTxt', 'resolveMx', 'resolveNs', 'resolveSrv']) {
    guardDns(dns, n);
    guardDns(dns.promises, n);
  }
  // dns.Resolver objects talk to DNS servers directly (c-ares) – guard their methods too
  for (const R of [dns.Resolver, dns.promises.Resolver]) {
    for (const n of Object.getOwnPropertyNames(R.prototype)) {
      if (/^(resolve|reverse)/.test(n)) guardDns(R.prototype, n);
    }
  }
  // no choosing other DNS servers (that would let lookups of allowed names go anywhere)
  for (const o of [dns, dns.promises, dns.Resolver.prototype, dns.promises.Resolver.prototype]) {
    o.setServers = () => { throw refuse('dns.setServers'); };
    if ('setLocalAddress' in o) o.setLocalAddress = () => { throw refuse('dns.setLocalAddress'); };
  }
  dns.lookupService = () => { throw refuse('dns.lookupService'); };
  dns.reverse = () => { throw refuse('dns.reverse'); };
  for (const n of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']) {
    childProcess[n] = () => { throw refuse(`child_process.${n}`); };
  }
  childProcess.ChildProcess = class { constructor() { throw refuse('child_process.ChildProcess'); } };
  workerThreads.Worker = class { constructor() { throw refuse('worker_threads'); } };
  process.execve = () => { throw refuse('process.execve'); };
  process.dlopen = () => { throw refuse('process.dlopen'); };
  nodeModule.register = () => { throw refuse('module.register'); };
  http2.connect = () => { throw refuse('http2'); };
  dgram.createSocket = () => { throw refuse('udp'); };
  // the raw native modules under net/dns (tcp_wrap, cares_wrap…) – nothing legitimate needs them here
  process.binding = () => { throw refuse('process.binding'); };
  syncBuiltinESMExports(); // so `import { request } from 'https'`-style bindings see the guards too
}

const send = process.send.bind(process);
lockDown();
process.send = () => { throw refuse('ipc'); };

process.once('message', async (msg) => {
  company = msg.company;
  let result;
  try {
    // (ENGINE_TEST_LIB: tests only – run.js never passes it)
    const { createScraper } = await import(process.env.ENGINE_TEST_LIB || '../../vendor/bank-scrapers/index.mjs');
    const scraper = createScraper({ companyId: msg.company, startDate: new Date(msg.startDate) });
    result = await scraper.scrape(msg.credentials);
  } catch (e) {
    result = { success: false, errorType: 'EXCEPTION', errorMessage: String(e?.message || e).slice(0, 300) };
  }
  const out = {
    success: Boolean(result?.success),
    errorType: result?.errorType,
    errorMessage: result?.errorMessage ? String(result.errorMessage).slice(0, 500) : undefined,
    accounts: (result?.accounts || []).map((a) => ({
      accountNumber: a.accountNumber,
      balance: a.balance,
      // Max: read its own rows the old engine's way (charge date, installments); others: drop the raw rows
      txns: msg.company === 'max' ? remapMax(a.txns || [], msg.startDate) : (a.txns || []).map(({ rawTransaction, ...t }) => t),
    })),
    blocked: [...new Set(blocked)],
  };
  send(out, () => process.exit(0));
});
