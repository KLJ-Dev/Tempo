import { E } from './dom.js';

const groups = [
  ['표정', '😀 smile 웃음|😃 happy 행복|😄 grin 미소|😁 grin 웃음|😆 laugh 웃음|😅 sweat 웃음|😂 joy 눈물 웃음|🙂 smile 미소|😊 blush 미소|😍 heart_eyes 사랑|🥰 love 사랑|🤔 thinking 생각|😎 sunglasses 멋짐|🥳 party 축하|😴 sleep 수면|😭 cry 울음|😇 angel 천사|😡 angry 화남|😢 sad 슬픔|😮 surprise 놀람|🙄 eyes 눈|🤩 star_struck 별|🤗 hug 포옹|😱 scream 놀람'],
  ['사람', '👍 thumbs_up 좋아요|👎 thumbs_down 싫어요|👏 clap 박수|🙌 raised_hands 만세|🙏 pray 기도 감사|👌 ok 좋아|✌️ peace 평화|🤝 handshake 악수|👋 wave 인사|💪 muscle 운동|👀 eyes 눈|🧑‍💻 developer 개발자|🏃 run 달리기|🚶 walk 걷기|🧘 meditation 명상'],
  ['일상', '📅 calendar 일정 달력|🗓️ spiral_calendar 달력 날짜|📆 date 날짜|📝 memo 메모 기록|📚 books 책 학습|📖 book 책 독서|💻 computer 컴퓨터 개발|📌 pin 핀 고정|📎 paperclip 첨부|✏️ pencil 연필|📋 clipboard 체크리스트|⏰ alarm 시계|⌛ hourglass 시간|💡 bulb 아이디어|🔑 key 열쇠|🏠 home 집|💰 money 돈|💳 card 카드|📷 camera 사진|🎵 music 음악|🎁 gift 선물|🛒 shopping 쇼핑'],
  ['활동', '⚽ soccer 축구|🏀 basketball 농구|🏋️ weightlifting 운동|🚀 rocket 로켓|🎯 target 목표|🏆 trophy 트로피|🎉 tada 축하|🎮 game 게임|🚗 car 자동차|✈️ airplane 비행기|🚆 train 기차|🚲 bike 자전거|🏖️ beach 해변|⛰️ mountain 산'],
  ['자연·음식', '🐶 dog 강아지|🐱 cat 고양이|🐰 rabbit 토끼|🌱 seedling 새싹|🌸 flower 꽃|🌳 tree 나무|☀️ sun 햇빛|🌙 moon 달|⭐ star 별|🌈 rainbow 무지개|☁️ cloud 구름|🌧️ rain 비|🍎 apple 사과|🍔 burger 햄버거|🍕 pizza 피자|☕ coffee 커피|🍵 tea 차|🍚 rice 밥|🥗 salad 샐러드'],
  ['기호', '❤️ heart 하트 사랑|💙 blue_heart 파랑 하트|💚 green_heart 초록 하트|💛 yellow_heart 노랑 하트|💜 purple_heart 보라 하트|🔥 fire 불|✨ sparkles 반짝|✅ check 완료 체크|❌ cross 취소|⚠️ warning 경고|❗ exclamation 중요|❓ question 질문|💯 hundred 백점|🔴 red_circle 빨강|🟡 yellow_circle 노랑|🟢 green_circle 초록|🔵 blue_circle 파랑|➕ plus 추가|➡️ right_arrow 오른쪽|🔔 bell 알림|🔒 lock 잠금|♻️ recycle 재활용'],
];
export const emojis = groups.flatMap(([category, entries]) => entries.split('|').map(entry => {
  const [emoji, ...words] = entry.split(' ');
  return { emoji, name: words[0], words: words.join(' '), category };
}));
export function searchEmojis(query = '', category = '') {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return emojis.filter(e => (!category || e.category === category) && words.every(w => (e.words + ' ' + e.emoji).includes(w)));
}
export function emojiCommand(text, caret) {
  const m = text.slice(0, caret).match(/(?:^|\s)(:([\p{L}\p{N}_+-]+)|\/emoji)$/u);
  if (!m) return null;
  return { start: caret - m[1].length, end: caret, query: m[2] ?? '', picker: m[1] === '/emoji' };
}
export function formatSelection(text, start, end, action, value = '') {
  const marks = { bold: ['**','**'], italic: ['*','*'], underline: ['<u>','</u>'], strike: ['~~','~~'] };
  let pair = marks[action];
  if (action === 'color' && /^#[0-9a-f]{6}$/i.test(value)) pair = ['<span style="color:'+value.toLowerCase()+'">','</span>'];
  if (action === 'link' && /^https?:\/\/[^\s<>"'()]+$/i.test(value)) pair = ['[', ']('+value+')'];
  if (!pair || start >= end) return null;
  const [left, right] = pair, selected = text.slice(start, end);
  if (text.slice(start-left.length,start) === left && text.slice(end,end+right.length) === right) {
    return { text: text.slice(0,start-left.length)+selected+text.slice(end+right.length), start: start-left.length, end: end-left.length };
  }
  if (selected.startsWith(left) && selected.endsWith(right) && selected.length > left.length+right.length) {
    const inner = selected.slice(left.length,-right.length);
    return { text: text.slice(0,start)+inner+text.slice(end), start, end:start+inner.length };
  }
  // Keep line breaks outside inline markup; the renderer parses each line independently.
  const replacement = selected.split('\n').map(line => line.trim() ? left+line+right : line).join('\n');
  return { text: text.slice(0,start)+replacement+text.slice(end), start:start+left.length, end:start+replacement.length-right.length };
}

// Use the native range for contenteditable; a textarea mirror locates the
// selected line in viewport coordinates without changing focus or scroll.
function fieldRect(el, offset) {
  const box = el.getBoundingClientRect(), style = getComputedStyle(el);
  const mirror = document.createElement('div');
  Object.assign(mirror.style, { position:'fixed', visibility:'hidden', pointerEvents:'none', left:box.left+'px', top:box.top+'px', width:el.offsetWidth+'px', boxSizing:'border-box', whiteSpace:el.tagName==='TEXTAREA'?'pre-wrap':'pre', overflowWrap:'break-word', overflow:'hidden' });
  for (const key of ['font','fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','padding','border','textIndent','tabSize','wordSpacing']) mirror.style[key]=style[key];
  mirror.textContent=el.value.slice(0,offset);
  const marker=document.createElement('span');marker.textContent='\u200b';mirror.append(marker,document.createTextNode(el.value.slice(offset)));
  document.body.append(mirror);
  const r=marker.getBoundingClientRect(), scale=box.width/(el.offsetWidth||box.width||1);
  const x=box.left+(r.left-box.left-el.scrollLeft)*scale, y=box.top+(r.top-box.top-el.scrollTop)*scale;
  mirror.remove();
  return {left:Math.max(box.left,Math.min(x,box.right)),right:Math.max(box.left,Math.min(x,box.right)),top:Math.max(box.top,Math.min(y,box.bottom)),bottom:Math.max(box.top,Math.min(y+r.height*scale,box.bottom))};
}

export function mountTextTools({paper, signal, enabled, apply, message}) {
  const toolbar=document.createElement('div'), popup=document.createElement('div');
  toolbar.className='contextTextTools';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','텍스트 서식');
  popup.className='contextTextPopup';popup.setAttribute('role','dialog');popup.setAttribute('aria-label','텍스트 편집');
  toolbar.hidden=popup.hidden=true;
  document.body.append(toolbar,popup);
  const listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal});
  let saved=null, mode='', category='', query='', frame=0, dismissed=null, composing=false;
  const button=(action,label,body)=>`<button type="button" data-text-tool="${action}" title="${label}" aria-label="${label}">${body}</button>`;
  const emojiIcon='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9h.1M15 9h.1" stroke-linecap="round"/></svg>';
  const fullTools=button('bold','굵게','<b>B</b>')+button('italic','기울임','<i>I</i>')+button('underline','밑줄','<u>U</u>')+button('strike','취소선','<s>S</s>')+button('color','글자색','<span class="textColorIcon">A</span>')+button('link','링크','<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m10 13 4-4m-6 7-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 2 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 0) scale(.92)"/></svg>');
  function hide(){toolbar.hidden=popup.hidden=true;saved=null;mode='';}
  // The visual viewport can shrink or move independently of the layout
  // viewport when the OS keyboard or native text-selection handles appear.
  function viewport(){
    const v=window.visualViewport;
    const left=v?.offsetLeft??0,top=v?.offsetTop??0;
    return {left,top,right:left+(v?.width??innerWidth),bottom:top+(v?.height??innerHeight)};
  }
  function place(el,r,preferAbove=false){
    const v=viewport(),bar=document.querySelector('#bar')?.getBoundingClientRect().bottom??0;
    const topLimit=Math.min(v.bottom-6,Math.max(v.top,bar)+5);
    el.style.maxWidth=Math.max(0,v.right-v.left-12)+'px';
    el.style.maxHeight=Math.max(0,Math.min(el===popup?320:Infinity,v.bottom-topLimit-6))+'px';
    const width=el.offsetWidth,height=el.offsetHeight;
    el.style.left=Math.max(v.left+6,Math.min(v.right-width-6,(r.left+r.right-width)/2))+'px';
    const above=r.top-height-7,below=r.bottom+7;
    el.style.top=Math.max(topLimit,Math.min(v.bottom-height-6,preferAbove&&above>=topLimit?above:below+height<=v.bottom?below:above))+'px';
  }
  const editableRow='.rowText[contenteditable]:not([contenteditable=false])';
  const textField='textarea,input:not([type]),input[type=text],input[type=search]';
  const valid=el=>el?.isConnected&&paper.contains(el)&&!el.closest('.measureTemplate')&&!el.readOnly&&!el.disabled;
  const currentText=el=>el.matches(editableRow)?el.textContent:el.value;
  function snapshot(){
    if(!enabled())return null;
    const active=document.activeElement;
    // Textarea selection isn't reflected in window.getSelection().
    if(valid(active)&&active.matches(textField)&&active.selectionStart!==null){
      return {el:active,start:active.selectionStart,end:active.selectionEnd,text:active.value,rich:active.matches('.rawInput'),rect:fieldRect(active,active.selectionStart)};
    }
    const sel=window.getSelection();
    if(!sel?.rangeCount)return null;
    const node=sel.anchorNode;
    const el=(node?.nodeType===1?node:node?.parentElement)?.closest(editableRow);
    // Native touch selection can update its range before focusing the row.
    // Never use an old range when another control actually has focus.
    if(!valid(el)||(active!==el&&active!==document.body&&active!==paper))return null;
    if(!el.contains(sel.focusNode))return null;
    const range=sel.getRangeAt(0),before=range.cloneRange();
    before.selectNodeContents(el);before.setEnd(range.startContainer,range.startOffset);
    const start=before.toString().length,end=start+range.toString().length;
    const rect=range.getBoundingClientRect();
    return {el,start,end,text:el.textContent,rich:true,range:range.cloneRange(),rect:rect.width||rect.height?rect:el.getBoundingClientRect()};
  }
  function savedRect(){
    if(saved.range){
      const r=saved.range.getBoundingClientRect();
      return r.width||r.height?r:saved.el.getBoundingClientRect();
    }
    return fieldRect(saved.el,saved.start);
  }
  function validSaved(){return saved&&enabled()&&valid(saved.el)&&currentText(saved.el)===saved.text;}
  function reposition(){
    if(!validSaved()){hide();return;}
    if(!toolbar.hidden)place(toolbar,savedRect(),true);
    if(!popup.hidden){
      const act=mode==='link'||mode==='color'?mode:'emoji';
      const anchor=toolbar.hidden?null:toolbar.querySelector('[data-text-tool='+act+']');
      place(popup,anchor?.getBoundingClientRect()??savedRect());
    }
  }
  function results(){
    const list=searchEmojis(query,category);
    const grid=popup.querySelector('.contextEmojiGrid');
    if(grid)grid.innerHTML=list.length?list.map(e=>`<button type="button" data-emoji="${E(e.emoji)}" title="${E(e.words)}" aria-label="${E(e.words)}">${e.emoji}</button>`).join(''):'<p>검색 결과가 없습니다.</p>';
    popup.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
  }
  function emojiPopup(nextMode, q=''){
    mode=nextMode;category='';query=q;popup.hidden=false;
    popup.innerHTML=`<div class="contextPopupHead"><input class="contextEmojiSearch" type="search" placeholder="이모지 검색" aria-label="이모지 검색" value="${E(q)}"><button type="button" data-text-tool="close" aria-label="닫기">×</button></div><div class="contextEmojiCategories">${[['','전체'],...groups.map(([label])=>[label,label])].map(([id,label])=>`<button type="button" data-category="${id}">${label}</button>`).join('')}</div><div class="contextEmojiGrid"></div>`;
    results();place(popup,toolbar.hidden?saved.rect:toolbar.querySelector('[data-text-tool=emoji]').getBoundingClientRect());
  }
  function refresh(){
    frame=0;
    if(!enabled()){hide();return;}
    if(composing)return;
    if(mode==='emoji'||mode==='link'||mode==='color'||popup.contains(document.activeElement)||toolbar.contains(document.activeElement)){
      reposition();return;
    }
    const next=snapshot();
    if(!next){hide();return;}
    const cmd=next.start===next.end?emojiCommand(next.text,next.start):null;
    if(cmd&&! (dismissed?.el===next.el&&dismissed.text===next.text&&dismissed.end===next.end)){
      saved={...next,...cmd};toolbar.hidden=true;
      emojiPopup(cmd.picker?'emoji':'suggest',cmd.query);return;
    }
    if(next.start===next.end||(dismissed?.el===next.el&&dismissed.text===next.text&&dismissed.start===next.start&&dismissed.end===next.end)){hide();return;}
    const v=viewport();
    if(next.rect.bottom<v.top||next.rect.top>v.bottom||next.rect.right<v.left||next.rect.left>v.right){hide();return;}
    saved=next;popup.hidden=true;mode='';
    const kind=next.rich?'rich':'emoji';
    if(toolbar.dataset.kind!==kind){
      toolbar.innerHTML=(next.rich?fullTools:'')+button('emoji','이모지',emojiIcon);
      toolbar.dataset.kind=kind;
    }
    toolbar.hidden=false;place(toolbar,next.rect,true);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(refresh);}
  function execute(action,value){
    if(!validSaved()){hide();return;}
    const target=saved;hide();
    if(!apply(target,action,value))message('선택한 텍스트에 적용할 수 없습니다.');
  }
  listen(document,'selectionchange',schedule);
  for(const type of ['select','keyup','focusin'])listen(paper,type,schedule,{capture:true});
  // Drag selection can end outside the editor. Touch selection may finish
  // after pointerup or via the native context menu without an editor keyup.
  for(const type of ['pointerup','touchend','contextmenu'])listen(document,type,e=>{
    if(paper.contains(e.target)||paper.contains(document.activeElement))schedule();
  },{capture:true,passive:true});
  listen(paper,'input',()=>{if(mode==='emoji'||mode==='link'||mode==='color')hide();schedule();});
  listen(paper,'compositionstart',()=>{composing=true;hide();});
  listen(paper,'compositionend',()=>{composing=false;schedule();});
  listen(document,'pointerdown',e=>{if(!toolbar.contains(e.target)&&!popup.contains(e.target)){hide();dismissed=null;}},{capture:true});
  listen(document,'focusin',e=>{if(!paper.contains(e.target)&&!toolbar.contains(e.target)&&!popup.contains(e.target))hide();});
  for(const el of [toolbar,popup])listen(el,'pointerdown',e=>{if(e.target.closest('button'))e.preventDefault();});
  listen(toolbar,'click',e=>{
    const act=e.target.closest('[data-text-tool]')?.dataset.textTool;if(!act||!saved)return;
    if(act==='emoji'){if(mode==='emoji'){popup.hidden=true;mode='';return;}emojiPopup('emoji');return;}
    if(act==='color'||act==='link'){
      mode=act;popup.hidden=false;
      popup.innerHTML=act==='color'?'<div class="contextColorGrid">'+['#24292f','#cf222e','#bc4c00','#9a6700','#1a7f37','#0969da','#8250df','#bf3989','#57606a'].map(color=>`<button type="button" data-color="${color}" aria-label="${color}" style="background:${color}"></button>`).join('')+'</div>':'<form class="contextLinkForm"><input type="url" aria-label="링크 주소" placeholder="https://example.com" required><button type="submit">적용</button></form>';
      place(popup,e.target.closest('button').getBoundingClientRect());return;
    }
    execute(act,'');
  });
  listen(popup,'input',e=>{if(e.target.matches('.contextEmojiSearch')){mode='emoji';query=e.target.value;results();}});
  listen(popup,'submit',e=>{e.preventDefault();const v=popup.querySelector('input').value;if(/^https?:\/\/[^\s<>"'()]+$/i.test(v))execute('link',v);else message('http 또는 https 주소를 입력하세요.');});
  listen(popup,'click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.emoji)execute('emoji',b.dataset.emoji);
    else if(b.dataset.color)execute('color',b.dataset.color);
    else if(b.dataset.category!==undefined){category=b.dataset.category;results();}
    else if(b.dataset.textTool==='close'){dismissed=saved;hide();}
  });
  listen(document,'keydown',e=>{
    if(popup.hidden&&toolbar.hidden)return;
    if(e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismissed=saved;hide();return;}
    if(mode==='suggest'&&e.key==='Enter'&&document.activeElement===saved?.el){
      const first=popup.querySelector('[data-emoji]');if(first){e.preventDefault();e.stopImmediatePropagation();execute('emoji',first.dataset.emoji);}
    }
  },{capture:true});
  // Scrolling and keyboard resize are geometry changes, not dismissal.
  // Capture scroll on nested input/canvas containers too, but ignore picker scrolling.
  listen(window,'resize',schedule);
  listen(document,'scroll',e=>{if(!popup.contains(e.target)&&!toolbar.contains(e.target))schedule();},{capture:true,passive:true});
  if(window.visualViewport){
    listen(window.visualViewport,'resize',schedule);
    listen(window.visualViewport,'scroll',schedule,{passive:true});
  }
  signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);toolbar.remove();popup.remove();},{once:true});
  return {hide,refresh:schedule};
}
