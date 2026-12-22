#!/usr/bin/env node
/** Stands in for a tunnel helper. Arguments: name, and "ok", "refused", "silent" or "drops". */
const [name, mode] = process.argv.slice(2);
const say = (line) => process.stderr.write(`2026-01-01T00:00:00Z ${line}\n`);

if (mode === 'refused') {
  say('ERR failed to request quick Tunnel: no such host');
  process.exit(1);
}
if (mode !== 'silent') say(`INF |  https://${name}-${process.pid}.example.test  |`);
if (mode === 'drops') setTimeout(() => say('ERR Unauthorized: Tunnel not found'), 300);
setInterval(() => {}, 1000);
