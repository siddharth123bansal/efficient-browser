import test from 'node:test';import assert from 'node:assert/strict';
import { runWorkflow } from '../scripts/run-workflow.mjs';
import { runApi } from '../scripts/api-request.mjs';
import { fixture,addSteps } from './fixture.mjs';
test('browser form submission, response verification, table and embedded iframe',async()=>{const f=await fixture();try{
  const result=await runWorkflow({baseUrl:f.baseUrl,steps:[...addSteps,{action:'visible',selector:{frameCss:'iframe',role:'heading',name:'Embedded sample'}},{action:'dialogAccept'},{action:'click',selector:{role:'button',name:'Confirm demo'}},{action:'dialogHandled'},{action:'text',selector:{role:'status'},value:'Confirmed'},{action:'viewport',width:390,height:844},{action:'visible',selector:{role:'heading',name:'Inventory'}}]});
  assert.equal(result.status,'passed',JSON.stringify(result));assert.equal((await runApi({url:f.baseUrl+'/api/items',expectJson:{'items.0.quantity':5}})).status,'passed');
}finally{await f.close()}});
test('failed assertions return compact failure',async()=>{const f=await fixture();try{const r=await runWorkflow({baseUrl:f.baseUrl,timeoutMs:1200,steps:[{action:'navigate',url:'/'},{action:'visible',selector:{role:'heading',name:'Never exists'}}]});assert.equal(r.status,'failed');assert.equal(r.errors[0].step,'step2');}finally{await f.close()}});
test('only approved screenshot captured',async()=>{const f=await fixture();try{const r=await runWorkflow({baseUrl:f.baseUrl,steps:[{action:'navigate',url:'/'},{action:'visible',selector:{role:'heading',name:'Inventory'}},{action:'screenshot'}]});assert.equal(r.status,'failed');assert.equal(r.errors[0].code,'capture_requires_sensitive_artifact_approval');}finally{await f.close()}});
test('approved synthetic auth state can be reused without login',async()=>{
  const {mkdtemp,rm,stat}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const path=await import('node:path');
  const dir=await mkdtemp(path.join(tmpdir(),'eb-auth-test-'));const key=process.platform==='win32'?'USERPROFILE':'HOME';const previous=process.env[key];process.env[key]=dir;
  const f=await fixture();
  try{
    const first=await runWorkflow({baseUrl:f.baseUrl,steps:[{action:'navigate',url:'/auth'},{action:'visible',selector:{role:'heading',name:'Account'}},{action:'saveState',name:'fixture',approvedState:true}]});
    assert.equal(first.status,'passed',JSON.stringify(first));const state=path.join(dir,'.efficient-browser','auth','fixture.state.json');const info=await stat(state);
    if(process.platform!=='win32')assert.equal(info.mode&0o077,0);
    const second=await runWorkflow({baseUrl:f.baseUrl,loadState:'fixture',steps:[{action:'navigate',url:'/account'},{action:'status',expected:200},{action:'visible',selector:{role:'heading',name:'Account'}}]});
    assert.equal(second.status,'passed',JSON.stringify(second));
  }finally{if(previous===undefined)delete process.env[key];else process.env[key]=previous;await f.close();await rm(dir,{recursive:true,force:true});}
});
test('diagnostic filtering and approved targeted screenshot do not leak page text',async()=>{
  const {mkdtemp,rm,stat}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const path=await import('node:path');
  const dir=await mkdtemp(path.join(tmpdir(),'eb-shot-test-'));const key=process.platform==='win32'?'USERPROFILE':'HOME';const previous=process.env[key];process.env[key]=dir;
  const f=await fixture();
  try {
    const result=await runWorkflow({baseUrl:f.baseUrl,network:{enabled:true,pathIncludes:'/api/items',method:'POST'},steps:[...addSteps,{action:'screenshot',name:'table',selector:{role:'table'},approvedCapture:true}]});
    assert.equal(result.status,'passed',JSON.stringify(result));assert.equal(result.diagnostics.network.total,1);assert.equal(result.diagnostics.network.items[0].status,201);assert.equal(result.artifacts.length,1);assert.ok((await stat(result.artifacts[0])).size>0);assert.ok(!JSON.stringify(result).includes('Steel bracket'));
  }finally{if(previous===undefined)delete process.env[key];else process.env[key]=previous;await f.close();await rm(dir,{recursive:true,force:true});}
});
