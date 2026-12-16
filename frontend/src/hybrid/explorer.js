import { E, I } from './dom.js';

export const newId = () => crypto.randomUUID();
export function normalizeExplorer(chapters, local = {}) {
  const folders = Array.isArray(local.folders) ? local.folders.filter(f => f && typeof f.id === 'string' && typeof f.name === 'string') : [];
  for (const f of folders) if (f.collection === true) f.parentId = null;
  const folderIds = new Set(folders.map(f => f.id));
  const ids = new Set();
  for (const c of chapters) {
    if (typeof c.explorerId !== 'string' || ids.has(c.explorerId)) c.explorerId = newId();
    ids.add(c.explorerId);
    c.folderId = folderIds.has(c.folderId) ? c.folderId : null;
  }
  // Migrate only actual Moment shortcuts; legacy template shortcuts remain available separately.
  const favorites = Array.isArray(local.favorites) ? local.favorites : (local.links || []).flatMap(k => /^c\d+$/.test(k) && chapters[+k.slice(1)] ? [chapters[+k.slice(1)].explorerId] : []);
  return { folders, favorites: [...new Set(favorites.filter(id => ids.has(id) || folderIds.has(id)))] };
}
// Preserve existing IDs and documents when upgrading the former loose Moments root.
export function migrateChapterRoots(chapters, folders) {
  const looseFolders = folders.filter(f => !f.collection && !folders.some(parent => parent.id === f.parentId));
  const looseMoments = chapters.filter(c => !folders.some(f => f.id === c.folderId));
  if (!looseFolders.length && !looseMoments.length) return false;
  const id = newId();
  folders.push({id, name:'기본 Chapter', parentId:null, collection:true});
  for (const f of looseFolders) f.parentId = id;
  for (const c of looseMoments) c.folderId = id;
  return true;
}
export function descendants(folders, id) {
  const seen = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) if (seen.has(f.parentId) && !seen.has(f.id)) { seen.add(f.id); changed = true; }
  }
  return seen;
}
export function canMoveFolder(folders, id, destination) {
  if (folders.some(f => f.id === id && f.collection === true)) return false;
  return destination === null || (folders.some(f => f.id === destination) && !descendants(folders, id).has(destination));
}
export function explorerItems(chapters, folders, parent) {
  return [...folders.filter(f => f.collection !== true && (f.parentId ?? null) === parent).map(f => ({...f, type:'folder'})),
    ...chapters.flatMap((c,i) => c.folderId === parent ? [{id:c.explorerId, name:c.name, type:'moment', index:i}] : [])];
}
export function treeHTML(chapters, folders, expanded, active, current, depth=0, parent=null, ancestors=new Set()) {
  return explorerItems(chapters, folders, parent).map(item => {
    if (ancestors.has(item.id)) return '';
    const folder = item.type === 'folder', open = expanded.has(item.id);
    return '<div class="explorerTreeRow" style="--depth:'+Math.min(depth,8)+'" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'">'+
      (folder ? '<button class="explorerToggle" data-act="exToggle" data-id="'+E(item.id)+'" aria-label="'+E(item.name)+' '+(open?'접기':'펼치기')+'" aria-expanded="'+open+'">'+I(open?'down':'next',14)+'</button>' : '<span class="explorerToggle"></span>')+
      '<button class="jump" title="'+E(item.name)+'" data-act="'+(folder?'exFolder':'choose')+'" '+(folder?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+' '+((folder?active===item.id:current===item.index)?'aria-current="page"':'')+'>'+I(folder?'folder':'note',17)+'<span>'+E(item.name)+'</span></button></div>'+
      (folder && open ? treeHTML(chapters,folders,expanded,active,current,depth+1,item.id,new Set([...ancestors,item.id])) : '');
  }).join('');
}
export function collectionTreeHTML(chapters, folders, expanded, active, current) {
  return folders.filter(f => f.collection === true).map(f => {
    const open=expanded.has(f.id);
    return '<div class="explorerTreeRow explorerRoot" data-ex-id="'+E(f.id)+'" data-ex-type="folder">'+
      '<button class="explorerToggle" data-act="exToggle" data-id="'+E(f.id)+'" aria-label="'+E(f.name)+' '+(open?'접기':'펼치기')+'" aria-expanded="'+open+'">'+I(open?'down':'next',14)+'</button>'+
      '<button class="jump" title="'+E(f.name)+'" data-act="exFolder" data-id="'+E(f.id)+'" '+(active===f.id?'aria-current="page"':'')+'>'+I('book',18)+'<span>'+E(f.name)+'</span></button></div>'+
      (open?treeHTML(chapters,folders,expanded,active,current,1,f.id,new Set([f.id])):'');
  }).join('');
}
export function explorerHTML(chapters, folders, parent, pinned, favorites) {
  const items = parent ? explorerItems(chapters,folders,parent) : folders.filter(f=>f.collection===true).map(f=>({...f,type:'folder'})), name=folders.find(f=>f.id===parent)?.name || 'Chapters';
  return '<div class="homeTools explorerTools"><h1>'+E(name)+'</h1><div>'+
    (parent ? '<button class="flat" data-act="exUp" title="상위 폴더">'+I('prev',18)+'</button>' : '')+
    (parent ? '<button class="btn" data-act="make">'+I('plus',18)+'새 Moment</button><button class="btn" data-act="exNewFolder">'+I('folder',18)+'새 폴더</button>' : '<button class="btn" data-act="exNewChapter">'+I('plus',18)+'새 Chapter</button>')+'</div></div>'+
    '<div class="explorerList" aria-label="'+E(name)+' 목록">'+items.map(item=>'<div class="explorerRow" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'" draggable="'+(!item.collection)+'">'+
      '<button class="explorerOpen" title="'+E(item.name)+'" data-act="'+(item.type==='folder'?'exFolder':'choose')+'" '+(item.type==='folder'?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+'>'+I(item.type==='folder'?(item.collection?'book':'folder'):'note',23)+'<span>'+E(item.name)+'</span></button>'+
      (item.type==='moment'?'<button class="homePin" data-act="homePin" data-index="'+item.index+'" aria-label="홈 모먼트 지정" title="홈 모먼트 지정" aria-pressed="'+(pinned===item.index)+'">'+I('home',19)+'</button>':'')+
      '<button class="icon" data-act="exMenu" aria-label="'+E(item.name)+' 메뉴" title="더보기">'+I(favorites.includes(item.id)?'star':'ellipsis',19)+'</button></div>').join('')+
    (items.length?'':'<div class="chapterEmpty">'+(parent?'폴더가 비어 있습니다.':'새 Chapter를 만들어 시작하세요.')+'</div>')+'</div>';
}
