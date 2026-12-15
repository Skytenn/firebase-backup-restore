# Architecture and recovery boundaries
The public entry point is src/index.ts. backup reads explicitly named Firestore collections in a read-only transaction, encodes supported values and seals a bounded snapshot. seal validates paths and tagged values, computes SHA-256 integrity, gzips the snapshot and encrypts with AES-256-GCM using a random nonce and authenticated format header. open authenticates before bounded decompression and schema validation. restore validates scope, decodes values and commits one create-only batch.

The key is supplied by the caller and must be stored separately. Admin SDK bypasses rules; allowlists are an additional caller-controlled boundary, not user authentication. References are recreated in the target database only if their collection is allowed.

Limits: 10,000 backup records, 16 MiB archive/plaintext and 400 atomic restore documents. Firestore may reject a batch below those limits based on request size. Queries are held in memory. No scheduling, streaming, destructive overwrite, business reconciliation, Authentication export or Storage export is implemented.

