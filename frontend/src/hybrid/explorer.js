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
// Shared sibling order; never reorder the Moment array (legacy index references).
export function explorerItems(chapters, folders, parent) {
  return [...folders.filter(f => (f.parentId ?? null) === parent).map(f => ({...f, type:'folder'})),
    ...chapters.flatMap((c,i) => (c.folderId ?? null) === parent ? [{id:c.explorerId, name:c.name, type:'moment', index:i, explorerOrder:c.explorerOrder}] : [])]
    .sort((a,b)=>(Number.isFinite(a.explorerOrder)?a.explorerOrder:Infinity)-(Number.isFinite(b.explorerOrder)?b.explorerOrder:Infinity));
}
export const explorerKind = item => item.collection ? 'chapter' : item.type;
export const explorerTypes = ['chapter','folder','moment'];
export function normalizeExplorerTypes(value) {
  return Array.isArray(value) ? explorerTypes.filter(type=>value.includes(type)) : [...explorerTypes];
}
function locate(chapters,folders,id) {
  const f=folders.find(x=>x.id===id);
  if(f)return {id,type:'folder',collection:f.collection===true,parent:f.parentId??null,item:f};
  const m=chapters.find(x=>x.explorerId===id);
  return m?{id,type:'moment',parent:m.folderId??null,item:m}:null;
}
function setParent(node,parent) {
  if(node.type==='folder')node.item.parentId=parent;
  else node.item.folderId=parent;
}
function setOrder(chapters,folders,ids) {
  ids.forEach((id,i)=>{const node=locate(chapters,folders,id);if(node)node.item.explorerOrder=i;});
}
export function placeExplorerItem(chapters,folders,id,parent,first=false) {
  const node=locate(chapters,folders,id);
  if(!node || (node.collection&&parent!==null) || (parent!==null&&!folders.some(f=>f.id===parent)) ||
    (node.type==='folder'&&!node.collection&&!canMoveFolder(folders,id,parent)))return false;
  const order=explorerItems(chapters,folders,parent).map(x=>x.id).filter(x=>x!==id);
  setParent(node,parent);
  first?order.unshift(id):order.push(id);
  setOrder(chapters,folders,order);
  return true;
}
// Compute a drop without modifying any data. Center groups Moments; edges insert siblings.
export function planExplorerDrop(chapters,folders,sourceId,targetId,zone,backgroundParent=null) {
  const source=locate(chapters,folders,sourceId), target=targetId===null?null:locate(chapters,folders,targetId);
  if(!source || (targetId!==null&&!target) || sourceId===targetId)return null;
  if(!['before','after','inside','background'].includes(zone) || (zone==='background')!==!target)return null;
  if(zone==='inside'&&source.collection)return null;
  if(zone==='inside'&&target.type==='moment'&&source.type!=='moment')return null;
  const merge=zone==='inside'&&target.type==='moment';
  const parent=zone==='background'?backgroundParent:zone==='inside'&&!merge?target.id:target.parent;
  if(source.collection&&parent!==null)return null;
  if(parent!==null&&!folders.some(f=>f.id===parent))return null;
  if(source.type==='folder'&&!source.collection&&!canMoveFolder(folders,sourceId,parent))return null;
  const original=explorerItems(chapters,folders,parent).map(x=>x.id);
  const ids=original.filter(id=>id!==sourceId);
  if(merge)return {sourceId,parent,targetId,merge:true,ids};
  const index=zone==='before'||zone==='after'?ids.indexOf(targetId)+(zone==='after'?1:0):ids.length;
  ids.splice(index,0,sourceId);
  if(parent===source.parent&&ids.every((id,i)=>id===original[i]))return null;
  return {sourceId,parent,targetId,merge:false,ids};
}
export function applyExplorerDrop(chapters,folders,plan,makeId=newId) {
  const source=locate(chapters,folders,plan.sourceId);
  if(plan.merge) {
    const target=locate(chapters,folders,plan.targetId),id=makeId();
    folders.push({id,name:'새 폴더',parentId:plan.parent});
    setParent(target,id);setParent(source,id);
    setOrder(chapters,folders,[target.id,source.id]);
    setOrder(chapters,folders,plan.ids.map(x=>x===target.id?id:x));
    return id;
  }
  setParent(source,plan.parent);
  setOrder(chapters,folders,plan.ids);
  return plan.parent;
}
export function explorerDropZone(relativeY) {
  return relativeY<0.25?'before':relativeY>0.75?'after':'inside';
}
export function explorerIcon(item,size=18) {
  const kind=explorerKind(item);
  return '<span class="explorerTypeIcon type-'+kind+'">'+I(kind==='chapter'?'book':kind==='folder'?'folder':'note',size)+'</span>';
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
export function treeHTML(chapters, folders, expanded, active, current, depth=0, parent=null, ancestors=new Set(), types=explorerTypes) {
  return explorerItems(chapters, folders, parent).filter(item=>depth!==0||types.includes(explorerKind(item))).map(item => {
    if (ancestors.has(item.id)) return '';
    const folder = item.type === 'folder', open = expanded.has(item.id), hasChildren=folder&&explorerItems(chapters,folders,item.id).length>0;
    return '<div class="explorerTreeRow'+(depth===0?' explorerRoot':'')+'" style="--depth:'+Math.min(depth,8)+'" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'" '+(item.collection?'data-ex-chapter="true" ':'')+'draggable="true">'+
      (hasChildren ? '<button class="explorerToggle" data-act="exToggle" data-id="'+E(item.id)+'" aria-label="'+E(item.name)+' '+(open?'접기':'펼치기')+'" aria-expanded="'+open+'">'+I(open?'down':'next',14)+'</button>' : '<span class="explorerToggle"></span>')+
      '<button class="jump" title="'+E(item.name)+'" data-act="'+(folder?'exFolder':'choose')+'" '+(folder?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+' '+((folder?active===item.id:current===item.index)?'aria-current="page"':'')+'>'+explorerIcon(item,17)+'<span>'+E(item.name)+'</span></button>'+treeMenuButtonHTML(item.name)+'</div>'+
      (folder && open ? treeHTML(chapters,folders,expanded,active,current,depth+1,item.id,new Set([...ancestors,item.id]),types) : '');
  }).join('');
}
// Empty favorites preserve the disclosure slot without exposing a toggle.
export function favoriteHeaderHTML(hasItems, expanded) {
  if (!hasItems) return '<span class="explorerToggle" aria-hidden="true"></span><div class="jump" style="display:flex;align-items:center">'+I('star',18)+'<span>즐겨찾기</span></div>';
  const label='즐겨찾기 접기 또는 펼치기';
  return '<button class="explorerToggle" data-act="exFavToggle" aria-label="'+label+'" aria-expanded="'+expanded+'">'+I(expanded?'down':'next',14)+'</button>'+
    '<button class="jump" data-act="exFavToggle" aria-label="'+label+'">'+I('star',18)+'<span>즐겨찾기</span></button>';
}
export function collectionTreeHTML(chapters, folders, expanded, active, current, types=explorerTypes) {
  return treeHTML(chapters,folders,expanded,active,current,0,null,new Set(),types);
}
export function explorerCreateMenuHTML() {
  return [['chapter','새 챕터'],['folder','새 폴더'],['moment','새 모먼트']].map(([kind,label])=>
    '<button class="jump" data-act="exQuickCreate" data-kind="'+kind+'">'+explorerIcon({type:kind,collection:kind==='chapter'})+'<span>'+label+'</span></button>').join('');
}
export function explorerFilterHTML(types) {
  return '<div class="explorerFilterOptions" role="group" aria-label="최상위 표시 항목">'+
    [['chapter','챕터'],['folder','폴더'],['moment','모먼트']].map(([kind,label])=>
      '<button class="jump" role="checkbox" aria-checked="'+types.includes(kind)+'" data-act="exFilter" data-kind="'+kind+'">'+
      explorerIcon({type:kind,collection:kind==='chapter'})+'<span>'+label+'</span><span class="filterCheck">'+(types.includes(kind)?I('check',16):'')+'</span></button>').join('')+'</div>';
}
export function explorerHTML(chapters, folders, parent, pinned, favorites, view=0) {
  const owner=folders.find(f=>f.id===parent);
  const items = explorerItems(chapters,folders,parent), name=owner?.name || '내 공간';
  const views=[['list','리스트 보기'],['windows','창형 보기'],['note','요약 보기']];
  const mode=['list','windows','summary'][view]||'list';
  const viewTools='<div class="explorerViewOptions" role="group" aria-label="보기 옵션">'+views.map(([icon,label],i)=>'<button type="button" class="flat" data-act="exView" data-view="'+i+'" aria-label="'+label+'" title="'+label+'" aria-pressed="'+(view===i)+'">'+I(icon,19)+'</button>').join('')+'</div>';
  const rows=items.map(item=>{
    const doc=item.type==='moment'?chapters[item.index]?.doc:null;
    const excerpt=doc&&[doc.story?.text,...(doc.cards||[]).map(c=>c.text)].find(v=>typeof v==='string'&&v.trim());
    const details=mode==='summary'?(doc?'<small>'+E(excerpt?excerpt.replace(/\s+/g,' ').trim().slice(0,140):'템플릿 '+(doc.cards?.length||0)+'개')+'</small>':'<small>'+explorerItems(chapters,folders,item.id).length+'개 항목</small>'):'';
    return '<div class="explorerRow" data-ex-id="'+E(item.id)+'" data-ex-type="'+item.type+'" '+(item.collection?'data-ex-chapter="true" ':'')+'draggable="true">'+
      '<button class="explorerOpen" title="'+E(item.name)+'" data-act="'+(item.type==='folder'?'exFolder':'choose')+'" '+(item.type==='folder'?'data-id="'+E(item.id)+'"':'data-index="'+item.index+'"')+'>'+explorerIcon(item,23)+'<span class="explorerItemText"><span>'+E(item.name)+'</span>'+details+'</span></button>'+
      (item.type==='moment'?'<button type="button" class="explorerHomeMark" data-act="homePin" data-index="'+item.index+'" aria-pressed="'+(pinned===item.index)+'" aria-label="'+(pinned===item.index?'Home 지정 해제':'Home으로 지정')+'" title="'+(pinned===item.index?'Home 지정 해제':'Home으로 지정')+'">'+I('home',19)+'</button>':'')+
      '<button class="icon" data-act="exMenu" aria-label="'+E(item.name)+' 메뉴" title="더보기">'+I(favorites.includes(item.id)?'star':'ellipsis',19)+'</button></div>';
  }).join('');
  return '<div class="homeTools explorerTools"><h1>'+E(name)+'</h1><div class="explorerCommands"><div class="explorerCreate">'+
    (parent ? '<button class="btn" data-act="exNewFolder">'+I('folder',18)+'새 폴더</button><button class="btn" data-act="make">'+I('note',18)+'새 Moment</button>' : '<button class="btn" data-act="exCreateMenu">'+I('plus',18)+'새로 만들기</button>')+'</div></div></div>'+
    '<div class="explorerPanel"><div class="explorerListHeader"><span>'+(parent?items.filter(item=>item.type==='moment').length+' Moments · '+items.filter(item=>item.type==='folder').length+' Folder':items.length+'개 항목')+'</span>'+viewTools+'</div><div class="explorerList explorerView-'+mode+'" aria-label="'+E(name)+' 목록">'+rows+
    (items.length?'':'<div class="chapterEmpty">'+(parent?(owner?.collection?'챕터가 비어있습니다.':'폴더가 비어 있습니다.'):'새로 만들기를 눌러 시작하세요.')+'</div>')+'</div></div>';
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
