import { E } from './dom.js';

const borderKinds = ['solid','dashed','dotted','double','none'];
const fonts = ['system-ui','Arial','serif','monospace'];
const sides = ['top','right','bottom','left'];
const innerSides = ['horizontal','vertical'];
const allSides = [...sides,...innerSides];
const sideNames = {top:'위쪽',right:'오른쪽',bottom:'아래쪽',left:'왼쪽',horizontal:'안쪽 가로선',vertical:'안쪽 세로선'};
const lineChoices = [['solid',1,'가는 실선'],['dotted',1,'점선'],['dashed',1,'파선'],['solid',2,'중간 실선'],['dashed',2,'굵은 파선'],['solid',3,'굵은 실선'],['double',3,'이중선'],['solid',4,'매우 굵은 실선']];

const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;
const bounded = (value, min, max, fallback) => value !== '' && value != null && Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Math.round(Number(value)))) : fallback;
const normalizeLine = (line, fallback) => ({
  color:hex(line?.color,fallback.color),
  kind:borderKinds.includes(line?.kind)?line.kind:fallback.kind,
  width:bounded(line?.width,0,8,fallback.width)
});
const lineCSS = line => line.width+'px '+line.kind+' '+line.color;
const enabled = line => !!line && line.width>0 && line.kind!=='none';
export function resolveBorderLines(b,table=false) {
  const lines={};
  for(const side of sides) lines[side]=b.edges?.[side]??{color:b.color,kind:b.kind,width:b.sides.includes(side)?b.width:0};
  if(table) for(const side of innerSides) if(b.edges?.[side])lines[side]=b.edges[side];
  return lines;
}
export function toggleBorderLine(lines,side,brush) {
  if(!allSides.includes(side))return lines;
  const previous=lines[side];
  const same=enabled(previous)&&previous.color===brush.color&&previous.kind===brush.kind&&previous.width===brush.width;
  return {...lines,[side]:same?{...brush,width:0}:brush};
}
export const sideMargin = value => bounded(value,0,30,10);

// Optional overrides preserve the original appearance of existing templates.
export function normalizeStyle(value = {}) {
  value=value??{};
  const s = {};
  if (typeof value.showTitle === 'boolean') s.showTitle = value.showTitle;
  if (value.border) {
    const b=value.border;
    s.border={color:hex(b.color,'#a0aab6'),kind:borderKinds.includes(b.kind)?b.kind:'solid',width:bounded(b.width,0,8,1),radius:bounded(b.radius,0,24,8),sides:sides.filter(side=>Array.isArray(b.sides)?b.sides.includes(side):true)};
    if(b.edges&&typeof b.edges==='object'){
      s.border.edges={};
      for(const side of allSides) if(b.edges[side]&&typeof b.edges[side]==='object')s.border.edges[side]=normalizeLine(b.edges[side],s.border);
    }
  }
  if (value.background) s.background={color:hex(value.background.color,'#ffffff'),opacity:bounded(value.background.opacity,0,100,100)};
  if (value.font) s.font={family:fonts.includes(value.font.family)?value.font.family:'system-ui',size:bounded(value.font.size,10,40,14),color:hex(value.font.color,'#374151'),bold:value.font.bold===true};
  if (value.padding !== '' && value.padding != null) s.padding=bounded(value.padding,0,40,8);
  return s;
}

export function styleAttributes(value) {
  const s=normalizeStyle(value), css=[];
  if(s.border){
    const lines=resolveBorderLines(s.border,true);
    for(const side of sides)css.push(`border-${side}:${lineCSS(lines[side])}`);
    for(const side of innerSides)if(lines[side])css.push(`--template-border-${side}:${lineCSS(lines[side])}`);
    css.push(`border-radius:${s.border.radius}px`);
  }
  if(s.background)css.push(`background-color:${s.background.color}${Math.round(s.background.opacity*255/100).toString(16).padStart(2,'0')}`);
  if(s.font)css.push(`--common-font:${s.font.family}`,`--common-font-size:${s.font.size}px`,`--common-font-color:${s.font.color}`,`--common-font-weight:${s.font.bold?700:400}`);
  if(s.padding!==undefined)css.push(`--common-padding:${s.padding}px`);
  return {css:css.join(';'), classes:[s.font?'commonFont':'',s.padding!==undefined?'commonPadding':'',s.border?.edges?.horizontal?'customInnerHorizontal':'',s.border?.edges?.vertical?'customInnerVertical':''].filter(Boolean).join(' ')};
}

const option = (v,label,selected) => `<option value="${E(v)}" ${v===selected?'selected':''}>${E(label)}</option>`;
const check=(id,label,checked)=>`<label class="styleCheck"><input type="checkbox" id="${id}" ${checked?'checked':''}>${label}</label>`;
const number=(id,label,min,max,value)=>`<label>${label}<input id="${id}" type="number" min="${min}" max="${max}" step="1" value="${value}"></label>`;
const color=(id,label,value)=>`<label>${label}<input id="${id}" type="color" value="${value}"></label>`;
const panel=(key,content)=>`<section class="stylePanel" data-style-panel="${key}" ${key==='basic'?'':'hidden'}>${content}</section>`;
const group=(key,label,active,content)=>`${check('style'+key,label,active)}<fieldset id="styleFields${key}" ${active?'':'disabled'}>${content}</fieldset>`;

// Explicit SVG geometry avoids zero-width CSS-only line samples in compact popovers.
function lineSample(kind,width) {
  const dash=kind==='dashed'? '7 4':kind==='dotted'?'1 4':'none';
  const line=(y,w)=>`<line x1="4" x2="108" y1="${y}" y2="${y}" stroke="currentColor" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="${kind==='dotted'?'round':'butt'}" vector-effect="non-scaling-stroke"/>`;
  return `<svg class="borderLineSample" viewBox="0 0 112 18" width="112" height="18" preserveAspectRatio="none" aria-hidden="true" focusable="false">${kind==='double'?line(6,1)+line(12,1):line(9,width)}</svg>`;
}

// The preview and direction buttons share one draft; changing the brush alone never overwrites a line.
function borderEditor(b,table) {
  const lines=resolveBorderLines(b,table);
  const available=table?allSides:sides;
  const presets=[['none','없음'],['outline','윤곽선'],...(table?[['inside','안쪽']]:[])];
  const direction=side=>`<button type="button" class="borderDirection" data-border-side="${side}" aria-label="${sideNames[side]} 테두리" title="${sideNames[side]}" aria-pressed="${enabled(lines[side])}" ><span class="borderGlyph glyph-${side}"></span></button>`;
  const preview=side=>`<button type="button" class="borderPreviewHit hit-${side}" data-border-side="${side}" aria-label="${sideNames[side]} 미리보기" aria-pressed="${enabled(lines[side])}" style="--preview-line:${enabled(lines[side])?lineCSS(lines[side]):'1px dashed #d0d7de'}"></button>`;
  return `<div class="borderEditor" data-table="${table}">
    <input type="hidden" id="borderDraft" value="${E(JSON.stringify(lines))}">
    <input type="hidden" id="borderKind" value="${b.kind==='none'?'solid':b.kind}">
    <div class="borderBrush"><strong>선</strong><div class="borderStyles" aria-label="선 스타일">${lineChoices.map(([kind,width,label])=>`<button type="button" data-border-brush="${kind}" data-width="${width}" title="${label}" aria-label="${label}" aria-pressed="${b.kind===kind&&b.width===width}">${lineSample(kind,width)}</button>`).join('')}</div>
    ${color('borderColor','색상',b.color)}
    ${number('borderWidth','두께 (px)',1,8,Math.max(1,b.width))}
    ${number('borderRadius','모서리 (px)',0,24,b.radius)}</div>
    <div class="borderArea"><strong>테두리</strong><div class="borderPresets">${presets.map(([key,label])=>`<button type="button" data-border-preset="${key}"><span class="borderGlyph glyph-${key}"></span><small>${label}</small></button>`).join('')}</div>
    <div class="borderPreviewGrid"><div class="borderVerticalTools">${direction('top')}${table?direction('horizontal'):''}${direction('bottom')}</div>
      <div class="borderPreview ${table?'isTable':''}"><span class="borderPreviewText">${table?'텍스트　　텍스트':'텍스트'}</span>${available.map(preview).join('')}</div>
      <div class="borderHorizontalTools">${direction('left')}${table?direction('vertical'):''}${direction('right')}</div>
    </div></div></div>`;
}
export function updateBorderEditor(pop,event) {
  const target=event.target.closest('[data-border-brush],[data-border-side],[data-border-preset]');
  if(!target||target.disabled||!pop.contains(target))return;
  const el=id=>pop.querySelector('#'+id);
  const draft=el('borderDraft');
  if(!draft)return;
  if(target.dataset.borderBrush){
    el('borderKind').value=target.dataset.borderBrush;
    el('borderWidth').value=target.dataset.width;
    for(const button of pop.querySelectorAll('[data-border-brush]'))button.setAttribute('aria-pressed',String(button===target));
    return;
  }
  const brush=normalizeLine({color:el('borderColor').value,kind:el('borderKind').value,width:el('borderWidth').value},{color:'#a0aab6',kind:'solid',width:1});
  let lines=JSON.parse(draft.value);
  if(target.dataset.borderSide)lines=toggleBorderLine(lines,target.dataset.borderSide,brush);
  else {
    const preset=target.dataset.borderPreset;
    const table=target.closest('.borderEditor').dataset.table==='true';
    const selected=preset==='none'?(table?allSides:sides):preset==='outline'?sides:table?innerSides:[];
    for(const side of selected)lines[side]=preset==='none'?{...brush,width:0}:brush;
  }
  draft.value=JSON.stringify(lines);
  for(const button of pop.querySelectorAll('[data-border-side]')){
    const line=lines[button.dataset.borderSide];
    button.setAttribute('aria-pressed',String(enabled(line)));
    if(button.classList.contains('borderPreviewHit'))button.style.setProperty('--preview-line',enabled(line)?lineCSS(line):'1px dashed #d0d7de');
  }
}

export function propertiesHTML(c,name,specific=[]) {
  const s=normalizeStyle(c.commonStyle), b=s.border??{color:'#a0aab6',kind:'solid',width:1,radius:8,sides}, bg=s.background??{color:'#ffffff',opacity:100}, f=s.font??{family:'system-ui',size:14,color:'#374151',bold:false};
  const tabs=[['basic','기본'],['border','테두리'],['background','배경'],['font','글꼴'],['padding','여백'],...specific.map(({key,label})=>[key,label])];
  return `<div class="styleTabs" aria-label="템플릿 속성">${tabs.map(([key,label])=>`<button class="flat" data-act="styleTab" data-tab="${E(key)}" aria-pressed="${key==='basic'}">${E(label)}</button>`).join('')}</div>`+
    panel('basic',`<label>이름<input id="rename" maxlength="60" value="${E(name)}"></label><label>제목 표시<select id="styleTitle">${option('auto','기본값',s.showTitle===undefined?'auto':String(s.showTitle))}${option('true','표시',String(s.showTitle))}${option('false','숨김',String(s.showTitle))}</select></label>${check('sizeLock','크기 잠금',c.sizeLocked===true)}`)+
    panel('border',group('Border','테두리 직접 설정',!!s.border,borderEditor(b,c.kind==='databox')))+
    panel('background',group('Background','배경색 직접 설정',!!s.background,`<div class="stylePair">${color('backgroundColor','색상',bg.color)}${number('backgroundOpacity','불투명도 (%)',0,100,bg.opacity)}</div>`))+
    panel('font',group('Font','글꼴 직접 설정',!!s.font,`<div class="stylePair"><label>글꼴<select id="fontFamily">${fonts.map((font,i)=>option(font,['시스템 기본','Arial','명조 계열','고정폭'][i],f.family)).join('')}</select></label>${number('fontSize','크기 (px)',10,40,f.size)}${color('fontColor','글자 색상',f.color)}${check('fontBold','굵게',f.bold)}</div>`))+
    panel('padding',`<label>내부 여백 (px)<input type="number" id="stylePadding" min="0" max="40" step="1" value="${s.padding??''}" placeholder="기본값"></label>`)+
    specific.map(({key,html})=>panel(E(key),html)).join('');
}

export function readProperties(pop) {
  const el=id=>pop.querySelector('#'+id), val=id=>el(id)?.value, checked=id=>el(id)?.checked===true;
  return {sizeLocked:checked('sizeLock'),commonStyle:normalizeStyle({
    showTitle:val('styleTitle')==='auto'?undefined:val('styleTitle')==='true',
    border:checked('styleBorder')?{color:val('borderColor'),kind:val('borderKind'),width:val('borderWidth'),radius:val('borderRadius'),sides:sides.filter(side=>enabled(JSON.parse(val('borderDraft'))[side])),edges:JSON.parse(val('borderDraft'))}:undefined,
    background:checked('styleBackground')?{color:val('backgroundColor'),opacity:val('backgroundOpacity')}:undefined,
    font:checked('styleFont')?{family:val('fontFamily'),size:val('fontSize'),color:val('fontColor'),bold:checked('fontBold')}:undefined,
    padding:val('stylePadding')
  })};
}
