import { requireThat } from './common.mjs';
export function locator(page,selector) {
  requireThat(selector&&typeof selector==='object','missing_selector');
  let target=page;
  if(selector.frameCss){requireThat(typeof selector.frameCss==='string','invalid_frame_selector');target=page.frameLocator(selector.frameCss);}
  const kinds=['role','testId','label','css','text'].filter(k=>selector[k]!==undefined);
  requireThat(kinds.length===1,'select_exactly_one_locator');
  const k=kinds[0];requireThat(typeof selector[k]==='string'&&selector[k].length>0&&selector[k].length<=512,'invalid_selector');
  return k==='role'?target.getByRole(selector.role,{...(selector.name===undefined?{}:{name:selector.name,exact:true})}):k==='testId'?target.getByTestId(selector.testId):k==='label'?target.getByLabel(selector.label,{exact:true}):k==='text'?target.getByText(selector.text,{exact:true}):target.locator(selector.css);
}
