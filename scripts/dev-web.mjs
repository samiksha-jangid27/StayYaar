import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../web/package.json', import.meta.url));
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', '--webpack'], {
  cwd: new URL('../web/', import.meta.url),
  env: { ...process.env, WATCHPACK_POLLING: '1000' },
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code || 0));
