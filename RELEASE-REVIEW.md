# Release review

## Final follow-up

This section supersedes pending technical checks below. Build/lint/typecheck, seven unit tests and isolated emulator integration have passed. npm audit reports zero vulnerabilities after upgrading Firebase Admin to exact 14.6.0. Snyk reports Healthy/no direct vulnerabilities.
Expanded history scan covers 11 revisions and 277 unique blobs: 17 matches in original history, none in toolkit working files at scan time. Matches include Firebase client API key configuration, test password literals, email patterns and regex/documentation false positives. No private-key, GitHub-token or AWS-key pattern match was reported. Do not import original ERP history.
Only matched paths and revisions are recorded, never matched credential values. Unreachable objects, reflogs, remotes and untracked original ERP files are excluded. Signature checks cannot prove absence of secrets or all organization identifiers.
License inventory covers 236 installed packages: MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0 and Python-2.0. limiter 1.1.5 has no manifest license but ships MIT LICENSE.txt. Preserve third-party notices when bundling dependencies.
No tracked source LICENSE/NOTICE was discovered. Source ownership and employer/client assignments cannot be established from code: owner clearance remains a public-release gate. Configure private vulnerability reporting and run the supplied CI on the actual repository before release.
Additional reviewed ERP behavior: settlement allocations, document dependencies, membership synchronization, preview/current checksums, restore safety copy, stale-lock recovery, reset safety backup, upload ownership/parts validation and cron retry/retention. None is silently exposed as a generic toolkit feature.

Source architecture reviewed: archive.ts contains tagged Firestore values, gzip, AES-GCM, SHA-256, key-version framing and bounded decompression. scope.ts maps ERP modules and dependent collections. local-backup.ts combines tenant authorization, transactional traversal, journal/stock validation, chunk uploads, preview, restore maintenance locks, audit records and reset safety backup. schedule.ts handles application scheduling. storage-provider.ts binds bucket naming, Secret Manager and deterministic emulator keys. Frontend and integration fixtures remain application-specific.

The toolkit keeps the encryption/compression/integrity design and special-value serialization idea; removes organization IDs, module mappings, membership, accounting validation, quotas, UI, schedules, uploads and bucket conventions. It replaces application overwrite/reconciliation with bounded create-only atomic restore. No feature parity is claimed.

MIT eligibility is unresolved: absence of an upstream license does not grant relicensing rights. The owner must confirm authorship, employer/client assignments and third-party provenance. LICENSE is a proposed release license, not proof of rights.

Remaining work: run emulator integration locally and in CI; review malformed value codec fuzzing, large-document batch limits, transaction deadlines and package dependency licenses. Publish a verified vulnerability reporting channel. No independent repository history has been initialized or pushed. A limited source Git-history diff signature scan and new-project file scan found no private-key/GitHub-token signature matches; broader credential and personal-data review remains pending. Do not import source history. A local signature scan cannot prove absence of secrets. Dependency installation reported eight moderate vulnerabilities; remediation and dependency-license review are release blockers.

