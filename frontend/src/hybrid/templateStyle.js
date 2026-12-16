import { E } from './dom.js';

const borderKinds = ['solid','dashed','dotted','double','none'];
const fonts = ['system-ui','Arial','serif','monospace'];
const sides = ['top','right','bottom','left'];
const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : fallback;
const bounded = (value, min, max, fallback) => value !== '' && value != null && Number.isFinite(Number(value)) ? Math.max(min,Math.min(max,Math.round(Number(value)))) : fallback;
export const sideMargin = value => bounded(value,0,30,10);

// Optional overrides preserve the original appearance of existing templates.
export function normalizeStyle(value = {}) {
  value=value??{};
  const s = {};
  if (typeof value.showTitle === 'boolean') s.showTitle = value.showTitle;
  if (value.border) {
    const b=value.border;
    s.border={color:hex(b.color,'#a0aab6'),kind:borderKinds.includes(b.kind)?b.kind:'solid',width:bounded(b.width,0,8,1),radius:bounded(b.radius,0,24,8),sides:sides.filter(side=>Array.isArray(b.sides)?b.sides.includes(side):true)};
  }
  if (value.background) s.background={color:hex(value.background.color,'#ffffff'),opacity:bounded(value.background.opacity,0,100,100)};
  if (value.font) s.font={family:fonts.includes(value.font.family)?value.font.family:'system-ui',size:bounded(value.font.size,10,40,14),color:hex(value.font.color,'#374151'),bold:value.font.bold===true};
  if (value.padding !== '' && value.padding != null) s.padding=bounded(value.padding,0,40,8);
  return s;
}

export function styleAttributes(value) {
  const s=normalizeStyle(value), css=[];
  if(s.border){
    for(const side of sides)css.push(`border-${side}:${s.border.sides.includes(side)?s.border.width:0}px ${s.border.kind} ${s.border.color}`);
    css.push(`border-radius:${s.border.radius}px`);
  }
  if(s.background)css.push(`background-color:${s.background.color}${Math.round(s.background.opacity*255/100).toString(16).padStart(2,'0')}`);
  if(s.font)css.push(`--common-font:${s.font.family}`,`--common-font-size:${s.font.size}px`,`--common-font-color:${s.font.color}`,`--common-font-weight:${s.font.bold?700:400}`);
  if(s.padding!==undefined)css.push(`--common-padding:${s.padding}px`);
  return {css:css.join(';'), classes:[s.font?'commonFont':'',s.padding!==undefined?'commonPadding':''].filter(Boolean).join(' ')};
}

const option = (v,label,selected) => `<option value="${E(v)}" ${v===selected?'selected':''}>${E(label)}</option>`;
const check=(id,label,checked)=>`<label class="styleCheck"><input type="checkbox" id="${id}" ${checked?'checked':''}>${label}</label>`;
const number=(id,label,min,max,value)=>`<label>${label}<input id="${id}" type="number" min="${min}" max="${max}" step="1" value="${value}"></label>`;
const color=(id,label,value)=>`<label>${label}<input id="${id}" type="color" value="${value}"></label>`;
const panel=(key,content)=>`<section class="stylePanel" data-style-panel="${key}" ${key==='basic'?'':'hidden'}>${content}</section>`;
const group=(key,label,active,content)=>`${check('style'+key,label,active)}<fieldset id="styleFields${key}" ${active?'':'disabled'}>${content}</fieldset>`;

export function propertiesHTML(c,name,specific=[]) {
  const s=normalizeStyle(c.commonStyle), b=s.border??{color:'#a0aab6',kind:'solid',width:1,radius:8,sides}, bg=s.background??{color:'#ffffff',opacity:100}, f=s.font??{family:'system-ui',size:14,color:'#374151',bold:false};
  const tabs=[['basic','기본'],['border','테두리'],['background','배경'],['font','글꼴'],['padding','여백']];
  const scopeTabs=[['common','공통 속성'],...specific.map(({key,label})=>[key,label])];
  const scopeNav=specific.length?`<div class="styleTabs propertyScopes" aria-label="속성 분류">${scopeTabs.map(([key,label])=>`<button class="flat" data-act="styleScope" data-scope="${E(key)}" aria-pressed="${key==='common'}">${E(label)}</button>`).join('')}</div>`:'';
  return scopeNav+'<section data-style-scope-panel="common">'+`<div class="styleTabs commonTabs" aria-label="템플릿 속성">${tabs.map(([key,label])=>`<button class="flat" data-act="styleTab" data-tab="${key}" aria-pressed="${key==='basic'}">${label}</button>`).join('')}</div>`+
    panel('basic',`<label>이름<input id="rename" maxlength="60" value="${E(name)}"></label><label>제목 표시<select id="styleTitle">${option('auto','기본값',s.showTitle===undefined?'auto':String(s.showTitle))}${option('true','표시',String(s.showTitle))}${option('false','숨김',String(s.showTitle))}</select></label>${check('sizeLock','크기 잠금',c.sizeLocked===true)}`)+
    panel('border',group('Border','테두리 직접 설정',!!s.border,`<div class="stylePair">${color('borderColor','선 색상',b.color)}<label>선 모양<select id="borderKind">${borderKinds.map((key,i)=>option(key,['실선','파선','점선','이중선','없음'][i],b.kind)).join('')}</select></label>${number('borderWidth','선 두께 (px)',0,8,b.width)}${number('borderRadius','모서리 (px)',0,24,b.radius)}</div><div class="styleSides">${sides.map((side,i)=>check('border-'+side,['위','오른쪽','아래','왼쪽'][i],b.sides.includes(side))).join('')}</div>`))+
    panel('background',group('Background','배경색 직접 설정',!!s.background,`<div class="stylePair">${color('backgroundColor','색상',bg.color)}${number('backgroundOpacity','불투명도 (%)',0,100,bg.opacity)}</div>`))+
    panel('font',group('Font','글꼴 직접 설정',!!s.font,`<div class="stylePair"><label>글꼴<select id="fontFamily">${fonts.map((font,i)=>option(font,['시스템 기본','Arial','명조 계열','고정폭'][i],f.family)).join('')}</select></label>${number('fontSize','크기 (px)',10,40,f.size)}${color('fontColor','글자 색상',f.color)}${check('fontBold','굵게',f.bold)}</div>`))+
    panel('padding',`<label>내부 여백 (px)<input type="number" id="stylePadding" min="0" max="40" step="1" value="${s.padding??''}" placeholder="기본값"></label>`)+
    '</section>'+specific.map(({key,html})=>`<section class="stylePanel" data-style-scope-panel="${E(key)}" hidden>${html}</section>`).join('');
}

export function readProperties(pop) {
  const el=id=>pop.querySelector('#'+id), val=id=>el(id)?.value, checked=id=>el(id)?.checked===true;
  return {sizeLocked:checked('sizeLock'),commonStyle:normalizeStyle({
    showTitle:val('styleTitle')==='auto'?undefined:val('styleTitle')==='true',
    border:checked('styleBorder')?{color:val('borderColor'),kind:val('borderKind'),width:val('borderWidth'),radius:val('borderRadius'),sides:sides.filter(side=>checked('border-'+side))}:undefined,
    background:checked('styleBackground')?{color:val('backgroundColor'),opacity:val('backgroundOpacity')}:undefined,
    font:checked('styleFont')?{family:val('fontFamily'),size:val('fontSize'),color:val('fontColor'),bold:checked('fontBold')}:undefined,
    padding:val('stylePadding')
  })};
}
