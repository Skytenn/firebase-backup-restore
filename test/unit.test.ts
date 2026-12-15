import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { seal, open } from '../src/index.js';
const records: never[] = [];
const snapshot = {version:1 as const,collections:['items'],records,checksum:createHash('sha256').update('[]').digest('hex')};
test('encrypted compressed round trip',()=>{const key=randomBytes(32); assert.deepEqual(open(seal(snapshot,key),key),snapshot);});
test('rejects tampering and wrong keys',()=>{const key=randomBytes(32), bytes=seal(snapshot,key); bytes[bytes.length-1]^=1; assert.throws(()=>open(bytes,key)); assert.throws(()=>open(seal(snapshot,key),randomBytes(32)));});
test('rejects invalid keys and duplicate collections',()=>{assert.throws(()=>seal(snapshot,Buffer.alloc(1))); assert.throws(()=>seal({...snapshot,collections:['items','items']},randomBytes(32)));});
const make = (data: unknown, path='items/a') => {
 const records = [{path,data:JSON.stringify(data)}];
 return {...snapshot,records,checksum:createHash('sha256').update(JSON.stringify(records)).digest('hex')};
};
test('rejects malformed typed values',()=>{
 for(const data of [['bytes','!!'],['timestamp',1,1.5],['primitive',{}],['unknown',0],['map',[['a',['primitive',1]],['a',['primitive',2]]]],['reference','../x'],['map',null]]) {
 assert.throws(()=>seal(make(data),randomBytes(32)));
 }
});
test('rejects path escape, duplicate records and checksum mismatch',()=>{
 const s=make(['map',[]]);
 assert.throws(()=>seal(make(['map',[]],'other/a'),randomBytes(32)));
 assert.throws(()=>seal({...s,records:[...s.records,...s.records]},randomBytes(32)));
 assert.throws(()=>seal({...s,checksum:'0'.repeat(64)},randomBytes(32)));
});
test('rejects oversized and deeply nested payloads',()=>{
 assert.throws(()=>seal(make(['map',[['large',['primitive','x'.repeat(16*1024*1024)]]]]),randomBytes(32)));
 let data: unknown=['primitive',1]; for(let i=0;i<45;i++) data=['array',[data]];
 assert.throws(()=>seal(make(['map',[['deep',data]]]),randomBytes(32)));
});
test('uses randomized nonces and rejects truncation',()=>{
 const key=randomBytes(32), a=seal(snapshot,key), b=seal(snapshot,key);
 assert.notDeepEqual(a,b); assert.throws(()=>open(a.subarray(0,30),key));
});

