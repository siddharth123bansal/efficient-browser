import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { fixture,addSteps } from '../tests/fixture.mjs';
import { runApi } from '../scripts/api-request.mjs';
import { runWorkflow } from '../scripts/run-workflow.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const cli=path.join(root,'node_modules','@playwright','cli','playwright-cli.js');
const round=(n)=>Math.round(n);
async function measure(label,callback,verify=true){
  const f=await fixture();const start=performance.now();let result;
  try {
    result=await callback(f.baseUrl);
    const stored=verify?await runApi({url:f.baseUrl+'/api/items',expectJson:{'items.0.name':'Steel bracket','items.0.quantity':5}}):null;
    return {label,ms:round(performance.now()-start),...result,correct:result.correct&&(stored===null||stored.status==='passed')};
  } catch(e){return {label,ms:round(performance.now()-start),correct:false,error:e.code??e.name??'error'};}
  finally{await f.close();}
}
const options={headless:true,...(process.env.EFFICIENT_BROWSER_EXECUTABLE?{executablePath:process.env.EFFICIENT_BROWSER_EXECUTABLE}:{})};
const stepwise=await measure('stepwise (simulated agent)',async base=>{
  const browser=await chromium.launch(options);let outputBytes=0,imageBytes=0,calls=0,screenshots=0;
  try{
    const page=await browser.newPage();
    async function step(action){await action();calls++;const snapshot=await page.locator('body').ariaSnapshot();outputBytes+=Buffer.byteLength(snapshot);const shot=await page.screenshot();screenshots++;imageBytes+=shot.length;}
    await step(()=>page.goto(base));
    await step(()=>page.getByLabel('Item').fill('Steel bracket'));
    await step(()=>page.getByLabel('Quantity').fill('5'));
    await step(()=>page.getByLabel('Category').selectOption('Hardware'));
    await step(async()=>{const [res]=await Promise.all([page.waitForResponse(r=>r.url()===base+'/api/items'&&r.request().method()==='POST'),page.getByRole('button',{name:'Add item'}).click()]);if(res.status()!==201)throw Error('status');});
    await step(async()=>{await page.getByRole('status').filter({hasText:'Saved'}).waitFor();await page.getByRole('cell',{name:'Steel bracket'}).waitFor();await page.getByRole('cell',{name:'5',exact:true}).waitFor();if(await page.locator('#rows tr').count()!==1)throw Error('count');});
    return {correct:true,toolCalls:calls,screenshots,outputBytes,imageBytes,estimatedTextTokens:Math.ceil(outputBytes/4)};
  }finally{await browser.close();}
});
const cliResult=await measure('Playwright CLI interactive',async base=>{
  const cwd=await mkdtemp(path.join(tmpdir(),'eb-bench-'));
  const cfg=path.join(cwd,'config.json');
  await writeFile(cfg,JSON.stringify({browser:{launchOptions:options}}));
  const name='eb-bench-'+randomUUID().slice(0,8);
  let calls=0,bytes=0;
  async function call(args){
    calls++;
    return await new Promise((resolve,reject)=>{
      const p=spawn(process.execPath,[cli,'-s='+name,...args],{cwd,env:process.env,stdio:['ignore','pipe','pipe']});
      let output='',err='';const timeout=setTimeout(()=>{p.kill();reject(Object.assign(Error('CLI command timed out'),{code:'cli_timeout'}));},30000);
      p.stdout.on('data',v=>output+=v);p.stderr.on('data',v=>err+=v);
      p.on('error',e=>{clearTimeout(timeout);reject(e)});p.on('close',code=>{clearTimeout(timeout);bytes+=Buffer.byteLength(output)+Buffer.byteLength(err);
        if(code!==0||/^### Error/m.test(output)){if(process.env.EB_BENCH_DEBUG==='1')console.error(args[0],output.slice(0,1500),err.slice(0,1000));reject(Object.assign(Error('CLI command failed'),{code:'cli_command_failed'}));}else resolve(output)});
    });
  }
  let correct=false;
  try{
    await call(['open',base,'--config='+cfg]);
    await call(['fill','input[name="name"]','Steel bracket']);
    await call(['fill','input[name="quantity"]','5']);
    await call(['select','select[name="category"]','Hardware']);
    const answer=await call(['run-code',`async page => { const [r] = await Promise.all([page.waitForResponse(x => x.url().endsWith('/api/items') && x.request().method() === 'POST'),page.getByRole('button',{name:'Add item'}).click()]); await page.getByRole('status').filter({hasText:'Saved'}).waitFor(); await page.getByRole('cell',{name:'Steel bracket'}).waitFor(); await page.getByRole('cell',{name:'5',exact:true}).waitFor(); if(r.status()!==201 || await page.locator('#rows tr').count()!==1) throw Error('assertion failed'); return 'BENCH_PASS'; }`]);
    correct=answer.includes('BENCH_PASS');
  }finally{await call(['close']).catch(()=>{});await rm(cwd,{recursive:true,force:true});}
  return {correct,toolCalls:calls,screenshots:0,outputBytes:bytes,imageBytes:0,estimatedTextTokens:Math.ceil(bytes/4)};
});
const batched=await measure('batched workflow',async base=>{
  const result=await runWorkflow({baseUrl:base,steps:addSteps});
  const bytes=Buffer.byteLength(JSON.stringify(result)+'\n');
  return {correct:result.status==='passed',toolCalls:1,screenshots:0,outputBytes:bytes,imageBytes:0,estimatedTextTokens:Math.ceil(bytes/4)};
});
const direct=await measure('direct HTTP (backend only)',async base=>{
  const result=await runApi({url:base+'/api/items',method:'POST',body:{name:'Steel bracket',quantity:5,category:'Hardware'},expectStatus:201,expectJson:{name:'Steel bracket',quantity:5}});
  const bytes=Buffer.byteLength(JSON.stringify(result)+'\n');
  return {correct:result.status==='passed',toolCalls:1,screenshots:0,outputBytes:bytes,imageBytes:0,estimatedTextTokens:Math.ceil(bytes/4)};
});
const results={node:process.versions.node,platform:process.platform,arch:process.arch,playwright:'1.66.1',cli:'0.1.27',browser:process.env.EFFICIENT_BROWSER_EXECUTABLE?'alternative local Chromium executable':'bundled Chromium',methodology:'One cold run per method (new fixture each); toolCalls simulated agent action groups / CLI invocations / runner invocations; postcondition API verification common and not counted as agent calls; snapshots counted for simulated baseline, CLI stdout/stderr only excluding referenced files, no images loaded into context; estimatedTextTokens=ceil(textBytes/4), not Claude billing.',results:[stepwise,cliResult,batched,direct]};
console.log(JSON.stringify(results,null,2));if(results.results.some(r=>!r.correct))process.exitCode=1;
