# Firebase Backup & Restore Toolkit

A TypeScript library for bounded, encrypted Firestore collection backups. Extracted conceptually from an application backup module; no application runtime dependency. Experimental: build, lint, typecheck, seven unit tests and an emulator integration test pass locally. Distribution still requires provenance clearance.

## Installation
Node.js 22 or newer. From this directory run `npm ci && npm run build`. This package has not been published to npm.

## Quick Start
```ts
import { Firestore } from 'firebase-admin/firestore';
import { randomBytes } from 'node:crypto';
import { backup, restore } from './dist/index.js';
const db = new Firestore(); // Application Default Credentials
const key = randomBytes(32); // Persist securely before creating a backup!
const archive = await backup(db, ['products'], key);
// Persist archive to your chosen private storage.
// Restore into an empty collection in a configured target database:
await restore(db, archive, key, ['products']);
```
Existing documents cause the entire restore batch to fail. The example restore therefore requires removing/moving source data or selecting an empty target database yourself.

## API Reference
- `backup(db, collections, key): Promise<Buffer>`: explicit collection paths, read-only transaction, at most 10,000 documents.
- `restore(db, archive, key, allowedCollections): Promise<number>`: validates before commit; create-only, atomic batch, at most 400 documents.
- `seal(snapshot, key): Buffer`: validates and compresses a version-1 snapshot, then encrypts.
- `open(archive, key): Snapshot`: authenticates, decompresses with a 16 MiB output bound, validates paths, duplicates, count and checksum.
- `Snapshot`, `RecordEntry`: exported TypeScript archive contracts.

## Architecture
Firestore adapter → tagged value codec → JSON checksum → gzip → AES-256-GCM.
The format uses an authenticated magic header, random 12-byte nonce and 16-byte authentication tag. Archives and uncompressed payloads are capped at 16 MiB. Encryption keys are caller-supplied 32-byte buffers.
Collection discovery is deliberately explicit. Subcollections under missing documents must also be listed explicitly. Reads use a read-only transaction; query size, transaction deadlines and memory still constrain operation.
Supports finite numbers, strings, booleans, null, maps, arrays, timestamps, geopoints, bytes and document references. Unsupported values fail rather than silently losing data. This is not a streaming exporter or a managed Firestore export substitute.

## Security
Admin SDK bypasses Firestore rules. Callers must enforce authorization, IAM, collection scopes and maintenance windows. Backups contain all selected fields, including secrets if stored in Firestore. There is no heuristic field removal.
References may only point to explicitly allowed collections and resolve in the target database. Keep archive and key access separate. No deterministic development key exists. Key versioning and rotation are caller responsibilities.
Create-only restore never deletes data. Cloud Functions triggers can execute after writes; isolate the target or plan trigger handling. Authentication users, Storage files, indexes, rules and TTL configuration are not backed up.
ERP archives are incompatible with this new format. Do not treat a successful decrypt as business-level accounting validation.

## Usage Examples
Nested scope: `backup(db, ['projects', 'projects/example/tasks'], key)`.
Preview: `open(archive, key).records.map(record => record.path)`.
Persist with Node's `writeFile` to a protected file or your own private object-storage adapter. No Storage bucket is created automatically.

## Validation
`npm run build`, `npm run lint`, `npm run typecheck`, `npm test`.
Integration: start a Firestore emulator on 127.0.0.1:8189, set FIRESTORE_EMULATOR_HOST and GOOGLE_CLOUD_PROJECT=demo-backup-toolkit, then `npm run test:integration`. Without the host the test explicitly skips. Alternatively use Firebase CLI emulators:exec with the included firebase.json. Integration tests refuse non-demo project IDs.

## License
MIT is proposed in LICENSE. Confirm ownership and permission to relicense the original implementation before distribution. See RELEASE-REVIEW.md.

## Contributing and maintenance
See CONTRIBUTING.md, CODE_OF_CONDUCT.md and SECURITY.md. Report reproducible bugs using synthetic data through the issue templates. Private vulnerability reporting is enabled at https://github.com/Skytenn/firebase-backup-restore/security/advisories/new.
Architecture details are in docs/ARCHITECTURE.md; the experimental release process is in docs/RELEASING.md. No versioned release or npm publication is claimed.
Run `node scripts/release-audit.mjs` to scan this repository's reachable history and working files. An optional explicit source-directory argument enables a separate provenance review; reports never include matched secret values.

