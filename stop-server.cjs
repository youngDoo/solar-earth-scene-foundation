#!/usr/bin/env node
// Stop the dev server started by `npm run serve`.
// Strategy:
//   1. Read .dev-server.pid in the project root.
//   2. Try a graceful kill, then a forceful one if needed.
//   3. Fall back to scanning the configured port (PORT or 8765) on Windows.

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = process.cwd();
const pidFile = path.join(root, '.dev-server.pid');
const port = Number(process.env.PORT || 8765);
const isWindows = process.platform === 'win32';

function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM'; // exists but owned by someone else
  }
}

function killPid(pid) {
  if (isWindows) {
    try {
      execSync(`taskkill /F /PID ${pid} /T`, { stdio: 'pipe' });
      return true;
    } catch (err) {
      console.error(`taskkill failed for pid ${pid}: ${err.message.trim()}`);
      return false;
    }
  }
  try { process.kill(pid, 'SIGTERM'); } catch (_) {}
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    if (!processAlive(pid)) return true;
  }
  try { process.kill(pid, 'SIGKILL'); } catch (_) {}
  return !processAlive(pid);
}

function findPidByPort(port) {
  if (!isWindows) return null;
  try {
    const out = execSync(`netstat -ano -p tcp`, { encoding: 'utf8' });
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^\s*TCP\s+\S*:(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
      if (m && Number(m[1]) === port) return Number(m[2]);
    }
  } catch (_) { /* ignore */ }
  return null;
}

let pid = null;
if (fs.existsSync(pidFile)) {
  const raw = fs.readFileSync(pidFile, 'utf8').trim();
  if (/^\d+$/.test(raw)) pid = Number(raw);
}

if (!pid || !processAlive(pid)) {
  if (pid) {
    console.log(`pid ${pid} from ${path.basename(pidFile)} is not running; cleaning up.`);
    try { fs.unlinkSync(pidFile); } catch (_) {}
  }
  const portPid = findPidByPort(port);
  if (portPid) {
    console.log(`found process on port ${port}: pid ${portPid}`);
    pid = portPid;
  } else {
    console.log(`no dev server running (checked ${path.basename(pidFile)} and port ${port}).`);
    process.exit(0);
  }
}

console.log(`stopping dev server (pid ${pid})...`);
const ok = killPid(pid);
if (ok) {
  console.log('stopped.');
  try { if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile); } catch (_) {}
  process.exit(0);
} else {
  console.error('failed to stop the server. You may need to run as administrator.');
  process.exit(1);
}
