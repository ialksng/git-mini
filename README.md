# git-mini

A **zero-dependency** mini implementation of Git built from scratch in Node.js — created by **Alok Singh (`@ialksng`)**.

## Folder Structure

```text
git-mini/
├── package.json
├── bin/
│   └── minigit.js       # CLI entry point & command router
└── src/
    ├── objects.js       # SHA-1 hashing, zlib compress/decompress, object I/O
    ├── index.js         # Staging area (.minigit/index) parser & writer
    ├── tree.js          # Recursive tree builder & binary parser
    ├── commit.js        # Commit creation, parent DAG linking, HEAD & refs
    └── commands.js      # init, hash-object, cat-file, add, status, commit, log
```

## Supported Commands

```bash
node bin/minigit.js init
node bin/minigit.js hash-object -w hello.txt
node bin/minigit.js cat-file -p <hash>
node bin/minigit.js add .
node bin/minigit.js status
node bin/minigit.js commit -m "Initial commit"
node bin/minigit.js log
```
