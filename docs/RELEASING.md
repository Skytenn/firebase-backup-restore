# Release process
Versions follow semantic versioning; 0.x remains experimental. No release has been created by this documentation change.
1. Confirm provenance/permission and all security-reporting settings.
2. Run npm ci, build, lint, typecheck, unit tests and Firestore emulator integration.
3. Run npm audit and review archive compatibility, restore limits and dependency licenses.
4. Update CHANGELOG with actual changes; bump version and lockfile together.
5. Run npm pack --dry-run; inspect the allowlisted contents.
6. Obtain owner approval before pushing, tagging or publishing. Never include original ERP history.
7. Publish release notes with known limitations; do not claim downloads, adoption or coverage without evidence.

