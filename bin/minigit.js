#!/usr/bin/env node
'use strict';

const {
  cmdInit,
  cmdHashObject,
  cmdCatFile,
  cmdAdd,
  cmdStatus,
  cmdCommit,
  cmdLog,
} = require('../src/commands');

const [, , command, ...args] = process.argv;

try {
  switch (command) {
    case 'init':
      cmdInit(args[0] === '-b' ? args[1] : 'main');
      break;
    case 'hash-object':
      cmdHashObject(args);
      break;
    case 'cat-file':
      cmdCatFile(args);
      break;
    case 'add':
      cmdAdd(args);
      break;
    case 'status':
      cmdStatus();
      break;
    case 'commit':
      cmdCommit(args);
      break;
    case 'log':
      cmdLog();
      break;
    default:
      console.log(`git-mini — A tiny Git built from scratch in Node.js (ialksng)

Usage:
  minigit init [-b <branch>]
  minigit hash-object [-w] <file>
  minigit cat-file (-p|-t|-s) <hash>
  minigit add <file|.>
  minigit status
  minigit commit -m "<message>"
  minigit log`);
  }
} catch (err) {
  console.error(`fatal: ${err.message}`);
  process.exit(1);
}
