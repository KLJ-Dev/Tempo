import { E, I } from './dom.js';
function headingParts(l, source = false) {
  const m = l.match(/^[ \t]{0,3}(#{1,6})(?!#)([ \t\u00a0\u3000]*)(.*)$/);
  if (!m || (!m[2] && (!source || (m[1] === '#' && m[3])))) return null;
  return [m[1], m[3]];
}
function lineInfo(l, i, j) {
  const h = headingParts(l);
  if (h) return ['head h' + h[0].length, h[1], ''];
  let m;
  if (/^>\s?/.test(l)) return ['quote', l.replace(/^>\s?/, ''), ''];
  if (/^---+$/.test(l)) return ['rule', '', ''];
  m = l.match(/^[-*] \[([xX ])\] (.*)/);
  if (m)
    return [
      'tick' + (m[1] === ' ' ? '' : ' done'),
      m[2],
      '<button class="check" data-act="tick" data-p="' +
        i +
        '" data-ln="' +
        j +
        '" role="checkbox" aria-label="항목 완료" aria-checked="' +
        (m[1] !== ' ') +
        '">' +
        I('check', 14) +
        '</button>',
    ];
  m = l.match(/^([-*]|\d+\.)\s+(.*)/);
  if (m) return ['bullet', m[2], '<span class="bulletDot">' + (m[1].length === 1 ? '•' : m[1]) + '</span>'];
  return ['bodytext', l, ''];
}

const inlinePattern =
  /(<u>[^<\n]+<\/u>|<span style="color:#[0-9a-fA-F]{6}">[^<\n]+<\/span>|\*\*[^*\n]+\*\*|~~[^~\n]+~~|`[^`\n]+`|==[^=\n]+==|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

// DOM text ranges use UTF-16 offsets, including two code units for a supplementary emoji.
export function sourceLine(s) {
  return { s, pre: '', tokens: s.split('').map((ch) => ({ ch, tag: '', pre: '', post: '' })) };
}
export function sourceHasFormat(s, offset) {
  for (const m of s.matchAll(inlinePattern)) {
    if (m.index > offset) break;
    if (offset < m.index + m[0].length) return true;
  }
  return false;
}
function rich(s) {
  const a = [];
  let last = 0;
  const push = (t, tag = '', pre = '', post = '') => {
    for (let k = 0; k < t.length; k++) a.push({ ch: t[k], tag, pre, post });
  };
  for (const m of s.matchAll(inlinePattern)) {
    push(s.slice(last, m.index));
    const raw = m[0],
      first = raw[0];
    let tag = raw.startsWith('<u>') ? 'underline' : raw.startsWith('<span ') ? 'color' : raw.startsWith('**')
      ? 'strong'
      : first === '~'
        ? 's'
        : first === '`'
          ? 'code'
          : first === '='
            ? 'mark'
            : first === '*'
              ? 'em'
              : 'u';
    const l = tag==='underline'||tag==='color' ? raw.indexOf('>')+1 : ['strong', 's', 'mark'].includes(tag) ? 2 : 1,
      end = tag==='underline'||tag==='color' ? raw.lastIndexOf('</') : tag === 'u' ? raw.indexOf('](') : raw.length - l;
    push(raw.slice(l, end), tag, raw.slice(0, l), raw.slice(end));
    last = m.index + raw.length;
  }
  push(s.slice(last));
  return a;
}
function htmlOpen(t) {
  if(t.tag==='underline')return '<u>';
  if(t.tag==='color')return '<span style="color:'+t.pre.match(/#[0-9a-fA-F]{6}/)[0]+'">';
  if(t.tag==='u')return '<a href="'+E(t.post.slice(2,-1))+'" target="_blank" rel="noopener noreferrer">';
  return '<'+t.tag+'>';
}
const htmlClose=t=>'</'+({underline:'u',color:'span',u:'a'}[t.tag]||t.tag)+'>';
function printChars(tokens, html = false) {
  let s = '',
    old;
  for (let t of tokens) {
    if (t.tag !== old?.tag || t.post !== old?.post || t.pre !== old?.pre) {
      if (old?.tag) s += html ? htmlClose(old) : old.post;
      if (t.tag) s += html ? htmlOpen(t) : t.pre;
    }
    s += html ? E(t.ch) : t.ch;
    old = t;
  }
  if (old?.tag) s += html ? htmlClose(old) : old.post;
  return s;
}
function info(l) {
  const h = headingParts(l, true);
  const [cls, s, mark] = h ? ['head h' + h[0].length, h[1], ''] : lineInfo(l, 0, 0);
  return { cls, pre: l.slice(0, l.length - s.length), s, mark, tokens: rich(s) };
}
export { info, printChars };

// Legacy 'markdown' cards were also used for plain Text. Infer once on load;
// explicit formats must remain stable even when the user removes Markdown syntax.
export function templateTextFormat(c) {
  if (c.textFormat === 'text' || c.textFormat === 'markdown') return c.textFormat;
  if (c.kind === 'textbox') return 'markdown';
  const lines = String(c.text ?? '').split('\n');
  return lines.some((l,i) => info(l).cls !== 'bodytext' || [...l.matchAll(inlinePattern)].length > 0 || /^\s*(?:`{3,}|~{3,})/.test(l) || (/^\s*\|.*\|/.test(l) && /^\s*\|[\s|:-]+\|\s*$/.test(lines[i+1] ?? ''))) ? 'markdown' : 'text';
}
export function normalizeTextFormats(doc) {
  for (const c of doc.cards ?? []) {
    if (c.kind === 'markdown' || c.kind === 'textbox') c.textFormat = templateTextFormat(c);
  }
  return doc;
}
export function templateLine(c, text) {
  return templateTextFormat(c) === 'markdown' ? info(text) : { ...sourceLine(text), cls: 'bodytext', mark: '' };
}

export function showMarkdownSource(c, editing) {
  return editing && templateTextFormat(c) === 'markdown';
}
