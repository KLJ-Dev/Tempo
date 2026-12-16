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
// Reorder only top-level Chapters; leave folder hierarchy and document IDs untouched.
export function reorderChapters(folders, sourceId, targetId, after=false) {
  const roots=folders.filter(f=>f.collection===true);
  const from=roots.findIndex(f=>f.id===sourceId);
  if(from<0 || sourceId===targetId || !roots.some(f=>f.id===targetId))return null;
  const [source]=roots.splice(from,1);
  roots.splice(roots.findIndex(f=>f.id===targetId)+(after?1:0),0,source);
  let i=0;
  const result=folders.map(f=>f.collection===true?roots[i++]:f);
  return result.every((f,i)=>f===folders[i])?null:result;
}
export function treeMenuButtonHTML(name) {
  return '<button type="button" class="explorerTreeMenu" data-act="exMenu" aria-label="'+E(name)+' 더보기" aria-expanded="false" aria-controls="explorerMenu" title="더보기">'+I('ellipsis',17)+'</button>';
}
export function treeHTML(chapters, folders, expanded, active, current, depth=0, parent=null, ancestors=new Set()) {
  return explorerItems(chapters, folders, parent).map(item => {
    if (ancestors.has(item.id)) return '';
    const folder = item.type === 'folder', open = expanded.has(item.id), hasChildren=folder&&explorerItems(chapters,folders,item.id).length>0;
    return '<div class="explorerTreeRow" style="--depth:'+Math.min(depth,8)+'" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'">'+
      (hasChildren ? '<button class="explorerToggle" data-act="exToggle" data-id="'+E(item.id)+'" aria-label="'+E(item.name)+' '+(open?'접기':'펼치기')+'" aria-expanded="'+open+'">'+I(open?'down':'next',14)+'</button>' : '<span class="explorerToggle"></span>')+
      '<button class="jump" title="'+E(item.name)+'" data-act="'+(folder?'exFolder':'choose')+'" '+(folder?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+' '+((folder?active===item.id:current===item.index)?'aria-current="page"':'')+'>'+I(folder?'folder':'note',17)+'<span>'+E(item.name)+'</span></button>'+treeMenuButtonHTML(item.name)+'</div>'+
      (folder && open ? treeHTML(chapters,folders,expanded,active,current,depth+1,item.id,new Set([...ancestors,item.id])) : '');
  }).join('');
}
// Empty favorites preserve the disclosure slot without exposing a toggle.
export function favoriteHeaderHTML(hasItems, expanded) {
  if (!hasItems) return '<span class="explorerToggle" aria-hidden="true"></span><div class="jump" style="display:flex;align-items:center">'+I('star',18)+'<span>즐겨찾기</span></div>';
  const label='즐겨찾기 접기 또는 펼치기';
  return '<button class="explorerToggle" data-act="exFavToggle" aria-label="'+label+'" aria-expanded="'+expanded+'">'+I(expanded?'down':'next',14)+'</button>'+
    '<button class="jump" data-act="exFavToggle" aria-label="'+label+'">'+I('star',18)+'<span>즐겨찾기</span></button>';
}
export function collectionTreeHTML(chapters, folders, expanded, active, current) {
  return folders.filter(f => f.collection === true).map(f => {
    const open=expanded.has(f.id),hasChildren=explorerItems(chapters,folders,f.id).length>0;
    return '<div class="explorerTreeRow explorerRoot" data-ex-id="'+E(f.id)+'" data-ex-type="folder" data-ex-chapter="true" draggable="true">'+
      (hasChildren?'<button class="explorerToggle" data-act="exToggle" data-id="'+E(f.id)+'" aria-label="'+E(f.name)+' '+(open?'접기':'펼치기')+'" aria-expanded="'+open+'">'+I(open?'down':'next',14)+'</button>':'<span class="explorerToggle"></span>')+
      '<button class="jump" title="'+E(f.name)+'" data-act="exFolder" data-id="'+E(f.id)+'" '+(active===f.id?'aria-current="page"':'')+'>'+I('book',18)+'<span>'+E(f.name)+'</span></button>'+treeMenuButtonHTML(f.name)+'</div>'+
      (open?treeHTML(chapters,folders,expanded,active,current,1,f.id,new Set([f.id])):'');
  }).join('');
}
export function explorerHTML(chapters, folders, parent, pinned, favorites, view=0) {
  const owner=folders.find(f=>f.id===parent);
  const items = parent ? explorerItems(chapters,folders,parent) : folders.filter(f=>f.collection===true).map(f=>({...f,type:'folder'})), name=owner?.name || 'Chapters';
  const views=[['list','리스트 보기'],['windows','창형 보기'],['note','요약 보기']];
  const mode=['list','windows','summary'][view]||'list';
  const viewTools='<div class="explorerViewOptions" role="group" aria-label="보기 옵션">'+views.map(([icon,label],i)=>'<button type="button" class="flat" data-act="exView" data-view="'+i+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(view===i)+'">'+I(icon,19)+'</button>').join('')+'</div>';
  const rows=items.map(item=>{
    const doc=item.type==='moment'?chapters[item.index]?.doc:null;
    const excerpt=doc&&[doc.story?.text,...(doc.cards||[]).map(c=>c.text)].find(v=>typeof v==='string'&&v.trim());
    const details=mode==='summary'?(doc?'<small>'+E(excerpt?excerpt.replace(/\s+/g,' ').trim().slice(0,140):'템플릿 '+(doc.cards?.length||0)+'개')+'</small>':'<small>'+explorerItems(chapters,folders,item.id).length+'개 항목</small>'):'';
    return '<div class="explorerRow" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'" '+(item.collection?'data-ex-chapter="true" ':'')+'draggable="true">'+
      '<button class="explorerOpen" title="'+E(item.name)+'" data-act="'+(item.type==='folder'?'exFolder':'choose')+'" '+(item.type==='folder'?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+'>'+I(item.type==='folder'?(item.collection?'book':'folder'):'note',23)+'<span class="explorerItemText"><span>'+E(item.name)+'</span>'+details+'</span></button>'+
      (item.type==='moment'?'<button type="button" class="explorerHomeMark" data-act="homePin" data-index="'+item.index+'" aria-pressed="'+(pinned===item.index)+'" aria-label="'+(pinned===item.index?'Home 지정 해제':'Home으로 지정')+'" title="'+(pinned===item.index?'Home 지정 해제':'Home으로 지정')+'">'+I('home',19)+'</button>':'')+
      '<button class="icon" data-act="exMenu" aria-label="'+E(item.name)+' 메뉴" title="더보기">'+I(favorites.includes(item.id)?'star':'ellipsis',19)+'</button></div>';
  }).join('');
  return '<div class="homeTools explorerTools"><h1>'+E(name)+'</h1><div class="explorerCommands"><div class="explorerCreate">'+
    (parent ? '<button class="btn" data-act="exNewFolder">'+I('folder',18)+'새 폴더</button><button class="btn" data-act="make">'+I('note',18)+'새 Moment</button>' : '<button class="btn" data-act="exNewChapter">'+I('plus',18)+'새 Chapter</button>')+'</div></div></div>'+
    '<div class="explorerPanel"><div class="explorerListHeader"><span>'+(parent?items.filter(item=>item.type==='moment').length+' Moments · '+items.filter(item=>item.type==='folder').length+' Folder':items.length+' Chapters')+'</span>'+viewTools+'</div><div class="explorerList explorerView-'+mode+'" aria-label="'+E(name)+' 목록">'+rows+
    (items.length?'':'<div class="chapterEmpty">'+(parent?(owner?.collection?'챕터가 비어있습니다.':'폴더가 비어 있습니다.'):'새 Chapter를 만들어 시작하세요.')+'</div>')+'</div></div>';
}


// Social is deliberately unavailable until its backend is implemented.
export function socialNavHTML() {
  const items=[['home','Home'],['search','Search'],['compass','Explore'],['shorts','Shorts'],['send','DM'],['bell','Notifications'],['plusSquare','Create'],['user','Profile']];
  return items.map(([icon,label])=>'<button type="button" class="jump" disabled title="Social 준비 중">'+I(icon,18)+'<span>'+E(label)+'</span></button>').join('');
}
export function johnnyPopupHTML() {
  return '<div class="johnnyPopupStatus"><span class="johnnyStatus" data-state="inactive" aria-hidden="true"></span>비활성화 상태</div>'+
    '<div class="johnnyEmpty">'+I('bot',36)+'<p>Johnny는 준비 중입니다.</p></div>'+
    '<div class="johnnyComposer"><input disabled placeholder="메시지 입력" aria-label="메시지 입력 (비활성화)"><button type="button" class="icon" disabled aria-label="전송 (비활성화)">'+I('send',18)+'</button></div>';
}
