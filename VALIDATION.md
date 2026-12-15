# Local validation

## Final follow-up — 2026-12-15

This section supersedes the initial results below. Firebase Admin is pinned to 14.6.0; npm audit now reports zero vulnerabilities. Snyk reports Healthy with no known direct vulnerabilities for that version.
Build, lint, typecheck and seven unit tests passed. A real isolated Firestore emulator test passed without skips, including typed values, allowlist and create-only collision checks. The timestamp fixture now respects Firestore microsecond precision.
Source history scan enumerated 11 revisions / 277 unique blobs and found 17 pattern matches in original ERP history, with no matches in toolkit working files at scan time. See AUDIT-RESULTS.json. Installed license inventory covers 236 package instances; limiter 1.1.5 lacks metadata but its LICENSE.txt is MIT.
Local emulator execution used workstation Firebase CLI 15.34.2-unify.2; GitHub CI uses public major 15 and has not been remotely executed.
Source review includes archive, scope, schedule, storage-provider and backup/restore service workflows. Public release still requires owner confirmation of source rights and a configured private reporting channel. No GitHub push occurred.

- npm install: completed; reported 8 moderate dependency vulnerabilities.
- npm run build: passed.
- npm run lint: passed.
- npm run typecheck: passed.
- npm test: 3 passed, 0 failed.
- npm run test:integration: 1 skipped because FIRESTORE_EMULATOR_HOST was unset. This is not an integration pass.
- npm pack --dry-run: succeeded. Stale dist/src artifacts from an earlier build were subsequently removed.
- Limited private-key and GitHub-token signature searches over source Git diffs and toolkit files: no matches. No comprehensive credential/personal-data audit or dependency license clearance completed.

Original ERP files were not edited by this task. All authored project files are in this directory. No push, npm publication or separate Git initialization was performed.

Release status: NOT READY. Integration execution, dependency remediation, full provenance/license clearance and deeper malformed-archive testing remain required. Source architecture analysis was partial; the complete application service and UI have not been audited line by line.
