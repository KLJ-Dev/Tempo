import { E, I } from './dom.js';

export const menuStyles={tab:'TabMenu',side:'SideMenu',tree:'TreeMenu',tile:'TileMenu',dropdown:'DropDownMenu'};
export const menuStyle=value=>Object.hasOwn(menuStyles,value)?value:'tab';
export const menuItems=s=>Array.isArray(s?.items)?s.items.slice(0,30):[];
export function menuDraft(c,cards){
 return {style:menuStyle(c.standard.style),items:menuItems(c.standard).map(x=>({label:x.label??'',group:x.group??'',targetId:cards.find(t=>t!==c&&t.dataUid&&t.dataUid===x.targetUid)?.id??(x.targetUid?'missing':'')}))};
}
export function menuSettingsHTML(draft,c,cards,label){
 const style=menuStyle(draft.style),grouped=style==='tree'||style==='dropdown';
 const options=cards.filter(x=>x!==c);
 const rows=draft.items.map((x,i)=>'<div class="menuConfigItem"><div class="menuConfigHead"><strong>메뉴 '+(i+1)+'</strong><button type="button" data-act="menuUp" data-index="'+i+'" aria-label="위로 이동" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-act="menuDown" data-index="'+i+'" aria-label="아래로 이동" '+(i===draft.items.length-1?'disabled':'')+'>↓</button><button type="button" data-act="menuRemove" data-index="'+i+'" aria-label="메뉴 삭제">−</button></div><label>메뉴 이름<input data-menu-field="label" data-index="'+i+'" maxlength="60" value="'+E(x.label)+'"></label>'+(grouped?'<label>그룹 (선택)<input data-menu-field="group" data-index="'+i+'" maxlength="40" value="'+E(x.group)+'"></label>':'')+'<label>이동 대상<select data-menu-field="targetId" data-index="'+i+'"><option value="">선택</option>'+(x.targetId==='missing'?'<option value="missing" selected>대상 없음</option>':'')+options.map(t=>'<option value="'+E(t.id)+'" '+(x.targetId===t.id?'selected':'')+'>'+E(label(t))+'</option>').join('')+'</select></label></div>').join('');
 return '<label>표시 방식<select id="menuStyle">'+Object.entries(menuStyles).map(([k,v])=>'<option value="'+k+'" '+(style===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><div class="menuConfigItems">'+rows+'</div><button type="button" class="flat" data-act="menuAdd" '+(draft.items.length>=30?'disabled':'')+'>+ 메뉴 추가</button><small>메뉴를 누르면 같은 챕터의 대상 템플릿으로 이동합니다.</small>';
}
export function menuHTML(c,cards){
 const s=c.standard,style=menuStyle(s.style),items=menuItems(s);
 if(!items.length)return '<div class="menuEmpty">수정 설정에서 메뉴를 추가하세요.</div>';
 const button=(x,i)=>{const exists=cards.some(t=>t!==c&&t.dataUid&&t.dataUid===x.targetUid);return '<button type="button" class="menuLink" data-act="runMenu" data-index="'+i+'" '+(!exists?'aria-disabled="true" title="이동 대상 없음"':'')+'>'+(style==='tile'?I('grid',20):'')+'<span>'+E(x.label||'메뉴')+'</span>'+(style==='side'||style==='tree'?I('next',14):'')+'</button>'};
 let inner='';
 if(style==='tree'||style==='dropdown'){
  const groups=new Map();
  items.forEach((x,i)=>{const g=String(x.group??'').trim();if(!groups.has(g))groups.set(g,[]);groups.get(g).push([x,i]);});
  inner=[...groups].map(([g,entries])=>g?'<details '+(style==='tree'?'open':'')+'><summary>'+E(g)+'</summary><div class="menuChildren">'+entries.map(([x,i])=>button(x,i)).join('')+'</div></details>':entries.map(([x,i])=>button(x,i)).join('')).join('');
 }else inner=items.map(button).join('');
 return '<nav class="tempoMenu menu-'+style+'" aria-label="'+E(c.title||'메뉴')+'">'+inner+'</nav>';
}
export function menuDraftAction(draft,act,index){
 if(act==='menuAdd'&&draft.items.length<30)draft.items.push({label:'메뉴 '+(draft.items.length+1),group:'',targetId:''});
 else if(Number.isInteger(index)&&index>=0&&index<draft.items.length){
  if(act==='menuRemove')draft.items.splice(index,1);
  else if(act==='menuUp'&&index>0)[draft.items[index-1],draft.items[index]]=[draft.items[index],draft.items[index-1]];
  else if(act==='menuDown'&&index<draft.items.length-1)[draft.items[index+1],draft.items[index]]=[draft.items[index],draft.items[index+1]];
 }
}
