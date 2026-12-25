'use strict';

const fs = require('fs');
const path = require('path');
const { GIT_DIR, OBJECTS_DIR, findRepoRoot, hashObject, readObject } = require('./objects');
const { readIndex, writeIndex, toPosix } = require('./index');
const { writeTreeFromIndex, parseTree } = require('./tree');
const { readHead, getHeadCommit, updateHeadCommit, createCommit, getCommit } = require('./commit');

function walkFiles(dir, rootDir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === GIT_DIR || entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, rootDir, out);
    else if (entry.isFile()) out.push(toPosix(path.relative(rootDir, full)));
  }
  return out;
}

function cmdInit(branch = 'main') {
  const root = process.cwd();
  const gitPath = path.join(root, GIT_DIR);
  if (fs.existsSync(gitPath)) {
    console.log(`Reinitialized existing git-mini repository in ${gitPath}/`);
    return;
  }
  fs.mkdirSync(path.join(root, OBJECTS_DIR), { recursive: true });
  fs.mkdirSync(path.join(root, GIT_DIR, 'refs', 'heads'), { recursive: true });
  fs.mkdirSync(path.join(root, GIT_DIR, 'refs', 'tags'), { recursive: true });
  fs.writeFileSync(path.join(root, GIT_DIR, 'HEAD'), `ref: refs/heads/${branch}\n`, 'utf8');
  console.log(`Initialized empty git-mini repository in ${gitPath}/ (branch: ${branch})`);
}

function cmdHashObject(args) {
  const write = args.includes('-w');
  const file = args.find((a) => !a.startsWith('-'));
  if (!file) throw new Error('Usage: minigit hash-object [-w] <file>');
  const content = fs.readFileSync(file);
  const root = write ? findRepoRoot() : process.cwd();
  const hash = hashObject('blob', content, write, root);
  console.log(hash);
}

function cmdCatFile(args) {
  const flag = args[0];
  const hash = args[1];
  if (!flag || !hash) throw new Error('Usage: minigit cat-file (-p|-t|-s) <hash>');
  const obj = readObject(hash);
  if (flag === '-t') console.log(obj.type);
  else if (flag === '-s') console.log(obj.size);
  else if (flag === '-p') {
    if (obj.type === 'tree') {
      for (const e of parseTree(obj.content)) {
        console.log(`${e.mode} ${e.type} ${e.hash}\t${e.name}`);
      }
    } else {
      process.stdout.write(obj.content.toString('utf8'));
    }
  } else {
    throw new Error(`Unknown flag: ${flag}`);
  }
}

function cmdAdd(args) {
  if (!args.length) throw new Error('Usage: minigit add <file|.>');
  const root = findRepoRoot();
  const index = readIndex(root);
  const targets = args[0] === '.' ? walkFiles(root, root) : args;

  for (const t of targets) {
    const abs = path.resolve(root, t);
    if (!fs.existsSync(abs)) {
      throw new Error(`pathspec '${t}' did not match any files`);
    }
    const rel = toPosix(path.relative(root, abs));
    const content = fs.readFileSync(abs);
    const hash = hashObject('blob', content, true, root);
    index[rel] = hash;
  }
  writeIndex(index, root);
  console.log(`Staged ${targets.length} file(s).`);
}

function cmdStatus() {
  const root = findRepoRoot();
  const head = readHead(root);
  const branchName = head.type === 'ref' ? head.ref.replace('refs/heads/', '') : `(detached HEAD at ${head.hash.slice(0, 7)})`;
  console.log(`On branch ${branchName}`);

  const index = readIndex(root);
  const workingFiles = walkFiles(root, root);
  const untracked = [];
  const modified = [];

  for (const file of workingFiles) {
    const hash = hashObject('blob', fs.readFileSync(path.join(root, file)), false, root);
    if (!index[file]) untracked.push(file);
    else if (index[file] !== hash) modified.push(file);
  }

  console.log('\nStaged files:');
  const staged = Object.keys(index).sort();
  if (!staged.length) console.log('  (none)');
  else staged.forEach((f) => console.log(`  ${index[f].slice(0, 7)}  ${f}`));

  if (modified.length) {
    console.log('\nModified (not staged):');
    modified.forEach((f) => console.log(`  modified: ${f}`));
  }
  if (untracked.length) {
    console.log('\nUntracked files:');
    untracked.forEach((f) => console.log(`  ${f}`));
  }
}

function cmdCommit(args) {
  const mIdx = args.indexOf('-m');
  if (mIdx === -1 || !args[mIdx + 1]) {
    throw new Error('Usage: minigit commit -m "<message>"');
  }
  const message = args[mIdx + 1];
  const root = findRepoRoot();
  const index = readIndex(root);
  if (!Object.keys(index).length) {
    throw new Error('Nothing staged to commit. Run "minigit add <file>" first.');
  }
  const treeHash = writeTreeFromIndex(index, root);
  const parentHash = getHeadCommit(root);
  const commitHash = createCommit({ treeHash, parentHash, message }, root);
  updateHeadCommit(commitHash, root);
  console.log(`[${commitHash.slice(0, 7)}] ${message}`);
}

function cmdLog() {
  const root = findRepoRoot();
  let current = getHeadCommit(root);
  if (!current) {
    console.log('No commits yet.');
    return;
  }
  while (current) {
    const commit = getCommit(current, root);
    console.log(`commit ${commit.hash}`);
    console.log(`Author: ${commit.author}`);
    console.log(`\n    ${commit.message}\n`);
    current = commit.parents[0] || null;
  }
}

module.exports = {
  cmdInit,
  cmdHashObject,
  cmdCatFile,
  cmdAdd,
  cmdStatus,
  cmdCommit,
  cmdLog,
};
