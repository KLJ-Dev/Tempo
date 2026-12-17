import { E } from './dom.js';
export const clampWidth = v => Math.min(600, Math.max(60, Math.round(Number(v) || 120)));
export function columnDesign(c,key) {
  const s=(c.connection ? c.linkColumnDesign?.[c.connection.sourceUid]?.[key] : c.columnDesign?.[key]) ?? {};
  return {width:Number.isFinite(s.width)?clampWidth(s.width):null,align:['left','center','right'].includes(s.align)?s.align:(!c.connection&&key==='col:1'?'center':'left'),wrap:s.wrap===true};
}
export function setColumnDesign(c,key,s) {
  const map=c.connection ? ((c.linkColumnDesign??={})[c.connection.sourceUid]??={}) : (c.columnDesign??={});
  if(s===null)delete map[key];else map[key]={width:clampWidth(s.width),align:['left','center','right'].includes(s.align)?s.align:'left',wrap:s.wrap===true};
}
export function columnHeader(key,content,editing) {
  return '<div class="dbColumnHead" data-db-col="'+E(key)+'">'+content+(editing?'<button type="button" class="dbColMenu" data-act="columnSettings" data-db-key="'+E(key)+'" aria-label="열 상세 설정" title="열 상세 설정">⋯</button><button type="button" class="dbColHandle" data-db-resize="'+E(key)+'" aria-label="열 너비 조절 (좌우 방향키 또는 드래그)" title="열 너비 조절"></button>':'')+'</div>';
}
export const cellAttrs=(key,s)=>'data-db-col="'+E(key)+'" class="dbValue'+(s.wrap?' dbWrap':'')+'" style="text-align:'+s.align+'"';
export function hybridTracks(c,columns,editing,overrideKey='',overrideWidth=0) {
  const widths=columns.map((_,i)=>{const key='col:'+i, w=key===overrideKey?overrideWidth:columnDesign(c,key).width;return w?w+'px':i===0?'minmax(80px,1fr)':i===1?'65px':'minmax(100px,1fr)'});
  const min=(c.hideCompletion?0:26)+columns.reduce((n,_,i)=>n+((overrideKey==='col:'+i?overrideWidth:columnDesign(c,'col:'+i).width)??(i===0?80:i===1?65:100)),0)+(editing?30:0)+16;
  return {tracks:[c.hideCompletion?'0px':'26px',...widths,...(editing?['30px']:[])].join(' '),min};
}
export function fitWidth(name,values,measure) {
  let max=0;for(const value of [name,...values])for(const line of String(value??'').split('\n'))max=Math.max(max,measure(line));return clampWidth(Math.ceil(max+34));
}
export function designForm(name,s,width) {
  return '<label>열 이름<input id="dbColumnName" maxlength="80" value="'+E(name)+'"></label><label>열 너비 (px)<input type="number" min="60" max="600" step="1" id="dbColumnWidth" value="'+clampWidth(width)+'"></label><button class="flat" data-act="columnFit">내용에 맞춰 너비 조절</button><label>텍스트 정렬<select id="dbColumnAlign">'+['left','center','right'].map((v,i)=>'<option value="'+v+'" '+(s.align===v?'selected':'')+'>'+['왼쪽','가운데','오른쪽'][i]+'</option>').join('')+'</select></label><label class="dbWrapOption"><input type="checkbox" id="dbColumnWrap" '+(s.wrap?'checked':'')+'> 자동 줄바꿈</label><button class="flat" data-act="columnReset">기본값 복원</button><div class="popRow"><button class="btn primary" data-act="columnApply">적용</button></div>';
}
