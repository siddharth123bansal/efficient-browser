import path from 'node:path';
import { locator } from './inspect-element.mjs';
import { requireThat,named } from './common.mjs';
export async function capture(page,dir,step) {
  requireThat(step.approvedCapture===true,'capture_requires_sensitive_artifact_approval');
  const file=path.join(dir,named(step.name??'screen')+'.png');
  const mask=(step.mask??[]).map(s=>locator(page,s));
  const options={path:file,mask,animations:'disabled'};
  if(step.selector)await locator(page,step.selector).screenshot(options);
  else await page.screenshot({...options,fullPage:false});
  return file;
}
