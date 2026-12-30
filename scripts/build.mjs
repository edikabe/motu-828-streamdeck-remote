import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { profile } from './profile.mjs';

const dir = 'net.edikabe.motu828.sdPlugin';
const manifest = JSON.parse(await readFile(`${dir}/manifest.json`, 'utf8'));
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
if (manifest.UUID !== pkg.name || dir !== `${manifest.UUID}.sdPlugin` || manifest.Actions[0].UUID !== `${manifest.UUID}.tile`) throw new Error('Désaccord des identifiants du plugin');
// Stream Deck needs a distinct fourth component to install another local build.
if (!Number.isSafeInteger(pkg.streamDeckBuild) || pkg.streamDeckBuild < 0 ||
    manifest.Version !== `${pkg.version}.${pkg.streamDeckBuild}`) {
  throw new Error('Désaccord de versions du manifeste et de package.json');
}
for (const path of ['dist', `${dir}/ui`, `${dir}/profiles`]) await mkdir(path, { recursive: true });
await build({
  entryPoints: ['src/main.ts'], bundle: true, platform: 'node', target: 'node24', format: 'esm',
  banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);` },
  outfile: `${dir}/${manifest.CodePath}`,
});
await build({ entryPoints: ['ui/inspector.ts'], bundle: true, platform: 'browser', target: 'chrome110',
  outfile: `${dir}/ui/inspector.js` });
for (const file of ['index.html', 'style.css']) await copyFile(`ui/${file}`, `${dir}/ui/${file}`);
const filename = `${dir}/${manifest.Profiles[0].Name}.streamDeckProfile`;
await writeFile(filename, profile(manifest));
await copyFile(filename, 'dist/MOTU 828 Studio.streamDeckProfile');
