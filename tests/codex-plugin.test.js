#!/usr/bin/env node
// The legacy Codex package copies the upstream skills: it names Honey's authors
// and release, and this repository as the place it is installed from. The fork
// has its own tested manifest and bundle.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { OUT } = require('../scripts/build-codex-plugin');

const ROOT = path.join(__dirname, '..');

test('legacy Codex package credits Honey and installs from this repository', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT, '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.equal(manifest.name, 'honey');
  assert.equal(manifest.author.name, 'Green-PT');
  assert.equal(manifest.repository, 'https://github.com/provascripts/tupelo-honey');
  assert.equal(manifest.homepage, manifest.repository);
  assert.equal(manifest.skills, './skills/');
  assert.equal(manifest.hooks, undefined);
});

test('every canonical skill is copied verbatim', () => {
  for (const name of fs.readdirSync(path.join(ROOT, 'skills'))) {
    const src = path.join(ROOT, 'skills', name, 'SKILL.md');
    if (!fs.existsSync(src)) continue;
    const copied = path.join(OUT, 'skills', name, 'SKILL.md');
    assert.ok(fs.existsSync(copied), `plugins/honey is missing ${name} — run the generator`);
    assert.equal(fs.readFileSync(copied, 'utf8'), fs.readFileSync(src, 'utf8'), `${name} drifted from skills/`);
  }
});

test('skills is a real directory, not a symlink', () => {
  // Codex copies the plugin into its cache and silently drops symlinks, which
  // installs a plugin with no skills at all and no error.
  assert.ok(!fs.lstatSync(path.join(OUT, 'skills')).isSymbolicLink(), 'plugins/honey/skills must be a real copy');
});

test('the marketplace points at the subdirectory, never the repo root', () => {
  // `path: "./"` is what made upstream's `codex plugin add honey@...` fail.
  const mkt = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents', 'plugins', 'marketplace.json'), 'utf8'));
  const honey = mkt.plugins.find((p) => p.name === 'honey');
  assert.equal(honey.source.path, './plugins/honey');
});

