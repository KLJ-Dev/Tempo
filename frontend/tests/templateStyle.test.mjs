import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStyle, styleAttributes, sideMargin, propertiesHTML, resolveBorderLines, toggleBorderLine, updateBorderEditor } from '../src/hybrid/templateStyle.js';
import { resizeRect, planResize, planInsertion, canPlace, planContentGrowth } from '../src/hybrid/templateCanvas.js';

test('기존 스타일 유지 및 공통 속성 입력값 검증',()=>{
  assert.deepEqual(normalizeStyle(),{});
  assert.deepEqual(styleAttributes(),{css:'',classes:''});
  const s=normalizeStyle({showTitle:false,border:{kind:'invalid',color:'red;visibility:hidden',width:99,radius:-1,sides:['top','left','invalid']},background:{color:'#112233',opacity:50},font:{family:'invalid',size:2,color:'#123456',bold:true},padding:0});
  assert.deepEqual(s.border,{kind:'solid',color:'#a0aab6',width:8,radius:0,sides:['top','left']});
  assert.equal(s.font.family,'system-ui');
  assert.equal(s.font.size,10);
  const {css,classes}=styleAttributes(s);
  assert.match(css,/border-right:0px solid/);
  assert.match(css,/background-color:#11223380/);
  assert.match(css,/--common-padding:0px/);
  assert.equal(classes,'commonFont commonPadding');
  assert.equal(sideMargin(undefined),10);
  assert.equal(sideMargin(0),0);
  assert.equal(sideMargin(100),30);
});
test('크기 잠금은 직접 리사이즈와 측면 끼우기 폭 변경을 막고 이동을 허용',()=>{
  const a={id:'a',kind:'databox',sizeLocked:true,placement:{x:0,y:0,w:8,h:30}},b={id:'b',kind:'calendar',placement:{x:10,y:0,w:10,h:30}};
  assert.deepEqual(resizeRect(a,a.placement,'se',2,2),a.placement);
  assert.equal(planResize([a,b],a,{...a.placement,w:9}),null);
  const plan=planInsertion([a,b],a,{...a.placement,x:10},{x:10,y:15});
  assert.ok(plan);
  assert.equal(plan.positions.get('a').w,8);
  assert.equal(plan.positions.get('b').w,10);
  const reversed=planInsertion([a,b],b,{...b.placement,x:0},{x:0,y:15});
  assert.ok(reversed);
  assert.equal(reversed.positions.get('a').w,8);
  assert.equal(reversed.positions.get('b').w,10);
  const placed=[a,b].map(c=>({...c,placement:reversed.positions.get(c.id)}));
  assert.ok(placed.every(c=>canPlace(placed,c,c.placement)));
});

test('공통 속성 분류와 해당 템플릿 기능을 동일 레벨의 독립 탭에 표시한다',()=>{
  const html=propertiesHTML({kind:'databox'},'DataBox',[
    {key:'columns',label:'열 구조',html:'<input id="columnLock">'},
    {key:'connection',label:'데이터 연결',html:'<div id="connectionSettings"></div>'}
  ]);
  assert.match(html,/data-tab="basic" aria-pressed="true">기본/);
  assert.match(html,/data-tab="border" aria-pressed="false">테두리/);
  assert.match(html,/data-tab="padding" aria-pressed="false">여백/);
  assert.match(html,/data-tab="columns" aria-pressed="false">열 구조/);
  assert.match(html,/data-tab="connection" aria-pressed="false">데이터 연결/);
  assert.match(html,/data-style-panel="connection" hidden>/);
  assert.match(html,/data-style-panel="basic" >/);
  assert.doesNotMatch(html,/날짜 메모|전용 설정|공통 속성/);
  assert.doesNotMatch(propertiesHTML({kind:'timer'},'Timer'),/data-tab="connection"/);
});


test('기존 테두리에서 방향별 선으로 전환하여 독립 스타일 및 내부선을 저장한다',()=>{
  const b=normalizeStyle({border:{kind:'dashed',color:'#112233',width:2,sides:['top','right']}}).border;
  const old=resolveBorderLines(b,true);
  assert.deepEqual(old.top,{kind:'dashed',color:'#112233',width:2});
  assert.equal(old.left.width,0);
  assert.equal(old.horizontal,undefined);
  let lines=toggleBorderLine(old,'left',{kind:'solid',width:3,color:'#123456'});
  lines=toggleBorderLine(lines,'horizontal',{kind:'dotted',width:1,color:'#654321'});
  const {css,classes}=styleAttributes({border:{...b,edges:lines}});
  assert.match(css,/border-top:2px dashed #112233/);
  assert.match(css,/border-left:3px solid #123456/);
  assert.match(css,/--template-border-horizontal:1px dotted #654321/);
  assert.match(classes,/customInnerHorizontal/);
  assert.equal(toggleBorderLine(lines,'left',lines.left).left.width,0);
  assert.equal(lines.left.width,3);
});

test('DataBox를 포함한 모든 템플릿의 테두리 설정은 외곽선만 표시한다',()=>{
  for(const kind of ['markdown','databox','calendar','textbox','image','chart']){
    const html=propertiesHTML({kind},'템플릿');
    assert.doesNotMatch(html,/data-border-preset="inside"|data-border-side="(?:horizontal|vertical)"/);
    assert.equal((html.match(/class="borderDirection"/g)||[]).length,4);
    assert.equal((html.match(/class="borderPreviewHit /g)||[]).length,4);
    assert.equal((html.match(/data-border-preset=/g)||[]).length,2);
  }
});

test('외곽선 프리셋 변경 시 기존 DataBox 내부선 서식은 보존한다',()=>{
  const old=normalizeStyle({border:{edges:{horizontal:{kind:'dotted',color:'#123456',width:2},vertical:{kind:'solid',color:'#654321',width:1}}}}).border;
  const lines=resolveBorderLines(old,true);
  const elements={borderDraft:{value:JSON.stringify(lines)},borderColor:{value:'#24292f'},borderKind:{value:'solid'},borderWidth:{value:'1'}};
  const pop={contains:()=>true,querySelector:key=>elements[key.slice(1)],querySelectorAll:()=>[]};
  for(const preset of ['none','outline']){
    updateBorderEditor(pop,{target:{closest:()=>({dataset:{borderPreset:preset}})}});
    const next=JSON.parse(elements.borderDraft.value);
    assert.deepEqual(next.horizontal,lines.horizontal);
    assert.deepEqual(next.vertical,lines.vertical);
    assert.equal(next.top.width,preset==='none'?0:1);
  }
});

test('선 스타일 견본은 크기가 명시된 SVG로 실선·파선·점선·이중선을 구분한다',()=>{
  const html=propertiesHTML({kind:'markdown'},'텍스트');
  assert.equal((html.match(/class="borderLineSample"/g)||[]).length,8);
  assert.match(html,/viewBox="0 0 112 18" width="112" height="18"/);
  assert.match(html,/stroke-dasharray="7 4"/);
  assert.match(html,/stroke-dasharray="1 4"/);
  assert.match(html,/data-border-brush="double"[^>]*><svg[^>]*><line[^>]*y1="6"[^>]*\/><line[^>]*y1="12"/);
});


test('캔버스 템플릿의 스크롤바만 숨기고 overflow는 변경하지 않는다',async()=>{
  const {readFileSync}=await import('node:fs');
  const css=readFileSync(new URL('../src/hybrid/flow.css',import.meta.url),'utf8');
  const rule=css.split('/* Hide only template scroll indicators')[1].split('/* Intrinsic height measurement')[0];
  assert.match(rule,/#paper \.canvasItem > \.widget,\s*#paper \.canvasItem > \.widget \*\s*\{\s*scrollbar-width: none/);
  assert.match(rule,/#paper \.canvasItem > \.widget::\-webkit-scrollbar,\s*#paper \.canvasItem > \.widget \*::\-webkit-scrollbar\s*\{\s*display: none/);
  assert.doesNotMatch(rule,/overflow\s*:|#pop|#rail/);
  assert.match(css,/\.plainBlock \.blockBody\{[^}]*overflow:auto/);
});


test('내용 높이에 맞춰 최소 단위로 성장하고 아래의 충돌 템플릿만 이동한다',()=>{
 const cards=[
  {id:'a',kind:'markdown',placement:{x:0,y:0,w:12,h:12}},
  {id:'b',kind:'markdown',placement:{x:0,y:12,w:12,h:14}},
  {id:'c',kind:'databox',placement:{x:12,y:0,w:12,h:50}}
 ];
 const result=planContentGrowth(cards,new Map([['a',69],['b',12],['c',50]]));
 assert.deepEqual(result.get('a'),{x:0,y:0,w:12,h:19});
 assert.deepEqual(result.get('b'),{x:0,y:19,w:12,h:14});
 assert.equal(result.has('c'),false);
 assert.equal(cards[0].placement.h,12);
 const next=cards.map(c=>({...c,placement:result.get(c.id)??c.placement}));
 assert.ok(next.every(c=>canPlace(next,c,c.placement)));
 assert.equal(planContentGrowth(next,new Map([['a',69],['b',12]])).size,0);
});
test('자동 성장에서 잠긴 템플릿과 더 큰 수동 높이는 유지한다',()=>{
 const cards=[
  {id:'a',kind:'databox',sizeLocked:true,placement:{x:0,y:0,w:12,h:20}},
  {id:'b',kind:'markdown',placement:{x:12,y:0,w:12,h:40}}
 ];
 assert.equal(planContentGrowth(cards,new Map([['a',900],['b',10]])).size,0);
});
