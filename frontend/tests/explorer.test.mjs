import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeExplorer, migrateChapterRoots, descendants, canMoveFolder, explorerItems, treeHTML, collectionTreeHTML, explorerHTML } from '../src/hybrid/explorer.js';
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
  assert.doesNotMatch(html,/<img/);assert.match(html,/aria-pressed="true"/);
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
  assert.match(root,/draggable="false"/);
  assert.doesNotMatch(root,/새 Moment|새 폴더|Files|Document/);
  const child=explorerHTML(moments,folders,'chapter',null,[]);
  assert.match(child,/새 Moment/);
  assert.match(child,/새 폴더/);
  assert.match(child,/Files/);
  assert.match(child,/Document/);
  assert.doesNotMatch(child,/새 Chapter/);
  assert.equal(migrateChapterRoots([],[]),false);
});
