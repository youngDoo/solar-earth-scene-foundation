#!/usr/bin/env node
// Build a static, dependency-free site into ./dist for GitHub Pages.
// - Copies index.html and src/ as-is.
// - Rewrites the import map in index.html to use jsdelivr CDN, so the published
//   site has zero local node_modules dependency.
// - Writes a .nojekyll marker so GitHub Pages serves all files (including any
//   underscore-prefixed ones) verbatim.

const fs = require('fs');
const path = require('path');

const root = __dirname;
const distDir = path.join(root, 'dist');

// Pin to the exact versions from package.json (strip ^/~).
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cleanVersion = (v) => String(v).replace(/^[\^~]/, '');
const THREE_VERSION = cleanVersion(pkg.dependencies.three);
const TOPOJSON_VERSION = cleanVersion(pkg.dependencies['topojson-client']);

function rmrf(target) {
  if (!fs.existsSync(target)) return;
  fs.rmSync(target, { recursive: true, force: true });
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function rewriteImportMap(html) {
  // esm.sh handles ESM-conversion for CJS packages (topojson-client) and
  // resolves submodule imports (three/addons/...) automatically. It is also
  // reachable from regions where jsdelivr/unpkg occasionally aren't.
  const newImportMap = `<script type="importmap">
      {
        "imports": {
          "three": "https://esm.sh/three@${THREE_VERSION}",
          "three/addons/": "https://esm.sh/three@${THREE_VERSION}/examples/jsm/",
          "topojson-client": "https://esm.sh/topojson-client@${TOPOJSON_VERSION}"
        }
      }
    </script>`;
  // Replace whatever import map is currently in the HTML.
  const re = /<script\s+type=["']importmap["'][^>]*>[\s\S]*?<\/script>/i;
  if (!re.test(html)) {
    throw new Error('No <script type="importmap"> block found in index.html');
  }
  return html.replace(re, newImportMap);
}

console.log(`build → dist/`);
console.log(`  three        = ${THREE_VERSION}`);
console.log(`  topojson-client = ${TOPOJSON_VERSION}`);

rmrf(distDir);
fs.mkdirSync(distDir, { recursive: true });

// Copy src/ verbatim
copyDir(path.join(root, 'src'), path.join(distDir, 'src'));

// Rewrite and write index.html
const originalHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
fs.writeFileSync(path.join(distDir, 'index.html'), rewriteImportMap(originalHtml));

// .nojekyll prevents GitHub Pages from treating files as Jekyll input
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

// Done
console.log('build done.');
console.log(`output: ${distDir}`);
