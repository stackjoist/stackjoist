/**
 * The upstream generator this recipe overlays, pinned to one exact version.
 * `files` is the sha256 of every file create-vite writes for these arguments; the
 * recipe refuses to continue if the output differs. Regenerate with
 * `node scripts/upstream-manifest.mjs vite-react` after changing the version, then
 * re-check the overlay and run the full recipe verification.
 */
export const UPSTREAM = {
  package: 'create-vite',
  version: '9.4.0',
  /** Directory, relative to the staging root, that create-vite writes into. */
  dir: 'stackjoist-upstream',
  args: ['--no-interactive', '--no-immediate', '--template', 'react-ts'],
  files: {
    '.gitignore': 'fe718e7babb14f3cbad2d97f08889b9ce5215ed3fe0e43b2b8cfbfb3b9b844e8',
    '.oxlintrc.json': 'b4d344818a1e1bf43997e4744a9153c8eef770c98b58229cd86363dabb85ded4',
    'index.html': '911f8574f32b0a260d6c94661b3418d0a98ebd0165922c55a4ace64aaf8537ab',
    'package.json': 'fd260d7c2a98dbbbd12fa0ea38a61995b95c3a046d9e36edad8a7970ba812448',
    'public/favicon.svg': '61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66',
    'public/icons.svg': 'b45fa506195cfcdef406ba9f0c77b36ddc1a7c224040926ec70abc2fdea7b93a',
    'README.md': 'd1d4f9154171d92bcd53e85760f3453ad592e2625b2194e5f618c40630731e40',
    'src/App.css': '6e25a776d3e8102da5bacb3cb99f4a5fc662a2e01e6143140671a556d28c3d5c',
    'src/App.tsx': 'c7184fc9b1c36d7492093e1b5f5844c440bd3396deeace21b6699d3838f6ecb2',
    'src/assets/hero.png': '881ffbcaafc212e49addad08846a5b82761355fa20624253af3477ba33262c5c',
    'src/assets/react.svg': '35ef61ed53b323ae94a16a8ec659b3d0af3880698791133f23b084085ab1c2e5',
    'src/assets/vite.svg': '5be21acd42eb7b896e517f4e0f0f11eb5c5d9e54fbbcebe9453f033008fcca6f',
    'src/index.css': '535c25dd1f338486ab3678832fc698011c8b8d1fe4ffd3d0ef5e33181457cc9f',
    'src/main.tsx': '6e9e5807fcbd48b75a96db5cbef36c996262196be42e6d4760dc86babbe61ad2',
    'tsconfig.app.json': '8e5d12ba330e7d86409edec74b95451e0db22ee09b9426c94b5bf817571eddb0',
    'tsconfig.json': '770b4140bbb581e2dfd9ea9946ffc9c75a1d86ba7d2db5f77c83e37cbdf9d808',
    'tsconfig.node.json': 'd366cc0827139db39c61815f22491bbfda56c654354a42ad7795143d314e45e8',
    'vite.config.ts': 'e1eefd0ed1639c88d1213884ef760516884db9e168190e223fee6b063ad3e088',
  } as Readonly<Record<string, string>>,
} as const;
