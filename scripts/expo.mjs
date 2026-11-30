import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../mobile/package.json', import.meta.url));
const child = spawn(process.execPath, [require.resolve('expo/bin/cli'), ...process.argv.slice(2)], {
  cwd: new URL('../mobile/', import.meta.url),
  env: { ...process.env, EXPO_NO_TYPESCRIPT_SETUP: '1' },
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
