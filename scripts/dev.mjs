import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '3001' },
});

const vite = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vite', '--host'],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env },
  }
);

function shutdown() {
  if (!server.killed) server.kill();
  if (!vite.killed) vite.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('exit', (code) => {
  if (code && code !== 0) process.exit(code);
});
vite.on('exit', (code) => {
  if (code && code !== 0) process.exit(code);
});
