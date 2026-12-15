import { standardDefs, isStandard, defaultStandard } from './standardTemplates.js';
const defs = {
  title: ['제목', 'Heading', 'note'],
  cover: ['사진 표지', 'TextBox', 'image'],
  markdown: ['글', 'Markdown', 'code'],
  image: ['이미지', 'Image', 'image'],
  databox: ['표', 'DataBox', 'table'],
  ai: ['AI', '프롬프트', 'ai'],
  calendar: ['캘린더', 'Calendar', 'calendar'],
  textbox: ['텍스트 박스', 'Markdown', 'note'],
  ...standardDefs,
};
const clamp = (n, l, h) => Math.min(Math.max(n, l), h),
  copy = (x) => JSON.parse(JSON.stringify(x));
const sample = [
  '## 이번 주의 목표\n이번 주에는 **아침 한 시간**을 나를 위해 써 보기로 했다. 눈을 뜨자마자 휴대폰을 보는 대신 따뜻한 차 한 잔으로 하루를 시작한다.',
  '월요일과 수요일에는 Tempo의 편집 화면을 다듬고, 금요일에는 조금 일찍 일을 마치고 한강에 나가야지.',
  '> 하루에 한 가지씩, 작아도 끝까지 해 보기.',
  '책상 위에는 작은 수첩 하나를 두었다. 집중이 흐트러지면 해야 할 일을 하나만 골라 적고, 끝난 일에는 선을 긋는다. 금요일 저녁에 수첩을 펼쳤을 때 무엇을 해냈는지 한눈에 보이면 좋겠다. 다 못한 일은 다음 주로 넘기기 전에 꼭 필요한 일인지 한 번 더 생각해 보기로 했다.',
  '## 한강을 달리는 저녁\n해가 지기 전에 반포대교에 도착하면 강물에 노을이 번지는 모습을 볼 수 있다. 이번에는 기록에 신경 쓰지 않고 천천히 달려 볼 생각이다.',
  '- [x] 러닝화와 장갑 챙기기\n- [ ] 반포에서 잠수교까지 5km 달리기\n- [ ] 돌아오는 길에 저녁 풍경 사진 한 장 남기기',
  '## 일요일에 돌아볼 것\n일주일 중 가장 좋았던 순간과 다음 주에도 이어 가고 싶은 습관을 세 줄로 적어 보자.',
];
const titles = { databox: '이번 주 할 일', calendar: '12월 일정', textbox: '짧은 메모' };
function widget(kind, n = 1, seed = false) {
  return {
    kind,
    id: kind + '-' + n,
    title: isStandard(kind) ? standardDefs[kind][1] : seed ? titles[kind] : { ai: 'AI', databox: '새로운 표', calendar: '나의 일정', textbox: '짧은 메모' }[kind],
    at: 0,
    side: 'right',
    w: 44,
    h: 0,
    x: 56,
    y: 0,
    g: [0, 0, 5, 4],
    ...(kind === 'databox'
      ? {
          rows: seed
            ? [
                [true, '데이터 모델 정리', '개발'],
                [false, '편집 화면 만들기', '개발'],
                [false, '한강 5km 달리기', '운동'],
                [false, '주간 회고 쓰기', '일상'],
              ]
            : [[false, '', '']],
        }
      : {}),
    ...(kind === 'calendar'
      ? {
          ym: seed ? [2026, 11] : [new Date().getFullYear(), new Date().getMonth()],
          events: seed
            ? {
                '2026-11-14': '데이터 모델 정리',
                '2026-11-16': '편집 화면 만들기',
                '2026-11-18': '한강 5km 달리기',
                '2026-11-20': '주간 회고 쓰기',
                '2026-11-25': '크리스마스',
              }
            : {},
        }
      : {}),
    ...(kind === 'textbox' ? { text: '' } : {}),
    ...(isStandard(kind) ? { standard:defaultStandard(kind) } : {}),
  };
}
const forms = [
  ['빈 양식', '제목을 빼면 완전히 빈 페이지', 'plus'],
  ['상단 이미지', '사진을 바꿀 수 있는 가로 표지', 'image'],
  ['주간 계획', '할 일과 달력, 주간 목표', 'calendar'],
  ['프로젝트 노트', '목표와 작업 표, 결정 사항', 'table'],
  ['사진 일기', '사진과 글을 나란히', 'book'],
];
function make(kind, id, x, y, w, h, text = '', below = null, seed = false) {
  const c = widget(kind, id, seed);
  return Object.assign(c, {
    x,
    y,
    w,
    h,
    text,
    below,
    title: ['markdown', 'textbox'].includes(kind)
      ? text
          .split('\n')[0]
          .replace(/^#+\s*/, '')
          .slice(0, 25) || '새 글'
      : kind === 'image'
        ? '이미지'
        : c.title,
  });
}
function titleBlock(title, cover = false) {
  const c = make(cover ? 'textbox' : 'markdown', 0, 0, 0, 100, cover ? 154 : 0, '# ' + title);
  if (cover) c.background = 'seoul';
  return c;
}
function formDoc(title, form, withTitle = true) {
  const cards = [],
    add = (...args) => cards.push(make(...args));
  if (form === 1 && !withTitle) add('image', 1, 0, 0, 100, 225);
  if (form === 2) {
    add('markdown', 1, 0, 0, 100, 0, '## 이번 주 목표\n이번 주에 집중할 일을 적어 보세요.');
    add('databox', 1, 0, 138, 47, 252, '', 'markdown-1');
    add('calendar', 1, 50, 138, 50, 290, '', 'markdown-1');
    add(
      'markdown',
      2,
      0,
      460,
      100,
      0,
      '## 이번 주 돌아보기\n잘한 일과 다음 주에 이어갈 일을 적어 보세요.',
      'calendar-1',
    );
  }
  if (form === 3) {
    add('markdown', 1, 0, 0, 100, 0, '## 프로젝트 목표\n무엇을 해결하고 싶으신가요?');
    add('markdown', 2, 0, 142, 46, 0, '## 결정 사항\n- 결정한 내용\n- 다음 단계', 'markdown-1');
    add('databox', 1, 49, 142, 51, 245, '', 'markdown-1');
  }
  if (form === 4) {
    add('image', 1, 0, 0, 45, 310);
    add(
      'markdown',
      1,
      48,
      0,
      52,
      0,
      '## 오늘의 한 장\n이 순간을 기억하고 싶은 이유를 적어 보세요.\n\n> 오늘을 한 문장으로 남겨 보세요.',
    );
  }
  if (withTitle) {
    const top = titleBlock(title, form === 1);
    for (const c of cards) {
      if (!c.below) c.below = top.id;
      c.y += top.h + 105;
    }
    cards.unshift(top);
  }
  return { title, form, withTitle, cards };
}
function defaultDoc() {
  return {
    title: '한 주의 기록',
    form: -1,
    cards: [
      Object.assign(titleBlock('한 주의 기록', true), { text: '📅 2026년 12월 14일 월요일\n# 한 주의 기록' }),
      make('markdown', 1, 0, 176, 100, 0, sample[0], 'textbox-0'),
      make('databox', 1, 0, 145, 44, 300, '', 'markdown-1', true),
      make('markdown', 2, 47, 145, 53, 0, sample.slice(1, 4).join('\n\n'), 'markdown-1'),
      make('markdown', 3, 0, 470, 44, 0, sample[4], 'databox-1'),
      make('calendar', 1, 47, 470, 53, 289, '', 'markdown-2', true),
      make('markdown', 4, 0, 680, 44, 0, sample[5], 'markdown-3'),
      make('markdown', 5, 0, 832, 100, 0, sample[6], 'calendar-1'),
    ],
  };
}

export { defs, clamp, copy, forms, make, formDoc, defaultDoc };

// Only a fresh workspace may receive the example table. Never replace an existing chapter with sample text.
export function toFlow(source, demo = false) {
  const D = copy(source);
  if (D.story) return D;
  let lines = [],
    objects = [];

  for (let c of D.cards) {
    if (c.kind === 'markdown' && !c.background) {
      if (lines.length) lines.push('');
      lines.push(...c.text.split('\n'));
      continue;
    }
    if (c.kind === 'markdown') c.kind = 'textbox';
    c.at = lines.length;
    c.side = c.w > 60 ? 'center' : c.x > 20 ? 'right' : 'left';
    objects.push(c);
  }
  if (demo) {
    lines = [
      '## 이번 주의 목표',
      sample[0].split('\n')[1],
      '',
      sample[1],
      sample[3],
      '',
      '## 한강을 달리는 저녁',
      sample[4].split('\n')[1],
      '',
      '| 요일 | 운동 계획 | 거리 |',
      '| --- | --- | --- |',
      '| 월요일 | 가볍게 달리기 | 3 km |',
      '| 수요일 | 한강 야간 러닝 | 5 km |',
      '| 토요일 | 공원 산책 | 2 km |',
      '',
      '> 하루에 한 가지씩, 작아도 끝까지 해 보기.',
      '',
      '## 주간 회고',
      ...sample[5].split('\n'),
      '',
      ...sample[6].split('\n'),
    ];
    objects[1].at = 3;
    objects[1].w = 42;
    objects[1].h = 262;
    objects[2].at = 17;
    objects[2].w = 44;
  }
  D.story = { id: 'story', kind: 'markdown', text: lines.join('\n') };
  D.cards = objects;
  return D;
}
