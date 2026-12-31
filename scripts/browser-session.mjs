import { chromium } from 'playwright';
import { privateSubdir, readState, named, requireThat, Failure, isLoopback } from './common.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';

export function cdpEndpoint(raw) {
  let u; try {u=new URL(raw);}catch{throw new Failure('invalid_cdp_endpoint');}
  requireThat(['http:','ws:'].includes(u.protocol)&&isLoopback(u.hostname)&&!u.username&&!u.password&&!u.search&&!u.hash,'cdp_must_be_loopback');
  return u.href;
}
export async function createSession(c) {
  const name=named(c.sessionName??'default');
  const opts={headless:c.headed!==true,timeout:c.timeoutMs};
  if(c.channel){requireThat(c.channel==='chrome'||c.channel==='chromium','invalid_browser_channel');opts.channel=c.channel;}
  if(process.env.EFFICIENT_BROWSER_EXECUTABLE) opts.executablePath=process.env.EFFICIENT_BROWSER_EXECUTABLE;
  const ctxOpts={ignoreHTTPSErrors:false,serviceWorkers:'block',acceptDownloads:false};
  if(c.viewport) ctxOpts.viewport=c.viewport;
  if(c.loadState) ctxOpts.storageState=await readState(c.loadState);
  let browser,context,page,ownedContext=false,ownedPage=false,attached=false;
  try {
    if(c.cdpEndpoint) {
      requireThat(c.approvedAttach===true,'cdp_requires_explicit_approval');
      requireThat(!c.persistent&&!c.loadState&&!c.viewport,'incompatible_cdp_options');
      browser=await chromium.connectOverCDP(cdpEndpoint(c.cdpEndpoint),{timeout:c.timeoutMs,noDefaults:true});attached=true;
      context=browser.contexts()[0];requireThat(context,'no_cdp_context');
      // Always open a dedicated tab. Leave the original tabs and browser untouched.
      page=await context.newPage();ownedPage=true;
    } else if(c.persistent) {
      requireThat(!c.loadState,'persistent_profile_and_state_are_exclusive');
      const dir=path.join(await privateSubdir('profiles'),name);
      await fs.mkdir(dir,{recursive:true,mode:0o700});
      requireThat(!(await fs.lstat(dir)).isSymbolicLink(),'unsafe_profile_path');
      if(process.platform!=='win32')await fs.chmod(dir,0o700);
      context=await chromium.launchPersistentContext(dir,{...opts,...ctxOpts});ownedContext=true;
      page=context.pages()[0]??await context.newPage();
    } else {
      browser=await chromium.launch(opts);
      context=await browser.newContext(ctxOpts);ownedContext=true;
      page=await context.newPage();
    }
    page.setDefaultTimeout(c.timeoutMs);page.setDefaultNavigationTimeout(c.timeoutMs);
    return {page,context,attached,async close(){
      if(attached) {if(ownedPage)await page.close().catch(()=>{}); await browser.close().catch(()=>{});}
      else {if(ownedContext)await context.close().catch(()=>{}); if(browser)await browser.close().catch(()=>{});}
    }};
  }catch(e){
    if(attached){if(ownedPage)await page?.close().catch(()=>{});await browser?.close().catch(()=>{});}
    else {if(ownedContext)await context?.close().catch(()=>{});await browser?.close().catch(()=>{});}
    throw e;
  }
}
