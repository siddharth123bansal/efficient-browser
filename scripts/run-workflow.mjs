import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { main,settings,requireThat,allowedUrl,httpUrl,authorizeWrite,safeMethod,safeLabel,safeSelector,valueOf,artifactDir,saveState,Failure } from './common.mjs';
import { createSession } from './browser-session.mjs';
import { locator } from './inspect-element.mjs';
import { networkCollector } from './inspect-network.mjs';
import { consoleCollector } from './inspect-console.mjs';
import { capture } from './capture-screenshot.mjs';

const mutating=new Set(['click','fill','select','check','press','upload','dialogAccept','saveState']);
const assertion=new Set(['visible','hidden','text','count','url','status']);
export async function runWorkflow(config,sessionFactory=createSession){
  const c=settings(config), base=httpUrl(c.baseUrl), origins=(c.allowedOrigins??[]).map(o=>httpUrl(o).origin);
  requireThat(Array.isArray(c.steps)&&c.steps.length>0&&c.steps.length<=100,'invalid_steps');
  // Reject invalid mode/artifact combinations before browser launch.
  requireThat(!c.trace||c.mode==='deep'&&c.approvedSensitiveArtifacts===true,'trace_requires_explicit_deep_approval');
  requireThat(!c.trace||!c.cdpEndpoint,'trace_not_supported_on_external_browser');
  const checks={},errors=[],artifacts=[];let session,net,con,dir,traceStarted=false,guard,dialogHandler,pendingDialog;
  let blocked=0; let guardTarget;
  const scope=raw=>allowedUrl(raw,base.origin,origins,base);
  try{
    session=await sessionFactory(c);const {page,context}=session;
    // Scope top-level and iframe navigations. Disallow non-authorized writes to third-party
    // origins, including remote browser background requests. Third-party GET assets are allowed.
    guard=async route=>{
      const req=route.request();
      try{
        const url=httpUrl(req.url());
        if(req.isNavigationRequest())scope(url.href);
        if(!safeMethod(req.method())) {scope(url.href);authorizeWrite(url,c);}
        await route.continue();
      }catch{blocked++;await route.abort().catch(()=>{});}
    };
    guardTarget=session.attached?page:context; await guardTarget.route('**/*',guard);
    dialogHandler=dialog=>{const rule=pendingDialog;pendingDialog=undefined;
      if(rule?.accept) void dialog.accept(rule.value??'').catch(()=>{blocked++;});
      else void dialog.dismiss().catch(()=>{blocked++;});
    };
    page.on('dialog',dialogHandler);
    net=networkCollector(page,c);con=consoleCollector(page,c);
    if(c.trace){dir=await artifactDir();await context.tracing.start({screenshots:true,snapshots:true,sources:false});traceStarted=true;}
    let lastStatus;
    for(let i=0;i<c.steps.length;i++){
      const step=c.steps[i];const stepName='step'+(i+1);
      try{
        requireThat(step&&typeof step.action==='string','invalid_step');
        if(mutating.has(step.action)) {
          const active=scope(page.url());
          if(step.action!=='saveState')authorizeWrite(active,c);
        }
        const l=step.selector?locator(page,step.selector):null;
        switch(step.action){
          case 'navigate': {const destination=scope(step.url);const res=await page.goto(destination.href,{waitUntil:'domcontentloaded'});scope(page.url());lastStatus=res?.status();break;}
          case 'visible': await l.waitFor({state:'visible'});break;
          case 'hidden': await l.waitFor({state:'hidden'});break;
          // Playwright locator retrying assertions via expect.poll-like bounded wait using
          // locator filters; no fixed sleeps or arbitrary browser evaluation.
          case 'text': {const wanted=String(valueOf(step));requireThat(wanted.length<=1000,'invalid_expected_text');await l.filter({hasText:wanted}).waitFor({state:'visible'});break;}
          case 'count': {
            const expected=step.expected;
            requireThat(Number.isInteger(expected)&&expected>=0&&expected<=1000,'invalid_count');
            if(expected>0)await l.nth(expected-1).waitFor({state:'attached'});
            await l.nth(expected).waitFor({state:'detached'});
            requireThat(await l.count()===expected,'count_mismatch',{expected,actual:await l.count()});break;
          }
          case 'url': await page.waitForURL(scope(step.url).href);break;
          case 'status': requireThat(lastStatus===(step.expected??200),'unexpected_navigation_status',{expected:step.expected??200,actual:lastStatus??null});break;
          case 'click': await l.click();break;
          case 'fill': await l.fill(String(valueOf(step)));break;
          case 'select': await l.selectOption(String(valueOf(step)));break;
          case 'check': await l.setChecked(step.checked!==false);break;
          case 'press': await l.press(String(step.key));break;
          case 'upload': {requireThat(step.approvedUpload===true,'upload_requires_approval');const file=path.resolve(step.file);requireThat((await fs.stat(file)).isFile(),'invalid_upload');await l.setInputFiles(file);break;}
          case 'dialogAccept': {requireThat(!pendingDialog,'dialog_already_armed');pendingDialog={accept:true,value:step.valueEnv?valueOf(step):undefined};break;}
          case 'dialogDismiss': {requireThat(!pendingDialog,'dialog_already_armed');pendingDialog={accept:false};break;}
          case 'dialogHandled': requireThat(!pendingDialog,'expected_dialog_not_seen');break;
          case 'viewport': {requireThat(!session.attached,'cannot_resize_external_browser');const {width,height}=step;requireThat(Number.isInteger(width)&&Number.isInteger(height)&&width>=240&&width<=3840&&height>=240&&height<=3840,'invalid_viewport');await page.setViewportSize({width,height});break;}
          case 'screenshot': requireThat(step.approvedCapture===true,'capture_requires_sensitive_artifact_approval');dir??=await artifactDir();artifacts.push(await capture(page,dir,step));break;
          case 'saveState': requireThat(step.approvedState===true&&!session.attached,'state_save_requires_approval_or_owned_profile');await saveState(context,step.name??c.sessionName??'default');break;
          case 'response': {requireThat(step.trigger&&['click','press'].includes(step.trigger.action),'invalid_response_trigger');authorizeWrite(scope(page.url()),c);const target=scope(step.url).href;
            const [res]=await Promise.all([page.waitForResponse(r=>r.url()===target&&(!step.method||r.request().method()===step.method.toUpperCase())),step.trigger.action==='click'?locator(page,step.trigger.selector).click():locator(page,step.trigger.selector).press(step.trigger.key)]);
            requireThat(res.status()===(step.expected??200),'unexpected_response_status',{expected:step.expected??200,actual:res.status()});break;}
          default:throw new Failure('unknown_action');
        }
        if(assertion.has(step.action)||step.action==='response')checks[stepName]=true;
      }catch(e){
        checks[stepName]=false;
        errors.push({step:stepName,label:safeLabel(step?.action??'step'),selector:safeSelector(step?.selector),code:e instanceof Failure?e.code:'playwright_step_failed',expected:e instanceof Failure?e.detail.expected??'configured step outcome':'configured step outcome',actual:e instanceof Failure?e.detail.actual??'step failed':'timeout or interaction/assertion failure',next:'Inspect the targeted locator or status; escalate only if needed.'});
        break;
      }
    }
    if(pendingDialog) errors.push({code:'expected_dialog_not_seen'});
    if(blocked)errors.push({code:'unauthorized_or_blocked_requests',count:blocked,next:'Review origin and write authorization; do not bypass it.'});
    if(!Object.values(checks).some(Boolean)&&!errors.length) errors.push({code:'no_verified_assertions',next:'Add a visible, text, count, URL, status or response assertion.'});
    const diagnostics={network:net.result(),console:con.result()};
    if(c.failOnConsoleError&&diagnostics.console.total)errors.push({code:'console_errors',count:diagnostics.console.total});
    if(c.failOnNetworkError&&diagnostics.network.total)errors.push({code:'network_errors',count:diagnostics.network.total});
    return {status:errors.length?'failed':'passed',checks,errors:errors.slice(0,c.maxEvents),artifacts,diagnostics};
  }catch(e){return {status:'failed',checks,errors:[...errors,{code:e instanceof Failure?e.code:'browser_setup_failed',next:'Verify browser installation, configuration and permissions.'}],artifacts};}
  finally{
    if(session){if(traceStarted){try{const file=path.join(dir,'trace.zip');await session.context.tracing.stop({path:file});artifacts.push(file);}catch{ /* Test status unchanged; trace optional. */}}
      net?.dispose();con?.dispose(); if(dialogHandler)session.page.off('dialog',dialogHandler); if(guard&&guardTarget)await guardTarget.unroute('**/*',guard).catch(()=>{});
      await session.close();}
  }
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href) await main(runWorkflow);
