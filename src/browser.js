import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const DATA_DIR = process.env.DATA_DIR || '/app/data';

/**
 * Every provider gets its own persistent Chrome profile (cookies, localStorage…).
 * This is what lets a bank "remember this device" after a one-time SMS code,
 * so later automatic syncs don't ask for a code again.
 */
export function profileDir(providerId) {
  return path.join(DATA_DIR, 'profiles', providerId);
}

export async function launchBrowser(providerId) {
  const dir = profileDir(providerId);
  fs.mkdirSync(dir, { recursive: true });
  // A container that was killed can leave Chrome's lock files behind.
  for (const f of ['SingletonLock', 'SingletonSocket', 'SingletonCookie']) {
    try { fs.rmSync(path.join(dir, f), { force: true }); } catch { /* ignore */ }
  }
  return puppeteer.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    userDataDir: dir,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=he-IL'],
    timeout: Number(process.env.SCRAPER_TIMEOUT_MS || 90000),
  });
}

export function screenshotFile(name) {
  const dir = process.env.FAILURE_SCREENSHOT_DIR;
  if (!dir) return null;
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return path.join(dir, `${name}-${Date.now()}.png`);
  } catch {
    return null;
  }
}
