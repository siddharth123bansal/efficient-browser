import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

export const MODES = { economy: { maxOutputBytes: 4096, maxEvents: 8 }, standard: { maxOutputBytes: 8192, maxEvents: 20 }, deep: { maxOutputBytes: 16384, maxEvents: 60 } };
export class Failure extends Error {
  constructor(code, detail={}) { super(code); this.code=code; this.detail=detail; }
}
export function requireThat(ok, code, detail={}) { if (!ok) throw new Failure(code,detail); }
export const isLoopback = h => ['localhost','127.0.0.1','[::1]','::1'].includes(h);
export function httpUrl(raw, base) {
  let u;
  try { u=new URL(raw,base); } catch { throw new Failure('invalid_url'); }
  requireThat(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'unsafe_url');
  return u;
}
export const safeUrl = raw => { try { const u=new URL(raw); return u.origin; } catch {return '[invalid URL]';} };
export const safeMethod = m => ['GET','HEAD','OPTIONS'].includes(m.toUpperCase());
export function allowedUrl(raw, origin, approvedOrigins=[], base=origin) {
  const u=httpUrl(raw,base);
  requireThat([origin,...approvedOrigins].includes(u.origin),'origin_not_authorized',{actual:u.origin});
  return u;
}
export function authorizeWrite(url, config) {
  requireThat(isLoopback(url.hostname)||config.approvedRemoteWrites===true,'remote_write_not_approved',{actual:url.origin});
}
const secretPattern=/(authorization|bearer|cookie|password|passwd|secret|token|api[-_ ]?key|session[-_ ]?id|credential)/i;
export function safeLabel(v) {
  if(typeof v!=='string') return '[invalid label]';
  // Avoid echoing arbitrary content, URL paths, or interpolation of credentials.
  if(secretPattern.test(v) || !/^[\w .:/-]{1,100}$/.test(v) || /https?:\/\//i.test(v)) return '[redacted]';
  return v;
}
export const safeSelector = s => {
  if(!s || typeof s!=='object') return '[selector omitted]';
  for(const k of ['role','testId','label','css','text']) if(k in s) return k; // omit arbitrary selector values
  return '[selector omitted]';
};
export function envValue(name) {
  requireThat(typeof name==='string'&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(name),'invalid_env_name');
  requireThat(Object.hasOwn(process.env,name),'missing_environment_variable');
  return process.env[name];
}
export function valueOf(step) { return step.valueEnv!==undefined ? envValue(step.valueEnv) : (step.value??''); }
export function settings(config={}) {
  const mode=config.mode??'economy';
  requireThat(Object.hasOwn(MODES,mode),'invalid_mode');
  const maxOutputBytes=config.maxOutputBytes??MODES[mode].maxOutputBytes;
  const maxEvents=config.maxEvents??MODES[mode].maxEvents;
  requireThat(Number.isInteger(maxOutputBytes)&&maxOutputBytes>=512&&maxOutputBytes<=65536,'invalid_output_limit');
  requireThat(Number.isInteger(maxEvents)&&maxEvents>=1&&maxEvents<=200,'invalid_event_limit');
  const timeoutMs=config.timeoutMs??10000;
  requireThat(Number.isInteger(timeoutMs)&&timeoutMs>=100&&timeoutMs<=60000,'invalid_timeout');
  return {...config,mode,maxOutputBytes,maxEvents,timeoutMs};
}
export async function readConfig(file) {
  requireThat(typeof file==='string','usage_supply_json_workflow');
  const stat=await fs.stat(file);
  requireThat(stat.isFile()&&stat.size<=256*1024,'config_too_large');
  const config=JSON.parse(await fs.readFile(file,'utf8'));
  requireThat(config&&typeof config==='object'&&!Array.isArray(config),'invalid_config');
  return settings(config);
}
export function compact(result, max=4096) {
  let output=JSON.stringify(result);
  if(Buffer.byteLength(output)<=max) return output;
  const short={status:result.status,durationMs:result.durationMs,checksPassed:Object.values(result.checks??{}).filter(Boolean).length,errors:(result.errors??[]).slice(0,1),artifacts:(result.artifacts??[]).slice(0,1),truncated:true};
  output=JSON.stringify(short);
  if(Buffer.byteLength(output)<=max) return output;
  return JSON.stringify({status:result.status,durationMs:result.durationMs,truncated:true,errors:[{code:'output_limit',next:'Run fewer targeted checks.'}]});
}
export async function main(run) {
  const started=performance.now(); let c, result;
  try { c=await readConfig(process.argv[2]); result=await run(c); }
  catch(e) { result={status:'failed',checks:{},errors:[{code:e instanceof Failure?e.code:'execution_error',...(e instanceof Failure?e.detail:{}),next:'Check the selected configuration and rerun only the failing step.'}],artifacts:[]}; }
  result.durationMs=Math.round(performance.now()-started);
  console.log(compact(result,c?.maxOutputBytes));
  process.exitCode=result.status==='passed'?0:1;
}
export function named(value='default') { requireThat(/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value),'invalid_session_name'); return value; }
async function privateDir(dir) {
  // Refuse symlinked directories and always restrict private artifacts to this user's store.
  await fs.mkdir(dir,{recursive:true,mode:0o700});
  requireThat(!(await fs.lstat(dir)).isSymbolicLink(),'unsafe_private_directory');
  if(process.platform==='win32') {
    const line=execFileSync('whoami',['/user','/fo','csv','/nh'],{encoding:'utf8',windowsHide:true});
    const sid=line.match(/S-1-(?:\d+-)+\d+/)?.[0];
    requireThat(sid,'cannot_secure_windows_store');
    execFileSync('icacls',[dir,'/inheritance:r','/grant:r',`*${sid}:(OI)(CI)F`],{stdio:'ignore',windowsHide:true});
  } else { await fs.chmod(dir,0o700); const st=await fs.stat(dir); requireThat(st.uid===process.getuid(),'wrong_private_owner'); }
  return dir;
}
export async function privateStore() {
  const root=path.join(os.homedir(),'.efficient-browser');
  return privateDir(root);
}
export async function privateSubdir(name) { return privateDir(path.join(await privateStore(),named(name))); }
export async function artifactDir() { return privateDir(path.join(await privateSubdir('artifacts'),randomUUID())); }
export async function statePath(name) { return path.join(await privateSubdir('auth'),named(name)+'.state.json'); }
export async function saveState(context,name) {
  const file=await statePath(name);
  const tmp=file+'.'+randomUUID()+'.tmp';
  const state=await context.storageState({indexedDB:true});
  try { await fs.writeFile(tmp,JSON.stringify(state),{flag:'wx',mode:0o600}); await fs.rename(tmp,file); }
  finally { await fs.rm(tmp,{force:true}).catch(()=>{}); }
  return file;
}
export async function readState(name) {
  const file=await statePath(name);
  const st=await fs.lstat(file);
  requireThat(st.isFile()&&!st.isSymbolicLink(),'unsafe_state_file');
  if(process.platform!=='win32') requireThat((st.mode&0o077)===0&&st.uid===process.getuid(),'unsafe_state_permissions');
  return file;
}
export function boundedCollector(max) {
  const items=[]; let total=0;
  return {add(item){total++;if(items.length<max)items.push(item)}, result(){return {total,items,omitted:total-items.length}}};
}
