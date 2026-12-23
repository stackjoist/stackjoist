// Prints the file manifest (path -> sha256) of a recipe's pinned upstream generator,
// for pasting into src/recipes/<id>/upstream.ts after a deliberate version change.
// Usage: pnpm build && node scripts/upstream-manifest.mjs vite-react [--version x.y.z]
//   [--pin <package>@x.y.z]  another version of a package in the recipe's `pinned.packages`
import { parseArgs } from 'node:util';
import { describeVersions, generateManifest, loadUpstream } from './lib/upstream.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { version: { type: 'string' }, pin: { type: 'string', multiple: true } },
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
const packages = { ...upstream.pinned?.packages };
for (const pin of values.pin ?? []) {
  const at = pin.lastIndexOf('@');
  const name = pin.slice(0, at);
  if (!(name in packages) || !/^\d+\.\d+\.\d+/.test(pin.slice(at + 1))) {
    console.error(`--pin needs <package>@x.y.z for a package pinned by "${id}", got "${pin}".`);
    process.exit(2);
  }
  packages[name] = pin.slice(at + 1);
}
const target = {
  ...upstream,
  version: values.version ?? upstream.version,
  ...(upstream.pinned ? { pinned: { ...upstream.pinned, packages } } : {}),
};
const manifest = await generateManifest(target);
console.log(`// ${upstream.package}@${describeVersions(target)}`);
console.log(JSON.stringify(manifest, null, 2));
