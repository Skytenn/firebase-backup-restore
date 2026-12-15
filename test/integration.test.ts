import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes, randomUUID} from 'node:crypto';
import {Firestore, Timestamp, GeoPoint} from 'firebase-admin/firestore';
import {backup,restore,seal} from '../src/index.js';
import {createHash} from 'node:crypto';
test('emulator backup restore and atomic collision rejection',{skip:!process.env.FIRESTORE_EMULATOR_HOST},async()=>{
 if (!process.env.GOOGLE_CLOUD_PROJECT?.startsWith('demo-')) throw new Error('Use a demo project');
 const db=new Firestore({projectId:process.env.GOOGLE_CLOUD_PROJECT});
 const path='fixture_'+randomUUID(), ref=db.collection(path).doc('one'), key=randomBytes(32);
 try {
 await ref.set({text:'hello',at:new Timestamp(123,456000),point:new GeoPoint(1,2),bytes:Buffer.from('data'),ref});
 const original=(await ref.get()).data()!;
 const archive=await backup(db,[path],key);
 await assert.rejects(restore(db,archive,key,[path]));
 await ref.delete(); assert.equal(await restore(db,archive,key,[path]),1);
 const data=(await ref.get()).data()!; assert.equal(data.text,'hello'); assert.equal(data.at.nanoseconds,original.at.nanoseconds); assert.equal(data.ref.path,ref.path);
 assert.deepEqual(data.bytes,original.bytes); assert.ok(data.point.isEqual(original.point));
 await assert.rejects(restore(db,archive,key,['other']));
 const rows=Array.from({length:401},(_,i)=>({path:path+'/'+i,data:JSON.stringify(['map',[]])}));
 const large=seal({version:1,collections:[path],records:rows,checksum:createHash('sha256').update(JSON.stringify(rows)).digest('hex')},key);
 await assert.rejects(restore(db,large,key,[path]),/400/);
 const other=db.collection(path).doc('two');
 await other.set({safe:true});
 const pair=await backup(db,[path],key);
 await other.delete();
 await assert.rejects(restore(db,pair,key,[path]));
 assert.equal((await other.get()).exists,false);
 } finally {await ref.delete();await db.terminate();}
});

