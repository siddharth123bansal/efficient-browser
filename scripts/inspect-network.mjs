import { boundedCollector,safeUrl,requireThat } from './common.mjs';
export function networkCollector(page,c) {
  const cfg=c.network??{}, collected=boundedCollector(c.maxEvents);
  const method=cfg.method?.toUpperCase(), match=cfg.pathIncludes;
  requireThat(!match||typeof match==='string','invalid_network_filter');
  function selected(r,status){let u;try{u=new URL(r.url());}catch{return false;}
    return (!match||u.pathname.includes(match))&&(!method||r.method()===method)&&(!cfg.resourceType||r.resourceType()===cfg.resourceType)&&(!cfg.minStatus||status>=cfg.minStatus);}
  const response=r=>{if(selected(r.request(),r.status())&&(cfg.enabled===true||r.status()>=400)) collected.add({origin:safeUrl(r.url()),method:r.request().method(),status:r.status(),type:r.request().resourceType()});};
  const failed=r=>{if(selected(r,0))collected.add({origin:safeUrl(r.url()),method:r.method(),type:r.resourceType(),failed:true});};
  page.on('response',response);page.on('requestfailed',failed);
  return {result:()=>collected.result(),dispose(){page.off('response',response);page.off('requestfailed',failed);}};
}
