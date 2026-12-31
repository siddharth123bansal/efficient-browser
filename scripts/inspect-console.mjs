import { boundedCollector,safeUrl } from './common.mjs';
export function consoleCollector(page,c) {
  const col=boundedCollector(c.maxEvents);
  // Do not echo raw console text; potentially contains credentials or prompt injections.
  const consoleFn=m=>{if(['error','warning'].includes(m.type()))col.add({level:m.type(),origin:safeUrl(m.location().url),line:m.location().lineNumber});};
  const pageError=()=>col.add({level:'uncaught_error'});
  page.on('console',consoleFn);page.on('pageerror',pageError);
  return {result:()=>col.result(),dispose(){page.off('console',consoleFn);page.off('pageerror',pageError);}};
}
