import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeExplorer, migrateChapterRoots, reorderChapters, descendants, canMoveFolder, explorerItems, treeHTML, collectionTreeHTML, favoriteHeaderHTML, treeMenuButtonHTML, socialNavHTML, johnnyPopupHTML, explorerHTML } from '../src/hybrid/explorer.js';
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
  assert.deepEqual(explorerItems(chapters,state.folders,null).map(x=>x.id),['regular','a']);
  assert.deepEqual(explorerItems(chapters,state.folders,'group').map(x=>x.id),['folder','b']);
  assert.equal(canMoveFolder(folders,'group','regular'),false);
  assert.equal(canMoveFolder(folders,'regular','group'),true);
  const html=collectionTreeHTML(chapters,folders,new Set(['group','folder']),'group',-1);
  assert.match(html,/My &lt;group&gt;/);
  assert.match(html,/--depth:1[^>]*data-ex-id="folder"/);
  assert.match(html,/--depth:2[^>]*data-ex-id="c"/);
  assert.doesNotMatch(html,/Default|Root folder/);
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
  assert.deepEqual(explorerItems(moments,folders,null),[]);
});

test('Chapter root lists only Chapters and name-only creation; children offer Moment and folder creation',()=>{
  const folders=[{id:'chapter',name:'Work',collection:true,parentId:null},{id:'folder',name:'Files',parentId:'chapter'}];
  const moments=[{explorerId:'m',name:'Document',folderId:'chapter'}];
  const root=explorerHTML(moments,folders,null,null,[]);
  assert.match(root,/새 Chapter/);
  assert.match(root,/Work/);
  assert.match(root,/data-ex-chapter="true" draggable="true"/);
  assert.doesNotMatch(root,/새 Moment|새 폴더|Files|Document/);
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
