import type { Upstream } from '../upstream.js';

/** The Nest CLI and the exact files it writes for these options (ADR-016). */
export const UPSTREAM: Upstream = {
  package: '@nestjs/cli',
  version: '12.0.15',
  // The CLI depends on ^12.0.13 of the schematics, which hold the template files.
  pinned: { bin: 'nest', packages: { '@nestjs/schematics': '12.0.17' } },
  command: ['new'],
  dir: 'stackjoist-upstream',
  // The Nest CLI writes CRLF on Windows and LF elsewhere.
  normalizeLineEndings: true,
  args: [
    '--skip-git',
    '--skip-install',
    '--package-manager',
    'npm',
    '--language',
    'TypeScript',
    '--strict',
    '--type',
    'esm',
    '--no-observe',
    '--no-interactive',
  ],
  files: {
    '.gitattributes': 'd60f352d0db1404c70afb4bb8b2ca3fd1c610572aa40720e8a0b7baa7885418c',
    '.oxlintrc.json': '92720f97aa024f019bc61058826ed5428c7d09dda98868d56487e873e3e8e21c',
    '.prettierrc': 'e51419e8206a0a5493e85ef1f4dea080982dc9187992bb253220a93d0784f6b2',
    'AGENTS.md': '62b22b45646c284b2d2f6f8adc2d924617e94d8ab39f023a772039c3cf248761',
    'CLAUDE.md': '336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49',
    'nest-cli.json': 'bcb15e3049ff5d131762d2bfe3a6f917c3c64c83ac772467a4073975cd423b5b',
    'package.json': '0b29b38f88d5a76c7be7093a543ebe0b3452ab79714fc724f8a6fdd6fb4d5ff7',
    'README.md': 'e7661defa3915c84dd8ba3483877ec3e5040b4746be1ebcaf819e5e01a6acfa7',
    'src/app.controller.spec.ts':
      '97c79df954aafe787ec44ed0da64f146a41affe994eb9a6c02b57eebfdb4477a',
    'src/app.controller.ts': '6f4dffdd41c8ebf932dd522d1cf14f252704e38767b93ef9b0ce84e165b69265',
    'src/app.module.ts': 'fe98c4cd2552342272494652287c02e4ef58db3072fcb18513ea831c60f85778',
    'src/app.service.ts': 'eaf8514ce110fa428a93a27408df4d06d133dbd9ed0a775c315ddfdd507853a9',
    'src/main.ts': 'd3b9a9b2ae0c11eb57d52723c14f3d2a503b041073603f809ca39ba732008da0',
    'test/app.e2e-spec.ts': '2ad3ddfdb4c558ad85a8816a7fe618138a9c05aa8743c6e7a83c277a83bab82f',
    'tsconfig.build.json': '4d3e73204cf9fbad4e5396f70aab7aa88cb1e93f0ab307123c3265b9c74e1504',
    'tsconfig.json': '0da72ce2fd7052be7a55096194a540d0f8fde486360712a8d07d7a042a6e8c7a',
    'vitest.config.e2e.ts': '311defdfebc7ce23e82d422d9bb68b42ec601142b0381fd2771150729bd9dee3',
    'vitest.config.ts': '8c7b966189f2222e98bf81bcba361c29afd4bd8eb0e96369bb14e64c2a7305c7',
  },
};
