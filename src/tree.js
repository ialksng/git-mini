'use strict';

const { hashObject } = require('./objects');

/**
 * Convert a flat index map ({ "dir/file.txt": sha1 }) into nested Git tree objects.
 * Returns the root tree SHA-1 hash.
 *
 * Each entry follows Git's binary tree format:
 *   "<mode> <name>\0<20-byte-raw-sha1>"
 */
function writeTreeFromIndex(indexEntries, repoRoot) {
  const root = {};

  for (const [relPath, hash] of Object.entries(indexEntries)) {
    const parts = relPath.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!node[parts[i]]) node[parts[i]] = {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = hash;
  }

  function buildTree(node) {
    const chunks = [];
    const names = Object.keys(node).sort();
    for (const name of names) {
      const value = node[name];
      if (typeof value === 'string') {
        // Regular file (blob)
        const modeAndName = Buffer.from(`100644 ${name}\0`, 'utf8');
        const rawHash = Buffer.from(value, 'hex');
        chunks.push(modeAndName, rawHash);
      } else {
        // Subdirectory (tree)
        const subTreeHash = buildTree(value);
        const modeAndName = Buffer.from(`40000 ${name}\0`, 'utf8');
        const rawHash = Buffer.from(subTreeHash, 'hex');
        chunks.push(modeAndName, rawHash);
      }
    }
    return hashObject('tree', Buffer.concat(chunks), true, repoRoot);
  }

  return buildTree(root);
}

/**
 * Parse a raw Git tree object buffer into [{ mode, type, hash, name }].
 */
function parseTree(buffer) {
  const entries = [];
  let offset = 0;
  while (offset < buffer.length) {
    const spaceIdx = buffer.indexOf(0x20, offset);
    const nullIdx = buffer.indexOf(0x00, spaceIdx);
    const mode = buffer.slice(offset, spaceIdx).toString('utf8');
    const name = buffer.slice(spaceIdx + 1, nullIdx).toString('utf8');
    const hash = buffer.slice(nullIdx + 1, nullIdx + 21).toString('hex');
    const type = mode === '40000' ? 'tree' : 'blob';
    entries.push({ mode: mode.padStart(6, '0'), type, hash, name });
    offset = nullIdx + 21;
  }
  return entries;
}

module.exports = {
  writeTreeFromIndex,
  parseTree,
};
