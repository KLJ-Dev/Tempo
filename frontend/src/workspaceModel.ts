// Phase 1 UI contract: layout entities, not authenticated server records.
export type TemplateType = 'CALENDAR' | 'DATABOX' | 'TEXTBOX';
export type User = { userId: string; email: string; name: string; role: string; enabled: boolean; lastLoginAt: string | null };
export type UserSetting = { userId: string; language: string; timezone: string; theme: 'L' | 'D'; defaultChapterId: string | null; dateFormat: string };
export type GridSettings = { columns: number; rows: number; scale: number };
export const DEFAULT_GRID: GridSettings = {columns:10,rows:12,scale:100};
export const validGrid = (g: GridSettings) => [g.columns,g.rows,g.scale].every(Number.isInteger)&&g.columns>=4&&g.columns<=24&&g.rows>=3&&g.rows<=1020&&g.scale>=50&&g.scale<=150;
export type MomentViewMode = 'WINDOW' | 'LIST' | 'SUMMARY';
export type Chapter = { chapterId: string; userId: string | null; name: string; description: string; sortOrder: number; updatedAt: string; grid?: GridSettings; momentView?: MomentViewMode };
// Chapters without an explicit view use LIST; preserve explicit existing preferences.
export const chapterMomentView = (chapter?:Chapter):MomentViewMode => chapter?.momentView==='WINDOW'||chapter?.momentView==='SUMMARY'?chapter.momentView:'LIST';
export type DocumentBlock = {id:string;kind:'MARKDOWN';text:string}|{id:string;kind:'GRID';align:'full'|'left'|'right';width:number};
export type Moment = { momentId: string; chapterId: string; name: string; sortOrder: number; gridColumns: number; gridRows?: number; gridScale?: number; blocks?:DocumentBlock[]; style: Record<string, unknown> };
export const chapterGrid = (c: Chapter): GridSettings => c.grid??DEFAULT_GRID;
export const momentGrid = (m: Moment): GridSettings => ({columns:m.gridColumns,rows:m.gridRows??DEFAULT_GRID.rows,scale:m.gridScale??DEFAULT_GRID.scale});
export type TemplateInstance = { templateId: string; momentId: string; gridBlockId?:string; templateType: TemplateType; name: string; x: number; y: number; width: number; height: number; style: { accent?: string; radius?: number; proportionalContent?: boolean }; settings: { weekStart?: 'MONDAY' | 'SUNDAY'; showHeader?: boolean } };
// Local preview content is intentionally separate from layout settings and the future DataSource contract.
export type CalendarItem = { id: string; date: string; text: string };
export type DataColumn = { id: string; name: string; type: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' };
export type DataRow = { id: string; values: Record<string, string | number | boolean> };
export type DataBoxFormat = 'EMPTY' | 'TABLE' | 'IMAGE';
export type DataBoxImage = { name: string; src: string };
export type PreviewContent = { events: CalendarItem[]; columns: DataColumn[]; rows: DataRow[]; format?: DataBoxFormat; image?: DataBoxImage; text?: string };
// Legacy DataBoxes without format were tables, even if all their columns were removed.
export const dataBoxFormat = (data: PreviewContent): DataBoxFormat => data.format??'TABLE';
export const MAX_IMAGE_BYTES = 1024*1024;
export const IMAGE_MIME = ['image/png','image/jpeg','image/webp','image/gif'] as const;
export const validImage = (v: unknown): v is DataBoxImage => {if(!v||typeof v!=='object')return false;const image=v as DataBoxImage;return typeof image.name==='string'&&image.name.length<=255&&typeof image.src==='string'&&image.src.length<=Math.ceil(MAX_IMAGE_BYTES/3)*4+64&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.src)};
export type PreviewStore = { version: 1; chapters: Chapter[]; moments: Moment[]; templates: TemplateInstance[]; content: Record<string, PreviewContent>; homeId: string | null };
export const PREVIEW_KEY = 'tempo:workspace:preview:v1';
export const id = () => crypto.randomUUID(); // localhost or HTTPS
// These are initial sizes, never template-specific resize constraints.
export const initialTemplateSizes = { CALENDAR: { w:6,h:4 }, DATABOX: { w:4,h:4 }, TEXTBOX: { w:6,h:2 } } as const;
// Uniform scaling of content, not a lock on the template's outer aspect ratio.
// Keep text usable on small cards and prevent excessive enlargement on sparse cards.
export function contentScale(width:number,height:number):number {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return 1;
 return Math.max(.85,Math.min(1.4,width/360,height/260));
}
export const freshContent = (kind: TemplateType): PreviewContent => ({events:[],columns:[],rows:[],...(kind==='DATABOX'?{format:'EMPTY' as const}:kind==='TEXTBOX'?{text:''}:{})});
export function selectDataBoxFormat(data:PreviewContent,format:'TABLE'|'IMAGE'):PreviewContent {
 if(dataBoxFormat(data)!=='EMPTY')return data;
 return {...data,format,columns:format==='TABLE'?[{id:id(),name:'Column 1',type:'TEXT'},{id:id(),name:'Column 2',type:'TEXT'}]:[],rows:[]};
}
export const newChapter = (name: string, sortOrder: number): Chapter => ({chapterId:id(),userId:null,name,description:'',sortOrder,updatedAt:new Date().toISOString(),grid:{...DEFAULT_GRID}});
export const newMoment = (chapterId: string, sortOrder: number, grid: GridSettings=DEFAULT_GRID): Moment => ({momentId:id(),chapterId,name:'새 Moment',sortOrder,gridColumns:grid.columns,gridRows:grid.rows,gridScale:grid.scale,style:{}});
export function newTemplate(moment: Moment, kind: TemplateType, siblings: TemplateInstance[],gridBlockId='main'): TemplateInstance {
 const d=initialTemplateSizes[kind],grid=momentGrid(moment);
 const template:TemplateInstance={templateId:id(),momentId:moment.momentId,gridBlockId,templateType:kind,name:kind==='CALENDAR'?'Calendar':kind==='TEXTBOX'?'TextBox':'DataBox',x:0,y:0,width:Math.min(d.w,grid.columns),height:Math.min(d.h,grid.rows),style:{},settings:kind==='CALENDAR'?{weekStart:'MONDAY'}:kind==='DATABOX'?{showHeader:true}:{}};
 for(let y=0;y<=grid.rows-template.height;y++)for(let x=0;x<=grid.columns-template.width;x++){const next={...template,x,y};if(validLayout(next,siblings,grid))return next}
 return {...template,y:grid.rows}; // rejected by caller: no free rectangle
}
export function initialStore(): PreviewStore {
 const chapter=newChapter('Home',0),moment=newMoment(chapter.chapterId,0);
 moment.name='나의 일상';
 const a=newTemplate(moment,'CALENDAR',[]),b=newTemplate(moment,'DATABOX',[]);
 b.x=6;
 return {version:1,chapters:[chapter],moments:[moment],templates:[a,b],content:{[a.templateId]:freshContent('CALENDAR'),[b.templateId]:freshContent('DATABOX')},homeId:chapter.chapterId};
}
export function loadPreview(): {store: PreviewStore; blocked: boolean} {
 try {
  const raw=localStorage.getItem(PREVIEW_KEY);
  if(!raw)return {store:initialStore(),blocked:false};
  const s=JSON.parse(raw) as PreviewStore;
  if(s.version!==1||!Array.isArray(s.chapters)||!Array.isArray(s.moments)||!Array.isArray(s.templates)||!s.content||typeof s.content!=='object'||!s.chapters.every(c=>typeof c.chapterId==='string'&&typeof c.name==='string')||!s.moments.every(m=>typeof m.momentId==='string'&&typeof m.chapterId==='string'&&Number.isInteger(m.gridColumns))||!s.templates.every(t=>typeof t.templateId==='string'&&typeof t.momentId==='string'&& (t.templateType==='CALENDAR'||t.templateType==='DATABOX'||t.templateType==='TEXTBOX')&&typeof t.name==='string'&&[t.x,t.y,t.width,t.height].every(Number.isInteger)&&t.x>=0&&t.y>=0&&t.x+t.width<=24&&t.width>=1&&t.height>=1&&t.style&&t.settings&&Array.isArray(s.content[t.templateId]?.events)&&Array.isArray(s.content[t.templateId]?.columns)&&Array.isArray(s.content[t.templateId]?.rows)))throw Error('invalid preview');
  // Preserve old preview layouts without resetting or deleting existing content.
  s.moments=s.moments.map(m=>({...m,gridRows:m.gridRows??Math.max(DEFAULT_GRID.rows,...s.templates.filter(t=>t.momentId===m.momentId).map(t=>t.y+t.height)),gridScale:m.gridScale??100}));
  s.chapters=s.chapters.map(c=>({...c,grid:c.grid??{...DEFAULT_GRID,rows:Math.max(DEFAULT_GRID.rows,...s.moments.filter(m=>m.chapterId===c.chapterId).map(m=>m.gridRows??12))}}));
  const unique=(ids:string[])=>new Set(ids).size===ids.length;
  const chapterIds=s.chapters.map(c=>c.chapterId),momentIds=s.moments.map(m=>m.momentId),templateIds=s.templates.map(t=>t.templateId);
  if(!unique(chapterIds)||!unique(momentIds)||!unique(templateIds)||!s.chapters.every(c=>typeof c.description==='string'&&typeof c.updatedAt==='string'&&Number.isFinite(Date.parse(c.updatedAt))&&Number.isInteger(c.sortOrder)&&validGrid(chapterGrid(c)))||!s.moments.every(m=>chapterIds.includes(m.chapterId)&&typeof m.name==='string'&&Number.isInteger(m.sortOrder)&&validGrid(momentGrid(m)))||!s.templates.every(t=>momentIds.includes(t.momentId)&&validLayout(t,s.templates,momentGrid(s.moments.find(m=>m.momentId===t.momentId)!)))||(s.homeId!==null&&!chapterIds.includes(s.homeId)))throw Error('invalid references');
  if(!s.moments.every(m=>validDocument(m,s.templates.filter(t=>t.momentId===m.momentId))))throw Error('invalid document');
  if(!s.templates.every(t=>{const p=s.content[t.templateId];if(t.templateType==='TEXTBOX'&&(typeof p.text!=='string'||p.text.length>20000))return false;if(t.templateType==='DATABOX'&&((p.format!==undefined&&!['EMPTY','TABLE','IMAGE'].includes(p.format))||(p.image!==undefined&&!validImage(p.image))||(p.format==='EMPTY'&&(p.columns.length||p.rows.length||p.image))||(p.format==='IMAGE'&&(p.columns.length||p.rows.length))||(dataBoxFormat(p)==='TABLE'&&p.image)))return false;return p.events.every(e=>typeof e.id==='string'&&typeof e.date==='string'&&typeof e.text==='string')&&p.columns.every(c=>typeof c.id==='string'&&typeof c.name==='string'&&['TEXT','NUMBER','DATE','BOOLEAN'].includes(c.type))&&unique(p.columns.map(c=>c.id))&&p.rows.every(r=>typeof r.id==='string'&&r.values!==null&&typeof r.values==='object'&&Object.values(r.values).every(v=>typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v))))}))throw Error('invalid preview content');
  return {store:s,blocked:false};
 }catch{return {store:initialStore(),blocked:true};}
}
export function overlaps(a: TemplateInstance,b: TemplateInstance): boolean {
 return a.templateId!==b.templateId&&a.momentId===b.momentId&&(a.gridBlockId??'main')===(b.gridBlockId??'main')&&a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
}
export function validLayout(t: TemplateInstance, siblings: TemplateInstance[], grid:GridSettings=DEFAULT_GRID): boolean {
 return [t.x,t.y,t.width,t.height].every(Number.isInteger)&&t.x>=0&&t.y>=0&&t.y+t.height<=grid.rows&&t.width>=1&&t.height>=1&&t.x+t.width<=grid.columns&&!siblings.some(s=>overlaps(t,s));
}

// False and zero are meaningful values; only unset/whitespace cells are blank.
export const isBlankRow = (row:DataRow, columns:DataColumn[]) => columns.every(c=>{const v=row.values[c.id];return v===undefined||v===null||(typeof v==='string'&&v.trim()==='')});

// Clamp a move to the closest in-bounds grid coordinate. Collision checks stay separate.
export function clampMove(t:TemplateInstance,grid:GridSettings):TemplateInstance {
 return {...t,x:Math.max(0,Math.min(grid.columns-t.width,t.x)),y:Math.max(0,Math.min(grid.rows-t.height,t.y))};
}

// Resize keeps the top-left anchor and clamps the requested dimensions to the fixed canvas.
export function clampResize(t:TemplateInstance,grid:GridSettings):TemplateInstance {
 return {...t,width:Math.max(1,Math.min(grid.columns-t.x,t.width)),height:Math.max(1,Math.min(grid.rows-t.y,t.height))};
}

export const documentBlocks=(m:Moment):DocumentBlock[]=>m.blocks??[{id:'main',kind:'GRID',align:'full',width:100}];
export const blockTemplates=(m:Moment,b:string,templates:TemplateInstance[])=>templates.filter(t=>t.momentId===m.momentId&&(t.gridBlockId??'main')===b);
export const blockRows=(templates:TemplateInstance[])=>Math.max(1,...templates.map(t=>t.y+t.height));
export function validDocument(m:Moment,templates:TemplateInstance[]):boolean {
 const blocks=documentBlocks(m);if(!Array.isArray(blocks)||blocks.length>1000)return false;
 if(!blocks.every(b=>b&&typeof b.id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(b.id)&&(b.kind==='MARKDOWN'?typeof b.text==='string'&&b.text.length<=200000:b.kind==='GRID'&&['full','left','right'].includes(b.align)&&Number.isInteger(b.width)&&b.width>=25&&b.width<=100&&(b.align==='full'?b.width===100:b.width<=75))))return false;
 if(new Set(blocks.map(b=>b.id)).size!==blocks.length)return false;
 return templates.every(t=>blocks.some(b=>b.kind==='GRID'&&b.id===(t.gridBlockId??'main'))&&validLayout(t,templates,momentGrid(m)));
}
