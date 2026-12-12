// Phase 1 UI contract: layout entities, not authenticated server records.
export type TemplateType = 'CALENDAR' | 'DATABOX';
export type User = { userId: string; email: string; name: string; role: string; enabled: boolean; lastLoginAt: string | null };
export type UserSetting = { userId: string; language: string; timezone: string; theme: 'L' | 'D'; defaultChapterId: string | null; dateFormat: string };
export type Chapter = { chapterId: string; userId: string | null; name: string; description: string; sortOrder: number; updatedAt: string };
export type Moment = { momentId: string; chapterId: string; name: string; sortOrder: number; gridColumns: number; style: Record<string, unknown> };
export type TemplateInstance = { templateId: string; momentId: string; templateType: TemplateType; name: string; x: number; y: number; width: number; height: number; style: { accent?: string; radius?: number }; settings: { weekStart?: 'MONDAY' | 'SUNDAY'; showHeader?: boolean } };
// Local preview content is intentionally separate from layout settings and the future DataSource contract.
export type CalendarItem = { id: string; date: string; text: string };
export type DataColumn = { id: string; name: string; type: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' };
export type DataRow = { id: string; values: Record<string, string | number | boolean> };
export type PreviewContent = { events: CalendarItem[]; columns: DataColumn[]; rows: DataRow[] };
export type PreviewStore = { version: 1; chapters: Chapter[]; moments: Moment[]; templates: TemplateInstance[]; content: Record<string, PreviewContent>; homeId: string | null };
export const PREVIEW_KEY = 'tempo:workspace:preview:v1';
export const id = () => crypto.randomUUID(); // localhost or HTTPS
export const limits = { CALENDAR: { minW: 4, minH: 3, maxW: 10, maxH: 8, w: 6, h: 4 }, DATABOX: { minW: 2, minH: 2, maxW: 10, maxH: 12, w: 4, h: 4 } } as const;
export const freshContent = (kind: TemplateType): PreviewContent => ({events: [],columns: kind==='DATABOX'?[{id:id(),name:'Column 1',type:'TEXT'},{id:id(),name:'Column 2',type:'TEXT'}]:[],rows:[]});
export const newChapter = (name: string, sortOrder: number): Chapter => ({chapterId:id(),userId:null,name,description:'',sortOrder,updatedAt:new Date().toISOString()});
export const newMoment = (chapterId: string, sortOrder: number): Moment => ({momentId:id(),chapterId,name:'새 Moment',sortOrder,gridColumns:10,style:{}});
export function newTemplate(moment: Moment, kind: TemplateType, siblings: TemplateInstance[]): TemplateInstance {
 const d = limits[kind];
 return {templateId:id(),momentId:moment.momentId,templateType:kind,name:kind==='CALENDAR'?'Calendar':'DataBox',x:0,y:siblings.reduce((max,t)=>Math.max(max,t.y+t.height),0),width:d.w,height:d.h,style:{},settings:kind==='CALENDAR'?{weekStart:'MONDAY'}:{showHeader:true}};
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
  if(s.version!==1||!Array.isArray(s.chapters)||!Array.isArray(s.moments)||!Array.isArray(s.templates)||!s.content||typeof s.content!=='object'||!s.chapters.every(c=>typeof c.chapterId==='string'&&typeof c.name==='string')||!s.moments.every(m=>typeof m.momentId==='string'&&typeof m.chapterId==='string'&&m.gridColumns===10)||!s.templates.every(t=>typeof t.templateId==='string'&&typeof t.momentId==='string'&& (t.templateType==='CALENDAR'||t.templateType==='DATABOX')&&typeof t.name==='string'&&[t.x,t.y,t.width,t.height].every(Number.isInteger)&&t.x>=0&&t.y>=0&&t.x+t.width<=10&&t.width>=limits[t.templateType].minW&&t.width<=limits[t.templateType].maxW&&t.height>=limits[t.templateType].minH&&t.height<=limits[t.templateType].maxH&&t.style&&t.settings&&Array.isArray(s.content[t.templateId]?.events)&&Array.isArray(s.content[t.templateId]?.columns)&&Array.isArray(s.content[t.templateId]?.rows)))throw Error('invalid preview');
  const unique=(ids:string[])=>new Set(ids).size===ids.length;
  const chapterIds=s.chapters.map(c=>c.chapterId),momentIds=s.moments.map(m=>m.momentId),templateIds=s.templates.map(t=>t.templateId);
  if(!unique(chapterIds)||!unique(momentIds)||!unique(templateIds)||!s.chapters.every(c=>typeof c.description==='string'&&typeof c.updatedAt==='string'&&Number.isFinite(Date.parse(c.updatedAt))&&Number.isInteger(c.sortOrder))||!s.moments.every(m=>chapterIds.includes(m.chapterId)&&typeof m.name==='string'&&Number.isInteger(m.sortOrder))||!s.templates.every(t=>momentIds.includes(t.momentId)&&validLayout(t,s.templates))||(s.homeId!==null&&!chapterIds.includes(s.homeId)))throw Error('invalid references');
  if(!s.templates.every(t=>{const p=s.content[t.templateId];return p.events.every(e=>typeof e.id==='string'&&typeof e.date==='string'&&typeof e.text==='string')&&p.columns.every(c=>typeof c.id==='string'&&typeof c.name==='string'&&['TEXT','NUMBER','DATE','BOOLEAN'].includes(c.type))&&unique(p.columns.map(c=>c.id))&&p.rows.every(r=>typeof r.id==='string'&&r.values!==null&&typeof r.values==='object'&&Object.values(r.values).every(v=>typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v))))}))throw Error('invalid preview content');
  return {store:s,blocked:false};
 }catch{return {store:initialStore(),blocked:true};}
}
export function overlaps(a: TemplateInstance,b: TemplateInstance): boolean {
 return a.templateId!==b.templateId&&a.momentId===b.momentId&&a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
}
export function validLayout(t: TemplateInstance, siblings: TemplateInstance[]): boolean {
 const d=limits[t.templateType];
 return [t.x,t.y,t.width,t.height].every(Number.isInteger)&&t.x>=0&&t.y>=0&&t.y<=1000&&t.width>=d.minW&&t.width<=d.maxW&&t.height>=d.minH&&t.height<=d.maxH&&t.x+t.width<=10&&!siblings.some(s=>overlaps(t,s));
}
