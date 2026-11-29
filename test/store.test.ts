import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('local business store serialises changes and keeps its file private',async()=>{const dir=await mkdtemp(join(tmpdir(),'organon-be-test-'));process.env.ORGANON_BE_STATE_FILE=join(dir,'records.json');try{const {getState,updateState,stateFile}=await import('../server/store.ts');const before=await getState();await Promise.all(Array.from({length:5},(_,i)=>updateState(state=>{state.followUps.push({id:`test-${i}`,title:`Fictional ${i}`,streamId:'fictional-stream',details:'Synthetic store verification',kind:'task',createdAt:new Date().toISOString(),owner:'Fixture',due:'2099-01-01',status:'open'});})));assert.equal((await getState()).followUps.length,before.followUps.length+5);assert.equal((await stat(stateFile)).mode&0o777,0o600);}finally{await rm(dir,{recursive:true,force:true});delete process.env.ORGANON_BE_STATE_FILE;}});
