// Compiles src/engine/net.wat into src/engine/net.wasm.ts (base64, so the worker, tests and native build need no loader).
// Usage: npx -p wabt@1.0.36 node scripts/build-net-wasm.mjs   (or with wabt on NODE_PATH)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const wabt = await createRequire(import.meta.url)(process.env.WABT ?? 'wabt')();
const mod = wabt.parseWat('net.wat', readFileSync(new URL('../src/engine/net.wat', import.meta.url), 'utf8'), { simd: true, bulk_memory: true });
const b64 = Buffer.from(mod.toBinary({}).buffer).toString('base64');
writeFileSync(
  new URL('../src/engine/net.wasm.ts', import.meta.url),
  `// Generated from net.wat by scripts/build-net-wasm.mjs. Do not edit.\nexport default '${b64}';\n`,
);
console.log('wrote src/engine/net.wasm.ts');
