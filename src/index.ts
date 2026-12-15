import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Firestore, Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';

function encode(v: unknown, depth = 0): unknown {
  if (depth > 40) throw new Error('Value nesting limit exceeded');
  if (v instanceof Timestamp) return ['timestamp', v.seconds, v.nanoseconds];
  if (v instanceof GeoPoint) return ['geopoint', v.latitude, v.longitude];
  if (v instanceof DocumentReference) return ['reference', v.path];
  if (Buffer.isBuffer(v)) return ['bytes', v.toString('base64')];
  if (Array.isArray(v)) return ['array', v.map(x => encode(x, depth + 1))];
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return ['map', Object.entries(v).map(([k,x])=>[k,encode(x, depth + 1)])];
  if (v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return ['primitive',v];
  throw new Error('Unsupported Firestore value');
}
function decode(v: unknown, db: Firestore, allowed: string[], depth = 0): unknown {
  if (depth > 40 || !Array.isArray(v)) throw new Error('Invalid value');
  const [type,a,b] = v;
  switch(type) {
    case 'timestamp': return new Timestamp(a,b);
    case 'geopoint': return new GeoPoint(a,b);
    case 'reference': {
      if (typeof a !== 'string' || !allowed.includes(a.split('/').slice(0,-1).join('/'))) throw new Error('Reference outside allowlist');
      return db.doc(a);
    }
    case 'bytes': return Buffer.from(a,'base64');
    case 'primitive': if (a === null || ['string','boolean'].includes(typeof a) || typeof a === 'number' && Number.isFinite(a)) return a; throw new Error('Invalid primitive');
    case 'array': if (!Array.isArray(a)) throw new Error('Invalid array'); return a.map(x=>decode(x,db,allowed,depth+1));
    case 'map': if (!Array.isArray(a)) throw new Error('Invalid map'); return Object.fromEntries(a.map(([k,x]: [string,unknown])=>{if(typeof k !== 'string') throw new Error('Invalid key'); return [k,decode(x,db,allowed,depth+1)];}));
    default: throw new Error('Unknown value');
  }
}

const MAX = 16 * 1024 * 1024;
const HEADER = Buffer.from('FBRTOOL1');
export interface RecordEntry { path: string; data: string }
export interface Snapshot { version: 1; collections: string[]; records: RecordEntry[]; checksum: string }
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
function node(value: unknown, depth = 0): void {
  if (depth > 40 || !Array.isArray(value)) throw new Error('Invalid value nesting');
  const [tag,a,b] = value;
  if (value.length !== (tag === 'timestamp' || tag === 'geopoint' ? 3 : 2)) throw new Error('Invalid tag arity');
  switch(tag) {
    case 'primitive':
      if (!(a === null || typeof a === 'string' || typeof a === 'boolean' || typeof a === 'number' && Number.isFinite(a))) throw new Error('Invalid primitive');
      break;
    case 'timestamp':
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('Invalid timestamp');
      new Timestamp(a,b); break;
    case 'geopoint':
      if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Invalid geopoint');
      new GeoPoint(a,b); break;
    case 'bytes':
      if (typeof a !== 'string' || Buffer.from(a,'base64').toString('base64') !== a) throw new Error('Invalid base64');
      break;
    case 'reference': {
      if (typeof a !== 'string') throw new Error('Invalid reference');
      const parts = a.split('/'); const id = parts.pop();
      collection(parts.join('/'));
      if (!id || id === '.' || id === '..' || /[\u0000-\u001f]/.test(id)) throw new Error('Invalid reference');
      break;
    }
    case 'array':
      if (!Array.isArray(a)) throw new Error('Invalid array');
      a.forEach(x => node(x,depth+1)); break;
    case 'map': {
      if (!Array.isArray(a)) throw new Error('Invalid map');
      const seen = new Set<string>();
      for (const pair of a) {
        if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || seen.has(pair[0])) throw new Error('Invalid or duplicate field');
        seen.add(pair[0]); node(pair[1],depth+1);
      }
      break;
    }
    default: throw new Error('Unknown value tag');
  }
}
function collection(path: string): void {
  if (typeof path !== 'string' || !path || Buffer.byteLength(path) > 1500 || path.split('/').length % 2 !== 1 || path.split('/').some(x => !x || x === '.' || x === '..' || /[\u0000-\u001f]/.test(x))) throw new Error('Invalid collection path');
}
function validate(value: unknown): Snapshot {
  const s = value as Snapshot;
  if (!s || s.version !== 1 || !Array.isArray(s.collections) || !Array.isArray(s.records) || s.records.length > 10000) throw new Error('Invalid snapshot');
  s.collections.forEach(collection);
  if (new Set(s.collections).size !== s.collections.length) throw new Error('Duplicate collection');
  const seen = new Set<string>();
  for (const r of s.records) {
    if (!r || typeof r.path !== 'string' || typeof r.data !== 'string') throw new Error('Invalid record');
    const parts = r.path.split('/'); const id = parts.pop();
    if (!id || id === '.' || id === '..' || /[\u0000-\u001f]/.test(id) || !s.collections.includes(parts.join('/')) || seen.has(r.path)) throw new Error('Invalid or duplicate record path');
    seen.add(r.path);
    const data: unknown = JSON.parse(r.data);
    node(data);
    if (!Array.isArray(data) || data[0] !== 'map') throw new Error('Document must be a map');
  }
  if (hash(JSON.stringify(s.records)) !== s.checksum) throw new Error('Checksum mismatch');
  return s;
}
export function seal(snapshot: Snapshot, key: Buffer): Buffer {
  validate(snapshot);
  if (key.length !== 32) throw new Error('Expected a 32-byte key');
  const plain = Buffer.from(JSON.stringify(snapshot));
  if (plain.length > MAX) throw new Error('Snapshot too large');
  const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(HEADER);
  const encrypted = Buffer.concat([cipher.update(gzipSync(plain)), cipher.final()]);
  const archive = Buffer.concat([HEADER, iv, cipher.getAuthTag(), encrypted]);
  if (archive.length > MAX) throw new Error('Archive too large');
  return archive;
}
export function open(archive: Buffer, key: Buffer): Snapshot {
  if (key.length !== 32 || archive.length < 36 || archive.length > MAX || !archive.subarray(0,8).equals(HEADER)) throw new Error('Invalid archive or key');
  const decipher = createDecipheriv('aes-256-gcm', key, archive.subarray(8,20));
  decipher.setAAD(HEADER); decipher.setAuthTag(archive.subarray(20,36));
  const compressed = Buffer.concat([decipher.update(archive.subarray(36)), decipher.final()]);
  return validate(JSON.parse(gunzipSync(compressed, {maxOutputLength: MAX}).toString()));
}
/** Explicit collection paths only. Nested collections must be included explicitly. */
export async function backup(db: Firestore, collections: string[], key: Buffer): Promise<Buffer> {
  collections.forEach(collection);
  if (!collections.length || new Set(collections).size !== collections.length) throw new Error('Supply unique collections');
  const records = await db.runTransaction(async tx => {
    const rows: RecordEntry[] = [];
    for (const path of collections) {
      const result = await tx.get(db.collection(path));
      for (const doc of result.docs) {
        // Tagged codec preserves supported Firestore special values.
        rows.push({path: doc.ref.path, data: JSON.stringify(encode(doc.data()))});
        if (rows.length > 10000) throw new Error('Record limit exceeded');
      }
    }
    return rows.sort((a,b) => a.path.localeCompare(b.path));
  }, {readOnly:true});
  return seal({version:1, collections, records, checksum:hash(JSON.stringify(records))}, key);
}
/** Restore is deliberately create-only and atomic, capped at 400 documents. */
export async function restore(db: Firestore, archive: Buffer, key: Buffer, allowedCollections: string[]): Promise<number> {
  const snapshot = open(archive,key);
  allowedCollections.forEach(collection);
  if (snapshot.collections.some(p => !allowedCollections.includes(p))) throw new Error('Collection outside allowlist');
  if (snapshot.records.length > 400) throw new Error('Atomic restore limit is 400 documents');
  const batch = db.batch();
  for (const row of snapshot.records) {
    const doc = db.doc(row.path);
    const restored = decode(JSON.parse(row.data), db, allowedCollections);
    if (!restored || typeof restored !== 'object' || Array.isArray(restored)) throw new Error('Invalid document');
    batch.create(doc, restored);
  }
  await batch.commit();
  return snapshot.records.length;
}

