import { clamp } from './documents.js';
export function updateStory(D, value) {
  // Shift anchors in the unchanged suffix when lines are inserted or removed.
  const c = D.story;
  let old = c.text.split('\n'),
    next = value.split('\n'),
    a = 0,
    b = 0;
  while (a < old.length && old[a] === next[a]) a++;
  while (b < old.length - a && b < next.length - a && old.at(-1 - b) === next.at(-1 - b)) b++;
  for (let o of D.cards)
    if (o.at > 0 && o.at >= old.length - b) o.at = clamp(o.at + next.length - old.length, 0, next.length);
    else o.at = Math.min(o.at, next.length);
  c.text = value;
}
export function groups(lines) {
  const list = [],
    pipe = (s) => /^\s*\|.*\|/.test(s || ''),
    bullet = (s) => /^\s*(?:[-+*]|\d+\.)\s/.test(s || '');
  for (let a = 0; a < lines.length; a++) {
    let z = a,
      t = '',
      l = lines[a],
      f = l.match(/^\s*(`{3,}|~{3,})/);
    if (f) {
      t = '코드 블록';
      while (z + 1 < lines.length && !lines[++z].trim().startsWith(f[1])) {}
    } else if (pipe(l) && pipe(lines[a + 1]) && /^[\s|:-]+$/.test(lines[a + 1])) {
      t = '표';
      while (pipe(lines[z + 1])) z++;
    } else if (/^#{1,6}\s/.test(l)) t = '제목';
    else if (/^>\s?/.test(l)) {
      t = '인용문';
      while (/^>/.test(lines[z + 1] || '')) z++;
    } else if (bullet(l)) {
      t = '목록';
      while (bullet(lines[z + 1])) z++;
    } else if (/^(?:---+|\*\*\*+)$/.test(l)) t = '구분선';
    const g = { a, z, t };
    for (let n = a; n <= z; n++) list[n] = g;
    a = z;
  }
  return list;
}
