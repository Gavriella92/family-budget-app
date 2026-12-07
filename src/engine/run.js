// Run one login on the new engine, in an isolated child process (see worker.js).
import { fork } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(HERE, 'worker.js');
const APP = path.resolve(HERE, '..', '..');

/**
 * Node's permission model for the worker: it may READ only its own code and libraries.
 * No writing, no reading the app's data (keys, browser profiles) or /proc, no child processes,
 * no threads, no native add-ons. (Network isn't covered by it – worker.js guards that.)
 */
export function workerExecArgv(extraRead = []) {
  return [
    '--permission',
    `--allow-fs-read=${path.join(APP, 'src', 'engine')}`,
    `--allow-fs-read=${path.join(APP, 'vendor')}`,
    `--allow-fs-read=${path.join(APP, 'node_modules')}`,
    `--allow-fs-read=${path.join(APP, 'package.json')}`,
    ...extraRead.map((p) => `--allow-fs-read=${p}`),
    '--max-old-space-size=512',
  ];
}

/** Only the fields we expect, and sane sizes – the worker's reply is untrusted input. */
function sane(m) {
  if (!m || typeof m !== 'object') return { success: false, errorType: 'EXCEPTION', errorMessage: 'bad reply from the new engine', blocked: [] };
  const str = (v, n) => (v == null ? undefined : String(v).slice(0, n));
  const accounts = Array.isArray(m.accounts) ? m.accounts.slice(0, 50).map((a) => ({
    accountNumber: str(a?.accountNumber, 64) ?? '',
    balance: Number.isFinite(Number(a?.balance)) ? Number(a.balance) : undefined,
    txns: Array.isArray(a?.txns) ? a.txns.slice(0, 20000) : [],
  })) : [];
  return {
    success: m.success === true,
    errorType: str(m.errorType, 60),
    errorMessage: str(m.errorMessage, 500),
    accounts,
    blocked: Array.isArray(m.blocked) ? m.blocked.slice(0, 20).map((b) => str(b, 120)) : [],
  };
}

/** → { success, errorType?, errorMessage?, accounts?, blocked: [] } – never throws */
export function runNewEngine(cfg, startDate, { timeoutMs = 5 * 60 * 1000 } = {}) {
  return new Promise((resolve) => {
    let done = false;
    let stderr = '';
    const finish = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(r); } };
    const child = fork(WORKER, [], {
      // nothing of ours: no database address, no encryption key, no app settings
      env: { PATH: process.env.PATH || '', TZ: 'Asia/Jerusalem', NODE_ENV: 'production', LOG_LEVEL: 'silent', PRETTY_LOGS: 'false', FORENSIC_TRACE: 'false' },
      execArgv: workerExecArgv(),
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
      serialization: 'advanced',
    });
    child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-400); });
    const timer = setTimeout(() => { child.kill('SIGKILL'); finish({ success: false, errorType: 'TIMEOUT', errorMessage: 'new engine took too long', blocked: [] }); }, timeoutMs);
    // one reply, then it's done – it holds a password, it doesn't get to linger
    child.on('message', (m) => { finish(sane(m)); child.kill('SIGKILL'); });
    child.on('error', (e) => finish({ success: false, errorType: 'EXCEPTION', errorMessage: e.message, blocked: [] }));
    child.on('exit', (code) => finish({ success: false, errorType: 'EXCEPTION', errorMessage: `new engine exited (${code}) ${stderr.trim()}`.trim(), blocked: [] }));
    child.send({ company: cfg.company, credentials: cfg.credentials, startDate: startDate.toISOString() });
  });
}
