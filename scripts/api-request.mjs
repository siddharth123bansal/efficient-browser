import { pathToFileURL } from 'node:url';
import { main,requireThat,httpUrl,allowedUrl,authorizeWrite,safeMethod,envValue,safeLabel,Failure,settings } from './common.mjs';
export function lookup(data,field) {
  requireThat(typeof field==='string'&&field.length<200,'invalid_field');
  return field.split('.').reduce((v,k)=>v!=null&&Object.hasOwn(v,k)?v[k]:undefined,data);
}
export async function limitedBody(res, limit) {
  if(!res.body) return {text:'',bytes:0};
  let bytes=0; const reader=res.body.getReader(); const chunks=[];
  try { while(true) { const {done,value}=await reader.read(); if(done) break; bytes+=value.byteLength; if(bytes>limit) {await reader.cancel();throw new Failure('response_limit_exceeded',{expected:'response within byte limit'});} chunks.push(Buffer.from(value)); } }
  finally {reader.releaseLock();}
  return {text:Buffer.concat(chunks).toString('utf8'),bytes};
}
export async function runApi(config, fetcher=fetch) {
  const c=settings(config), u=httpUrl(c.url), method=(c.method??'GET').toUpperCase();
  requireThat(/^[A-Z]+$/.test(method),'invalid_method');
  if(!safeMethod(method)) authorizeWrite(u,c);
  const headers=new Headers(c.headers??{});
  for(const k of headers.keys()) requireThat(!/authorization|cookie|token|secret|key/i.test(k),'sensitive_header_must_use_env');
  for(const [header,name] of Object.entries(c.headersEnv??{})) headers.set(header,envValue(name));
  let body;
  if(c.body!==undefined){headers.set('content-type','application/json');body=JSON.stringify(c.body);}
  const res=await fetcher(u,{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(c.timeoutMs)});
  const expected=c.expectStatus??200; const checks={status:res.status===expected};
  const errors=[];
  if(!checks.status) errors.push({code:'unexpected_http_status',step:'api',expected,actual:res.status,next:'Inspect the endpoint or authentication configuration.'});
  const fields=c.expectJson??{};
  requireThat(Object.keys(fields).length<=50,'too_many_checks');
  const graphql=c.graphql===true;
  let responseBytes;
  if(Object.keys(fields).length||graphql){
    const limit=c.maxBodyBytes??1024*1024;
    requireThat(Number.isInteger(limit)&&limit>0&&limit<=8*1024*1024,'invalid_body_limit');
    const bounded=await limitedBody(res,limit);responseBytes=bounded.bytes;
    let data;try {data=JSON.parse(bounded.text);}catch{throw new Failure('invalid_json_response');}
    if(graphql){checks.graphqlNoErrors=Array.isArray(data.errors)?data.errors.length===0:!data.errors;if(!checks.graphqlNoErrors)errors.push({code:'graphql_errors',next:'Inspect only the relevant GraphQL error locally.'});}
    for(const [field,want] of Object.entries(fields)){
      const ok=JSON.stringify(lookup(data,field))===JSON.stringify(want);checks['field'+(Object.keys(checks).length)]=ok;
      if(!ok)errors.push({code:'json_assertion_failed',field:safeLabel(field),expected:'configured JSON value',actual:'different or missing',next:'Inspect that field locally; redact sensitive values.'});
    }
  } else if(res.body) await res.body.cancel();
  return {status:errors.length?'failed':'passed',checks,errors:errors.slice(0,c.maxEvents),artifacts:[],httpStatus:res.status,...(responseBytes===undefined?{}:{responseBytes})};
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href) await main(runApi);
