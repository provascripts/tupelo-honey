#!/usr/bin/env node
// Refresh the legacy upstream skills in plugins/honey/. The fork's root
// manifest cannot be the source: it installs Tupelo and has an independent version.
//
// Codex requires a real subdirectory in the marketplace, then copies that
// directory to its cache. A root source or a symlink does not install skills.
//
// Run: node scripts/build-codex-plugin.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'plugins', 'honey');

function build() {
  const skills = path.join(OUT, 'skills');
  fs.rmSync(skills, { recursive: true, force: true });
  // Skip dotfiles such as .DS_Store that are not part of the shipped skills.
  fs.cpSync(path.join(ROOT, 'skills'), skills, {
    recursive: true,
    filter: (src) => !path.basename(src).startsWith('.'),
  });
}

if (require.main === module) {
  build();
  console.log('built plugins/honey/ (manifest + ' + fs.readdirSync(path.join(OUT, 'skills')).length + ' skills)');
}

module.exports = { OUT, build };
