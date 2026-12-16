import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeExplorer, descendants, canMoveFolder, explorerItems, treeHTML, explorerHTML } from '../src/hybrid/explorer.js';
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
