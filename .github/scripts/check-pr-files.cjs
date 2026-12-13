const { execFileSync } = require('node:child_process');
const { posix: path } = require('node:path');

const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 });
const base = process.env.PR_BASE;
const head = process.env.PR_HEAD;
if (![base, head].every((sha) => /^[a-f0-9]{40}$/.test(sha ?? ''))) {
  throw new Error('Expected the full pull request base and head commit IDs.');
}

const backupName = /(?:^|[._-])(?:dump|backup|snapshot)(?:[._-]|$)/i;
const archive = /\.(?:zip|tgz|tar(?:\.gz)?|7z|gz|xz|zst|bz2)$/i;
const binaryDatabase = /\.(?:dump|bak|sqlite3?|db|bson|rdb)(?:\.|$)|\.sql\.(?:gz|zip|xz|zst|bz2)$/i;
const dumpHeader = /^(?:--\s*(?:phpMyAdmin SQL Dump|(?:MySQL|MariaDB|PostgreSQL) database dump|Dumping data for table|COPY data for table)|PGDMP|SQLite format 3)/im;
const sensitiveRows = /\b(?:insert(?:\s+ignore)?\s+into|replace\s+into|copy)\s+(?:[\w"'\x60]+[.])?["'\x60]?(?:users?|reservations?|bookings?|sessions?|auth_sessions|password_reset_tokens|audit_logs|notifications)["'\x60]?(?=\s|\()/i;

function isUnsafe(file, contents) {
  const name = path.basename(file);
  if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example')) {
    return file !== 'client/.env.production' || !/^VITE_API_URL=\/api\s*$/.test(contents());
  }
  if (file.split('/').includes('.vercel')) return true;
  if (binaryDatabase.test(name) || /^reservation-\d+\.json\.gz$/i.test(name)) return true;
  if (backupName.test(name) && (archive.test(name) || /\.sql$/i.test(name))) return true;
  const data = contents();
  return dumpHeader.test(data) || (/\.sql$/i.test(name) && sensitiveRows.test(data));
}

const flagged = new Set();
const fileOptions = ['-z', '--name-only', '--no-renames', '--diff-filter=ACMRT'];

function inspectFiles(commit, files) {
  for (const file of files.split('\0').filter(Boolean)) {
    const object = commit + ':' + file;
    const contents = () => {
      const limit = 20 * 1024 * 1024;
      if (Number(git(['cat-file', '-s', object])) > limit) {
        if (/\.sql$/i.test(file)) throw new Error('SQL file exceeds the inspection limit: ' + JSON.stringify(file));
        return '';
      }
      return git(['cat-file', 'blob', object]);
    };
    if (isUnsafe(file, contents)) flagged.add(file);
  }
}

const changedFiles = git(['diff', ...fileOptions, base + '...' + head]);
inspectFiles(head, changedFiles);

const commits = git(['rev-list', '--no-merges', base + '..' + head]).trim().split(/\r?\n/).filter(Boolean);
for (const commit of commits) {
  const files = git(['diff-tree', '--root', '--no-commit-id', '-r', ...fileOptions, commit]);
  inspectFiles(commit, files);
}

if (flagged.size) {
  for (const file of flagged) console.error('Potential database export or local configuration: ' + JSON.stringify(file));
  process.exitCode = 1;
}
