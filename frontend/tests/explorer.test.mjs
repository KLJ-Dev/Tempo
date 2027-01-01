import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeExplorer, migrateChapterRoots, reorderChapters, descendants, canMoveFolder, explorerItems, treeHTML, collectionTreeHTML, favoriteHeaderHTML, treeMenuButtonHTML, socialNavHTML, johnnyPopupHTML, explorerHTML, planExplorerDrop, applyExplorerDrop, placeExplorerItem, normalizeExplorerTypes, explorerDropZone, explorerFilterHTML, explorerCreateMenuHTML } from '../src/hybrid/explorer.js';
test('legacy Moment shortcuts migrate without altering documents or other metadata',()=>{
  const doc={cards:[{id:'a',text:'saved'}]}, chapters=[{name:'one',doc},{name:'two',doc}];
  const state=normalizeExplorer(chapters,{links:['records','c1']});
  assert.deepEqual(state.favorites,[chapters[1].explorerId]);
  assert.equal(chapters[0].doc,doc);
  assert.notEqual(chapters[0].explorerId,chapters[1].explorerId);
  assert.deepEqual(normalizeExplorer(chapters,state),state);
});
test('folder tree prevents cycles, lists only direct children',()=>{
  const folders=[{id:'a',name:'A',parentId:null},{id:'b',name:'B',parentId:'a'}];
  const chapters=[{explorerId:'c',folderId:'b',name:'<img onerror=x>'}];
  assert.deepEqual([...descendants(folders,'a')],['a','b']);
  assert.equal(canMoveFolder(folders,'a','b'),false);
  assert.equal(canMoveFolder(folders,'b',null),true);
  assert.deepEqual(explorerItems(chapters,folders,'a').map(x=>x.id),['b']);
  assert.doesNotMatch(treeHTML(chapters,folders,new Set(),null,-1),/onerror/);
  assert.match(treeHTML(chapters,folders,new Set(['a','b']),null,-1),/&lt;img/);
  const html=explorerHTML(chapters,folders,'b',0,['c']);
  assert.doesNotMatch(html,/<img/);assert.match(html,/class="explorerHomeMark"/);
});

test('named groups stay separate from default Moments and display indented children',()=>{
  const folders=[{id:'group',name:'My <group>',collection:true,parentId:null},{id:'folder',name:'Inside',parentId:'group'},{id:'regular',name:'Root folder',parentId:null}];
  const chapters=[{explorerId:'a',folderId:null,name:'Default'},{explorerId:'b',folderId:'group',name:'Group document'},{explorerId:'c',folderId:'folder',name:'Nested document'}];
  const state=normalizeExplorer(chapters,{folders,favorites:['group']});
  assert.deepEqual(state.favorites,['group']);
  assert.deepEqual(explorerItems(chapters,state.folders,null).map(x=>x.id),['group','regular','a']);
  assert.deepEqual(explorerItems(chapters,state.folders,'group').map(x=>x.id),['folder','b']);
  assert.equal(canMoveFolder(folders,'group','regular'),false);
  assert.equal(canMoveFolder(folders,'regular','group'),true);
  const html=collectionTreeHTML(chapters,folders,new Set(['group','folder']),'group',-1);
  assert.match(html,/My &lt;group&gt;/);
  assert.match(html,/--depth:1[^>]*data-ex-id="folder"/);
  assert.match(html,/--depth:2[^>]*data-ex-id="c"/);
  assert.match(html,/Default|Root folder/);
  assert.doesNotMatch(collectionTreeHTML(chapters,folders,new Set(),null,-1),/Inside/);
  assert.match(html,/title="Nested document"/);
});


test('legacy root migration keeps Moment and folder IDs, nesting, favorites and named Chapters',()=>{
  const doc={cards:[{id:'content',text:'saved'}]};
  const folders=[{id:'old',name:'Old group',collection:true,parentId:null},{id:'root',name:'Root folder',parentId:null},{id:'nested',name:'Nested',parentId:'root'}];
  const moments=[{explorerId:'m',name:'Loose Moment',folderId:null,doc},{explorerId:'inside',name:'Nested Moment',folderId:'nested',doc},{explorerId:'grouped',name:'Grouped',folderId:'old',doc}];
  const state=normalizeExplorer(moments,{folders,favorites:['m','root','old']});
  assert.equal(migrateChapterRoots(moments,folders),true);
  const chapter=folders.find(f=>f.collection&&f.id!=='old');
  assert.equal(chapter.name,'기본 Chapter');
  assert.equal(folders[1].parentId,chapter.id);
  assert.equal(folders[2].parentId,'root');
  assert.equal(moments[0].folderId,chapter.id);
  assert.equal(moments[1].folderId,'nested');
  assert.equal(moments[2].folderId,'old');
  assert.equal(moments[0].doc,doc);
  assert.deepEqual(state.favorites,['m','root','old']);
  assert.equal(migrateChapterRoots(moments,folders),false);
  assert.equal(folders.length,4);
  assert.deepEqual(explorerItems(moments,folders,null).map(x=>x.id),['old',chapter.id]);
});

test('Workspace root lists all independent types and unified creation; children retain template creation',()=>{
  const folders=[{id:'chapter',name:'Work',collection:true,parentId:null},{id:'folder',name:'Files',parentId:'chapter'},{id:'rootfolder',name:'Root Files',parentId:null}];
  const moments=[{explorerId:'m',name:'Document',folderId:'chapter'},{explorerId:'rootmoment',name:'Independent',folderId:null}];
  const root=explorerHTML(moments,folders,null,null,[]);
  assert.match(root,/새로 만들기/);
  assert.match(root,/Work/);
  assert.match(root,/data-ex-chapter="true" draggable="true"/);
  assert.match(root,/Root Files/);assert.match(root,/Independent/);assert.doesNotMatch(root,/Document/);
  const child=explorerHTML(moments,folders,'chapter',null,[]);
  assert.match(child,/새 Moment/);
  assert.match(child,/새 폴더/);
  assert.match(child,/Files/);
  assert.match(child,/Document/);
  assert.doesNotMatch(child,/새 Chapter/);
  assert.equal(migrateChapterRoots([],[]),false);
});


test('empty Chapters and folders have no disclosure arrow; children reveal it',()=>{
  const roots=[{id:'a',name:'Empty',collection:true,parentId:null}];
  let html=collectionTreeHTML([],roots,new Set(),null,-1);
  assert.doesNotMatch(html,/data-act="exToggle"/);
  assert.match(html,/data-ex-chapter="true" draggable="true"/);
  const moments=[{explorerId:'m',name:'Document',folderId:'a'}];
  html=collectionTreeHTML(moments,roots,new Set(),null,-1);
  assert.match(html,/data-act="exToggle"/);
  const nested=[...roots,{id:'f',name:'Folder',parentId:'a'}];
  html=collectionTreeHTML([],nested,new Set(['a']),null,-1);
  assert.equal((html.match(/data-act="exToggle"/g)||[]).length,1);
  assert.match(explorerHTML([],roots,'a',null,[]),/챕터가 비어있습니다\./);
});

test('Chapter reorder is non-destructive and respects before/after target',()=>{
  const a={id:'a',collection:true},b={id:'b',collection:true},c={id:'c',collection:true},folder={id:'f',parentId:'a'};
  const roots=[a,folder,b,c];
  assert.deepEqual(reorderChapters(roots,'c','a'),[c,folder,a,b]);
  assert.deepEqual(reorderChapters(roots,'a','c',true),[b,folder,c,a]);
  assert.deepEqual(roots,[a,folder,b,c]);
  assert.equal(reorderChapters(roots,'f','b'),null);
  assert.equal(reorderChapters(roots,'a','a'),null);
  assert.equal(reorderChapters(roots,'a','b'),null);
});

test('Chapter view switches between list, windows and summary with same Moment ID',()=>{
  const folders=[{id:'a',name:'Chapter',collection:true}];
  const moments=[{explorerId:'m',name:'Doc',folderId:'a',doc:{cards:[{text:'<hello>'}]}}];
  for(const [i,mode] of ['list','windows','summary'].entries()){
    const html=explorerHTML(moments,folders,'a',null,[],i);
    assert.match(html,new RegExp('explorerView-'+mode));
    assert.match(html,/data-ex-id="m"/);
    assert.match(html,/보기 옵션/);
    assert.doesNotMatch(html,/data-act="exUp"/);
    assert.equal((html.match(/data-act="exView"/g)||[]).length,3);
    if(i===2)assert.match(html,/&lt;hello&gt;/);
  }
});


test('all Moments have Home buttons; only the pinned one is active, with view controls in the list header',()=>{
 const folders=[{id:'c',name:'Chapter',collection:true,parentId:null}];
 const moments=[{explorerId:'one',name:'First',folderId:'c',doc:{cards:[]}},{explorerId:'two',name:'Second',folderId:'c',doc:{cards:[]}}];
 for(const view of [0,1,2]){
   const html=explorerHTML(moments,folders,'c',1,[],view);
   assert.equal((html.match(/class="explorerHomeMark"/g)||[]).length,2);
   assert.match(html,/data-act="homePin" data-index="0" aria-pressed="false"/);
   assert.match(html,/data-act="homePin" data-index="1" aria-pressed="true"/);
   assert.doesNotMatch(explorerHTML(moments,folders,'c',null,[],view),/data-act="homePin" data-index="\d+" aria-pressed="true"/);
   assert.match(html,/class="explorerListHeader"[^]*보기 옵션/);
   assert.doesNotMatch(html.slice(0,html.indexOf('class="explorerListHeader"')),/data-act="exView"/);
 }
});


test('empty favorites have no toggle and retain the alignment slot',()=>{
 for(const expanded of [false,true]){
   const empty=favoriteHeaderHTML(false,expanded);
   assert.match(empty,/class="explorerToggle" aria-hidden="true"/);
   assert.match(empty,/즐겨찾기/);
   assert.doesNotMatch(empty,/data-act="exFavToggle"|aria-expanded/);
   const populated=favoriteHeaderHTML(true,expanded);
   assert.equal((populated.match(/data-act="exFavToggle"/g)||[]).length,2);
   assert.match(populated,new RegExp('aria-expanded="'+expanded+'"'));
 }
});

test('sidebar Chapter, Folder and Moment rows expose an independent accessible more button',()=>{
  const folders=[{id:'root',name:'Chapter',collection:true,parentId:null},{id:'sub',name:'Folder',parentId:'root'}];
  const moments=[{explorerId:'m',name:'Moment "title"',folderId:'sub'}];
  const html=collectionTreeHTML(moments,folders,new Set(['root','sub']),null,-1);
  assert.equal((html.match(/class="explorerTreeMenu"/g)||[]).length,3);
  assert.equal((html.match(/data-act="exMenu"/g)||[]).length,3);
  assert.match(html,/aria-label="Chapter 더보기" aria-expanded="false" aria-controls="explorerMenu"/);
  assert.match(html,/aria-label="Folder 더보기"/);
  assert.match(html,/aria-label="Moment &quot;title&quot; 더보기"/);
  assert.match(treeMenuButtonHTML('<unsafe>'),/&lt;unsafe&gt; 더보기/);
  assert.doesNotMatch(favoriteHeaderHTML(false,false),/explorerTreeMenu/);
});

test('Flow precedes Social, and existing explorer targets remain in Flow',()=>{
  const ui=readFileSync(new URL('../src/hybrid/HybridWorkspace.tsx',import.meta.url),'utf8');
  assert.ok(ui.indexOf('id="johnny"') < ui.indexOf('id="flowGroup"'));
  assert.ok(ui.indexOf('id="flowGroup"') < ui.indexOf('id="mainnav"'));
  assert.ok(ui.indexOf('id="links"') < ui.indexOf('id="socialGroup"'));
  assert.match(ui,/data-state="inactive"/);
});
test('Social actions and Johnny composer are disabled without affecting Flow navigation',()=>{
  const social=socialNavHTML(), johnny=johnnyPopupHTML();
  assert.equal((social.match(/<button[^>]* disabled/g)||[]).length,8);
  for(const name of ['Home','Search','Explore','Shorts','DM','Notifications','Create','Profile'])assert.ok(social.includes('>'+name+'</span>'));
  assert.doesNotMatch(social,/data-act=/);
  assert.match(johnny,/data-state="inactive"/);
  assert.match(johnny,/<input disabled/);
  assert.match(johnny,/<button[^>]* disabled/);
  assert.match(johnny,/비활성화 상태/);
});


test('휴지통 메뉴 및 복원 진입은 없애고 기존 데이터와 삭제 실행 취소를 보존한다',async()=>{
  const {readFileSync}=await import('node:fs');
  const editor=readFileSync(new URL('../src/hybrid/editor.js',import.meta.url),'utf8');
  assert.doesNotMatch(editor,/exTrash|exRestore|trashView|trash\.push\(/);
  assert.match(editor,/trash = Array\.isArray\(local\.trash\) \? local\.trash : \[\]/);
  assert.match(editor,/JSON\.stringify\(\{[^\n]*favorites, trash/);
  assert.match(editor,/explorerUndo\.push\(copy\(\{[^\n]*trash/);
  assert.match(editor,/explorerUndo\.pop\(\)/);
});


test('Flow 탐색 영역은 검색 뒤 20px 간격으로 분리하고 상위 그룹 구분선은 유지한다',()=>{
  const editor=readFileSync(new URL('../src/hybrid/editor.js',import.meta.url),'utf8');
  const css=readFileSync(new URL('../src/hybrid/chapterHome.css',import.meta.url),'utf8');
  const base=readFileSync(new URL('../src/hybrid/editor.css',import.meta.url),'utf8');
  assert.match(editor,/navItem\('none', 'search', '검색', 'disabled'\)/);
  assert.match(editor,/#mainnav'\)\.insertBefore\(favoriteSection,\$\('#mainnav'\)\.children\[3\]\)/);
  assert.match(base,/#mainnav,\s*#links\s*\{\s*display:\s*grid;\s*gap:\s*4px;/);
  assert.match(css,/#mainnav #short\s*\{\s*margin:16px 0 0;\s*padding:0;\s*border:0;/);
  assert.match(css,/\.railGroup \+ \.railGroup[^}]*border-top:1px solid var\(--tempo-border\)/);
});

test('unified order changes across all sibling types without reindexing Moments',()=>{
 const doc={cards:[{id:'saved',text:'data'}]},m=[{explorerId:'m',name:'M',folderId:null,doc},{explorerId:'n',name:'N',folderId:null,doc}];
 const f=[{id:'c',name:'C',collection:true,parentId:null},{id:'f',name:'F',parentId:null}];
 const drop=(a,b,z,p=null)=>{const plan=planExplorerDrop(m,f,a,b,z,p);assert.ok(plan);applyExplorerDrop(m,f,plan);};
 drop('m','c','before');
 assert.deepEqual(explorerItems(m,f,null).map(x=>x.id),['m','c','f','n']);
 drop('n','m','before');
 assert.deepEqual(explorerItems(m,f,null).map(x=>x.id),['n','m','c','f']);
 drop('f','c','inside');
 assert.equal(f[1].parentId,'c');
 drop('n','f','inside');
 assert.equal(m[1].folderId,'f');
 drop('n',null,'background');
 assert.equal(m[1].folderId,null);
 assert.equal(m[0].doc,doc);assert.equal(m[0].explorerId,'m');
 assert.equal(planExplorerDrop(m,f,'c','f','inside'),null);
 assert.equal(planExplorerDrop(m,f,'c','f','before'),null);
 assert.equal(planExplorerDrop(m,f,'f','f','inside'),null);
 assert.equal(planExplorerDrop(m,f,'m','n','after')?.parent,null);
});
test('Moment center drop wraps both in a new folder at target position, across parents',()=>{
 const m=[{explorerId:'a',name:'A',folderId:'c',doc:{cards:[1]}},{explorerId:'b',name:'B',folderId:null,doc:{cards:[2]}},{explorerId:'d',name:'D',folderId:null}];
 const f=[{id:'c',name:'C',collection:true,parentId:null}];
 const plan=planExplorerDrop(m,f,'a','b','inside');
 assert.equal(m[0].folderId,'c');assert.equal(f.length,1);
 assert.equal(applyExplorerDrop(m,f,plan,()=> 'new'),'new');
 assert.deepEqual(explorerItems(m,f,null).map(x=>x.id),['c','new','d']);
 assert.deepEqual(explorerItems(m,f,'new').map(x=>x.id),['b','a']);
 assert.deepEqual(m[0].doc.cards,[1]);assert.deepEqual(m[1].doc.cards,[2]);
 const saved=JSON.parse(JSON.stringify({m,f}));
 assert.deepEqual(explorerItems(saved.m,saved.f,'new').map(x=>x.id),['b','a']);
});
test('folder nesting rejects cycles for center and insertion edges',()=>{
 const m=[],f=[{id:'a',parentId:null},{id:'b',parentId:'a'},{id:'c',parentId:'b'},{id:'d',parentId:null}];
 for(const zone of ['inside','before','after'])assert.equal(planExplorerDrop(m,f,'a','c',zone),null);
 assert.ok(planExplorerDrop(m,f,'d','b','inside'));
 assert.equal(planExplorerDrop(m,f,'a',null,'background','missing'),null);
 assert.equal(planExplorerDrop(m,f,'a',null,'background','c'),null);
});
test('root filters preserve nested children and new items can be first',()=>{
 const m=[{explorerId:'a',name:'Root M',folderId:null},{explorerId:'b',name:'Nested M',folderId:'c'}];
 const f=[{id:'c',name:'Root C',collection:true,parentId:null},{id:'f',name:'Root F',parentId:null}];
 assert.ok(placeExplorerItem(m,f,'a',null,true));
 assert.equal(explorerItems(m,f,null)[0].id,'a');
 const html=collectionTreeHTML(m,f,new Set(['c']),null,-1,['chapter']);
 assert.match(html,/Root C|Nested M/);assert.match(html,/Nested M/);assert.doesNotMatch(html,/Root M|Root F/);
 assert.equal(collectionTreeHTML(m,f,new Set(),null,-1,[]),'');
 assert.deepEqual(normalizeExplorerTypes(['moment','fake','moment']),['moment']);
 assert.deepEqual(normalizeExplorerTypes(),['chapter','folder','moment']);
 assert.match(explorerFilterHTML(['moment']),/aria-checked="true" data-act="exFilter" data-kind="moment"/);
 assert.equal((explorerCreateMenuHTML().match(/data-act="exQuickCreate"/g)||[]).length,3);
 assert.deepEqual([0.1,0.5,0.9].map(explorerDropZone),['before','inside','after']);
});
