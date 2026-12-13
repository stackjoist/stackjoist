// Prints the file manifest (path -> sha256) of a recipe's pinned upstream generator,
// for pasting into src/recipes/<id>/upstream.ts after a deliberate version change.
// Usage: pnpm build && node scripts/upstream-manifest.mjs vite-react [--version x.y.z]
import { parseArgs } from 'node:util';
import { generateManifest, loadUpstream } from './lib/upstream.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { version: { type: 'string' } },
});
const id = positionals[0];
if (!id) {
  console.error('Usage: node scripts/upstream-manifest.mjs <recipe-id> [--version x.y.z]');
  process.exit(2);
}
const upstream = await loadUpstream(id);
if (!upstream) {
  console.error(`Recipe "${id}" has no upstream generator.`);
  process.exit(2);
}
const version = values.version ?? upstream.version;
const manifest = await generateManifest(upstream, version);
console.log(`// ${upstream.package}@${version}`);
console.log(JSON.stringify(manifest, null, 2));
