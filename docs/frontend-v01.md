# Tempo v0.1 프론트엔드 제작지시서 — 새 채팅 / Work 인수인계

> 최신 제품·기능·UI·ERD·학습·개발 순서의 단일 기준은 [제작지시서.md](../제작지시서.md)이다. 본 문서는 기존 프론트엔드 구현 이력 및 검증 참고용이다. [README](../README.md), [Issue #50](https://github.com/KLJ-Dev/Tempo/issues/50), 실제 소스를 함께 확인한다. 과거 정책과 충돌하면 제작지시서의 최신 확정 정책을 우선한다.

> **현재 프론트엔드 — 하이브리드 편집기 v6 ([#80](https://github.com/KLJ-Dev/Tempo/issues/80))** 기본 화면은 5개 챕터 양식, Markdown 원문·화면 전환, 더블클릭 편집, 템플릿 이동과 크기 조절을 지원한다. 제목과 표지도 이동 가능한 템플릿이다. 텍스트 박스의 배경은 속성으로, 이모지는 원문으로 저장한다. 텍스트 박스·표·캘린더는 공통 설정 창을 쓴다. 편집 후 완료를 누르면 이 브라우저의 `tempo:workspace:hybrid:v1`에 저장된다. 기존 자료는 왼쪽 **기존 그리드**(`?workspace=grid`)에서 열며 자동 변환하지 않는다. 서버 동기화는 포함하지 않는다.

> **이전 작업 이력 — 그리드 전용 버전 복원:** 혼합 Markdown 편집의 실제 UI가 기대와 달라 PR #71/#72에서 도입한 프론트엔드 코드를 PR #70 병합 시점(`6cbff8f`)의 그리드 전용 상태로 복원한다. Calendar/DataBox/TextBox, 기존 정사각형 그리드, 이동·리사이즈·경계 보정 및 당시의 설정 UI를 유지한다. 혼합 편집 아이디어와 시안은 향후 Work에서 재설계/재구현할 참고 자료로 보존한다. 아래 혼합형 요구는 구현 완료 상태가 아니며 현재 실행 기준은 기존 Grid이다. 기존 localStorage를 삭제하거나 변환하지 않는다. 혼합형에서 만든 복수 Grid의 좌표는 구버전에서 충돌하거나 Markdown 내용이 표시되지 않을 수 있으므로 브라우저 저장 데이터 백업 및 호환성 검증이 필요하다. 전체 빌드/브라우저 검증 및 배포 확인은 별도다.

## 1. 목적 및 작업 경계

기존 React 18 + TypeScript + Vite 프론트엔드를 개인 인생 기록 플랫폼으로 점진 개편한다. 사용자 요청에 따라 프론트엔드 전용 채팅에서 우선 진행한다. Java/Spring Boot/PostgreSQL, Entity/ERD/API, 실제 인증·권한은 별도 설계 및 승인 대상이다. 실제 서버가 없어도 공통 UI와 명시적인 로컬 프로토타입은 제작할 수 있으나 가짜 인증이나 서버 저장을 실제 동작으로 표현하지 않는다.

인생은 시작과 끝보다 그 사이의 여정이 중요하다. Tempo는 가슴 뛰는 설렘, 몽글몽글한 감성, 멋지고 재미있는 역동적인 인생의 순간을 기록하는 공간을 지향한다. 감성은 장식적인 색상이 아니라 서체, 곡선, 테두리, 여백과 인터랙션에서 표현한다.

## 2. 확정 시안과 결정 출처

| 자료 | 적용 |
|---|---|
| [공식 로고](images/tempo-v01/final-tempo-logo.webp) | 사용자 선택 원본. 기존 approved-tempo-logo.svg나 라틴 시안으로 대체 금지. |
| [5안 작업형](images/tempo-v01/approved-main-workspace.svg) | 메인 구조 확정; 시각 토큰은 미확정 |
| [3안 좌우 분할 로그인](images/tempo-v01/approved-login-split.svg) | 확정 구조의 정적 재구성 예시. 문구·비율·세부 입력은 검토 |
| [전체 UI 모음](images/tempo-v01/mvp-ui-overview.svg) | My Chapters, 계정 팝업, Moment 및 Template |
| [iOS풍 방향](images/tempo-v01/ios-ui-direction.svg) | 기존 참고, 최신 색상 원칙 우선 |
| [Data Connection](images/tempo-v01/data-connection.svg) | 공통 데이터 원본, Input/Output, 고정 필터 |
| [조건부 디자인](images/tempo-v01/condition-style-editor.svg) | 후속 기능 참고, 초기 비활성 |

![공식 로고](images/tempo-v01/final-tempo-logo.webp)

![작업형 레이아웃](images/tempo-v01/approved-main-workspace.svg)

![로그인/회원가입 구조](images/tempo-v01/approved-login-split.svg)

결정 기록: [메인 5안](https://github.com/KLJ-Dev/Tempo/issues/50#issuecomment-7647828797), [로그인 3안](https://github.com/KLJ-Dev/Tempo/issues/50#issuecomment-7647961479), [디자인 감성](https://github.com/KLJ-Dev/Tempo/issues/50#issuecomment-7648249538), [최종 로고](https://github.com/KLJ-Dev/Tempo/issues/50#issuecomment-7648381194). 기존 시안 및 토론 원문은 삭제하지 않는다.

## 3. 디자인 시스템

| 참고 | 적용 |
|---|---|
| 일기장 | 개인적 기록과 따뜻한 감성 |
| Football Manager | 몰입감, 역동적인 경험, 충분한 정보 밀도 |
| iOS | 편의성, 직관적인 조작, 부드러운 형태 |
| Android | 자유로운 정수 그리드 배치 및 크기 조절 |
| Instagram | 단순하고 절제된 색상, 콘텐츠 중심 |

GitHub Header/계정 팝업/My Chapters, Claude Sidebar/검색, Anytype Chapter 구성도 유지한다.

- 화려한 배경·카드별 다색·네온·과한 그림자 및 글래스 효과를 지양한다. 감성은 조형에 담는다. 정보는 충분히 배치하되 업무용 ERP처럼 차갑지 않도록 한다.
- AI 제안: 화이트/그레이/차콜 중심, 단일 강조색(바이올렛 후보), 라이트/다크 대응, 얇은 구분선, 부드러운 모서리, 둥근 선형 아이콘, 자연스러운 미세 전환. 사용자 선택: Signature(1안) + Focus(3안) 결합형. 초기 코드 토큰은 중립색/제한 바이올렛, Header 58px, Sidebar 205px, Drawer 286px, 카드 모서리 12px, compact 간격 11px. 폰트는 설치된 Pretendard/Noto Sans KR/Malgun Gothic/system fallback; 별도 웹폰트 설치 없음. 세부 토큰은 실제 화면 검증 후 조정 가능.
- UI 서체 후보: Pretendard, SUIT, Nunito, Plus Jakarta Sans, Outfit, Space Grotesk, 고운돋움, 고운바탕, 마루부리. 본문 및 DataBox 가독성과 제목 감성을 구분하고, 실제 웹폰트 사용 전 한글 지원과 라이선스를 검토한다. 로고 글자는 일반 폰트로 다시 쓰지 않는다.
- 로고 원본은 488×107 WebP. 고해상도/투명/벡터 제작 시 형태를 유지하고 품질·소형 아이콘·상표 검증을 별도로 보고한다.

## 4. 화면 및 초기 기능

서비스 계층: Account → Chapter → Moment → Template(Calendar/DataBox). Home은 기본 Chapter를 표시하는 방향이며 Recent Chapters는 제거한다. Today/Upcoming은 별도 최상위 메뉴나 템플릿 종류가 아닌 공통 일정 원본의 DataBox 표시 형태이다.

| 화면 | 구현 방향 및 완료 기준 후보 |
|---|---|
| 로그인/회원가입 | 좌우 분할: 좌측 로고/철학, 우측 이메일·비밀번호/가입 폼 전환, 하단 네이버·카카오·Google. 외부 인증은 비활성/후속, 백엔드 미연결 명시. 비밀번호 저장 금지. |
| Header | GitHub 참고, 좌측 로고, 우측 알림·username·프로필 팝업. 실제 알림 후속. |
| Sidebar | 사진첩 열림/닫힘 토글, 새로 만들기(Chapter), Home, 검색·플러그인 비활성, Chapter, 바로가기. 환경설정은 계정 팝업에 통합. |
| 계정/설정 | 프로필, 계정 설정, 테마, 로그아웃. 언어·시간대·기본 Chapter·날짜 형식·주 시작 요일은 세부 설계 후 확정. |
| My Chapters | GitHub My repositories 참고; 이름/설명/소유자/Private/마지막 수정 시각, New Chapter, 검색/깔때기 Filter, Relevance/Last updated/Name, Likes 비활성. 가짜 공유/좋아요 수 금지. |
| Chapter 상세 | 리스트형/창형/요약형 보기 전환, Moment 추가 독립 버튼 및 톱니바퀴 메뉴(수정/Home 지정/공유 비활성/하단 삭제). Moment 컨테이너 배치. |
| Moment/Template | Android 홈 그리드 기반 정수 x/y/width/height, 드래그·리사이즈, 공통 경계/충돌 조건, 추가·삭제·복원. 칸 수·충돌·모바일 배치 정책은 미확정. |
| 설정 UI | Chapter/Moment/Template/Grid/Markdown 등 수정은 버튼 인접 팝오버. Template 기본/디자인/연결 및 하단 빨간 삭제 유지. |
| Calendar | 월 이동/오늘/날짜 선택/간단 메모/상세 편집 및 삭제. 기존 달력 및 양력/음력 보존 검토. |
| DataBox | 빈 카드 + 버튼 → 이미지 또는 테이블 양식 선택. 테이블: 기본 Column1/Column2, 행·열 CRUD, 빈 행 제한, 셀 편집. 이미지: 파일 선택/표시/교체/삭제. 조건/수식 비활성. |
| Data Connection | Input/Output 관계, Source Binding, 전체/오늘/예정/기한 초과 고정 필터. Calendar/Today/Upcoming 원본 복제 없음. OneWay/TwoWay 및 원본 삭제/연결 해제는 ERD/API 단계. |
| 통합 검색 | 접근 가능한 Chapter/Moment/Template 이름·일정·메모·DataBox 내용, 결과 유형/위치 및 이동 후보. 서버 미구현 시 로컬 범위 표시. |

표는 기존 통합 명세와 최신 선택을 반영한 화면별 작업 방향이며, 모든 세부 UI와 기능 우선순위가 최종 확정된 것은 아니다. 공유·공동 편집·소셜·AI·조건식·고급 수식·Transform·플러그인·노드 파이프라인·외부 인증·추가 템플릿은 초기 범위에서 제외 또는 비활성.

## 5. 구조 및 기존 데이터 보존

AppHeader, Sidebar, ProfileMenu, ChapterList, ChapterView, MomentContainer, TemplateHost/Grid, Calendar, DataBox, SettingsDrawer, StyleEditor, DataConnectionEditor, SearchDialog 등 책임별 컴포넌트를 검토한다. components/common, layout, account, chapter, moment, templates/calendar, templates/databox, pages/hooks/models/services/styles 등의 분리는 제안이다. 기존 코드 분석 후 필요한 수준만 도입한다.

기존 App.tsx/styles.css/package.json 및 실제 저장 구조를 확인한다. Task 계층, Today/Upcoming, Calendar/메모, 중요도, 완료, 기한, Excel, 양력/음력, 진행률, localStorage, 프로필/설정을 재사용·이전·후속·보존으로 분류한다. 기존 저장 키를 임의 초기화하지 않는다. 데이터 이전은 백업/검증/중복 방지/원본 보존을 먼저 설계한다. 일정 공통 원본을 위한 로컬 모델은 서버 스키마 확정으로 간주하지 않는다.

## 6. 제작 순서와 검증

**최신 사용자 결정:** 프론트엔드 전면 개편 우선. 로그인/회원가입 좌우 분할 UI, Chapter/Moment CRUD 화면, 공통 TemplateInstance 및 CALENDAR/DATABOX 렌더링·배치/설정 순으로 진행한다. 1차 모델은 User/UserSetting/Chapter/Moment/TemplateInstance 5개이며 sourceId와 실제 일정/행/열 모델은 2차 확장. 백엔드 없는 상태에서는 명시적인 로컬 미리보기만 지원하며 가짜 인증 및 비밀번호 저장은 금지한다. 기존 기록 및 저장 키를 보존한다.

| 단계 | 작업 | 확인 |
|---|---|---|
| FE-01 | 문서/Issue/브랜치/소스 분석 | 현행 기능, 기존 저장 키, PR #49 의존성 확인 |
| FE-02 | 공통 디자인 시안 약 5개 | 동일 확정 로고 및 작업형 구조에서 폰트/테두리/밀도/여백 비교, 사용자 선택 |
| FE-03 | 공통 Header/Sidebar/Drawer 및 계정 UI | 화면 전환, 모바일 접근, 열림/닫힘 및 본문 조정 |
| FE-04 | Chapter/Moment/Template | 배치 편집/복원 및 기존 데이터 보존 |
| FE-05 | Calendar/DataBox/Today/Upcoming | 기존 기능 재사용, CRUD 및 공통 원본 일관성(로컬) |
| FE-06 | 공통 설정/연결/검색 | 미지원 기능 비활성, 로컬과 실제 서버 분리 |
| FE-07 | 검증 및 PR | npm install, TypeScript, npm run build, 브라우저/모바일/테마, 기존 데이터 보존 및 오류 보고 |

공통 디자인 5개 비교 및 사용자 선택(1+3안)은 완료했다. PR #52 소스 병합 후 실제 빌드/브라우저 검증 및 신규 기능 작업이 남아 있다. 확정된 로고와 레이아웃을 다시 선택하지 않는다. 1주 로컬 MVP 범위와 날짜별 개발 순서는 [제작지시서 5절](../제작지시서.md#5-개발-로드맵--1주-로컬-mvp-목표)를 기준으로 하고, Entity/API는 [제작지시서.md](../제작지시서.md)의 최신 설계 초안을 검토한다. 실제 테스트를 못 했으면 미검증으로 보고한다.

## 7. 1·3안 결합형 초기 구현

- `frontend/src/Workspace.tsx`, `workspace.css`: 공식 WebP 원본의 data URI, Header/Sidebar, 계정 메뉴, Home/Chapter 화면, 선택 템플릿 Drawer, 공통 테마·밀도·모서리 즉시 변경(세션 상태), 반응형 레이아웃.
- `App.tsx`: 기존 Calendar/Today/Upcoming/Task/Progress/설정/Excel/프로필/로그인 접근 유지, 원래 localStorage 키 및 CRUD 로직 변경 없음. Calendar/Today/Upcoming은 기존 고정 기록 뷰이며 신규 데이터 모델을 구현한 것은 아니다.
- Chapter 목록은 기존 Home 진입만 지원. 새로 만들기·통합 검색·플러그인·알림은 비활성, 실제 인증·사용자 정의 DataBox·그리드 이동·개별 스타일 저장·공통 Source Binding은 미구현.
- 변경 전후 소스 정적 대조 완료. 실제 npm build/브라우저 테스트는 미검증. 백엔드·DB·배포 변경 없음.

## 8. 1차 프론트엔드 개편 결과

프론트엔드 1차 개편: 로그인/회원가입 분할 폼(입력 검증 및 미연동 안내), My Chapters 및 기본 Home 선택, Chapter/Moment/Template CRUD, Calendar 일정 및 DataBox 열·행·셀 로컬 CRUD, 10열 배치/크기 조절과 개별 Drawer 구현. 새 저장 키 `tempo:workspace:preview:v1` 사용, 기존 기록은 별도 메뉴와 기존 저장 키로 보존. 실제 인증/API/DB 및 공통 DataSource 연동은 미구현. 전체 React 빌드/브라우저는 미검증.

| 파일 | 책임 |
|---|---|
| workspaceModel.ts | 5개 Entity 기반 타입, 로컬 미리보기 모델, 기본 Home 생성, 배치 검증, 손상된 저장 데이터 보호 |
| AuthScreen.tsx | 좌우 분할 로그인/가입, 비밀번호 확인/보기, 인증 미연동 표시, 외부 로그인 비활성 |
| ChapterWorkspace.tsx | Chapter 목록 검색/정렬/CRUD, Home 지정, Moment/Template CRUD, 버튼 인접 팝오버, 그리드 이동·크기 조절 |
| PreviewTemplates.tsx | Calendar 월 이동/날짜 선택/일정 CRUD, DataBox 열/행/셀 CRUD 및 정렬·검색 |
| App.tsx / Workspace.tsx | 화면 연결 및 기존 기록 메뉴 보존 |
| platform.css | Signature + Focus 및 반응형 스타일 |

- 새 Home은 빈 Calendar/DataBox로 시작하며 실제 사용자 계정이 아니다. 기존 업무·일정 기록은 '기존 기록' 메뉴에서 동일 데이터로 사용한다. 자동 데이터 이전이나 삭제 없음.
- Calendar/DataBox 미리보기 내용은 Template.settings와 분리해 별도 content 맵에 저장한다. 공유 원본/서버 스키마가 아니며 템플릿 삭제 시 로컬 미리보기 내용도 확인 후 삭제된다. 추후 DataSource 연결 전 이전/삭제 정책을 별도 설계한다.
- 10열 그리드의 좌표/크기 설정, 데스크톱 이동·리사이즈 핸들, 겹침 금지 및 종류별 min/max를 구현했다. 좁은 화면에서는 세로 배치로 전환하고 숫자 설정을 사용한다. 실제 포인터/모바일 동작은 미검증.
- 로컬 검색은 Chapter 이름/설명 및 DataBox 행 검색에 한정. 통합 검색, 외부 로그인, 서버 인증/권한, 공유 연결, 신규 Calendar 음력 및 기존 기능 자동 이전은 후속. 기존 Calendar의 양력/음력은 기존 기록에서 보존.
- 비밀번호는 UI 상태에만 존재하며 제출 시 인증 미연동 안내 후 지운다. 실제 계정 생성/로그인은 없다. 인증 세션 및 UserSetting 서버 연동은 후속.
- 검증: GitHub blob SHA와 일치하는 workspaceModel.ts의 strict TypeScript 컴파일 및 Node 모델 테스트(초기 상태, 충돌/범위/정수, 신규 배치, 저장 복원 및 손상/참조 오류) 성공. 전체 React 타입 검사, npm build, 브라우저 및 모바일 테스트는 GitHub/npm DNS 제한과 의존성 미설치로 미수행.

## 9. Workspace 사용성 보완

Chapter 톱니바퀴 메뉴, Moment 우상단 연필·− 버튼, Template 버튼 인접 팝업 및 하단 빨간 삭제, X/Y 칸 수 및 배율(기본 10×12, 100%; X 4~24, Y 3~1020, 배율 50~150%), 접이식 Sidebar, 새로 만들기 우측 Chapter 팝업, 검색 비활성, 바로가기 하단 추가/제거, DataBox 빈 행 추가 제한.

- 새로 만들기 버튼 오른쪽 팝업에는 Chapter만 표시한다. 바로가기 목록 아래 추가 버튼은 저장된 Chapter 및 기존 기록 화면을 등록하고, −는 링크만 제거한다. 목록은 tempo:workspace:shortcuts:v1에 저장한다. 기존 기록 데이터는 제거하지 않는다.
- Chapter/Moment 공통 편집 창에서 이름과 그리드 설정을 변경한다. Chapter 그리드 변경은 하위 Moment에 적용하며, 이름만 변경하는 경우 개별 설정을 유지한다. 기본값 10×12, 100%, 종류별 고정 min/max는 최신 정책에서 폐지. 범위를 줄일 때 기존 배치 충돌/범위 검증, 기존 저장 시 Y 칸 수 자동 확장으로 호환성을 유지한다.
- Home에서 기존 기록/목록 버튼, 상시 로컬 미리보기 배너, Sidebar 문구 제거. 실제 로그인 미연결 안내와 저장 오류는 유지한다.
- DataBox는 빈 행이 있으면 추가를 제한하고 Boolean 미입력/false, 숫자 0을 구분한다. 기존 여러 빈 행은 자동 삭제하지 않는다.
- 검증: 원본 Git blob d048c1a93d440b4c2a622d4927c6308e9f8e2dd2와 동일한 모델의 strict TypeScript 컴파일, 기본 배치/범위·겹침/구버전 복원/빈 배치 탐색/빈 행·false·0 테스트 통과. 전체 React 빌드 및 브라우저 검증 미수행(GitHub/npm DNS 및 의존성 제한).

## 10. DataBox 콘텐츠 양식

- `PreviewTemplates.tsx`: 신규 DataBox 중앙 + 버튼과 이미지/테이블 선택 팝업, TableDataBox의 기존 편집 기능 유지, ImageDataBox의 파일 선택·교체·삭제 및 이미지 표시 검증. 이미지가 없으면 양식 다시 선택 가능.
- `workspaceModel.ts`: PreviewContent의 선택적 format(EMPTY/TABLE/IMAGE)과 image(name/src). 구버전 format 미지정은 TABLE로 해석하며 데이터 유지. 신규 DataBox만 EMPTY. TemplateInstance 유형/공통 저장 키/Java·SQL은 변경하지 않는다.
- `platform.css`: 기존 중립색 스타일의 빈 카드 및 양식 팝업. 한 카드에 양식 하나, 이미지 PNG/JPEG/WebP/GIF 파일당 1MB 이하로 제한. 전체 브라우저 저장 한도 및 저장 실패 안내는 기존 정책을 따른다. 서버 업로드와 영구 파일 저장은 후속.
- 검증: Git blob c9c150768825ad2de45394814bd2683c69f230eb와 동일한 모델의 strict TypeScript 컴파일 및 신규 빈 상태/양식 선택/구버전 테이블 보존/이미지 형식·크기/저장 복원 테스트 통과. 전체 React 빌드 및 브라우저 파일 선택/팝업 동작은 미검증.

## 11. 편집 및 삭제 안전 정책

Chapter 우상단은 보기 전환, Moment 추가, 톱니바퀴를 표시(수정·공유 아이콘, 필요한 경우 기본 Home 지정, 공유 비활성, 하단 빨간 삭제). Template 헤더는 연필만 편집 버튼으로 표시하고 삭제는 연필 인접 설정 팝업 최하단 빨간 버튼으로 분리. 삭제 확인 유지. Moment 편집 방식은 기존 유지.

- `AnchoredPopover.tsx`: 공통 버튼 인접 팝업, Workspace 루트로 Portal 렌더링하여 카드 overflow에 잘리지 않도록 처리, 화면 경계/스크롤/크기 변화에 맞춰 위치 조정, 외부 클릭·Esc·닫기 지원.
- `ChapterWorkspace.tsx`: 템플릿 추가 시 Drawer 자동 열림 제거, 연필 팝업에서 기존 설정 편집 및 하단 삭제 확인. Chapter 헤더의 수정/삭제/Moment 추가/Home 지정 버튼을 톱니바퀴 메뉴로 통합. 공유 외 신규 비활성 메뉴 없음. Chapter의 수정 메뉴는 기존 상세 Drawer를 사용한다.
- `platform.css`: 팝업과 삭제 영역 분리, 빨간 삭제 버튼 및 비활성 공유 스타일. 기존 기록 고정 패널, Moment 편집/삭제, 저장 키, Entity, Java/SQL은 유지.
- 검증: 저장소 소스 및 변경 범위 정적 대조. 전체 React 빌드 및 실제 브라우저 위치/키보드/삭제 동작은 미검증.

## 12. Android식 드래그 미리보기 및 제목 정리

템플릿 이동은 Pointer Events 및 requestAnimationFrame 기반으로 변경한다. 그립을 잡고 이동하면 실제 카드의 미리보기는 포인터를 따라가며 원본은 흐려진다. 격자 및 후보 배치 영역은 실시간 표시(초록: 배치 가능, 빨강: 충돌/경계 초과 등 배치 불가). 유효한 드롭만 저장하고, 불가 드롭은 원래 위치로 돌아간다. Esc·포인터 취소는 변경하지 않는다. 다른 카드 자동 밀어내기 및 다른 Moment 이동은 현재 미지원.

- `useTemplateDrag.ts`: Pointer Events, 포인터 잡은 위치 보존, 정수 그리드 좌표 계산, `validLayout` 검증, 드래그 중 복제 카드와 격자 후보 영역, 드롭 스냅/복귀 애니메이션, 경계 스크롤, 포인터 취소 및 Esc 처리. reduced-motion 설정 존중. 신규 라이브러리 미도입.
- `ChapterWorkspace.tsx` / `platform.css`: 기존 HTML5 드래그 이벤트를 교체, Chapter/Moment/Template 제목의 아이콘 및 간격 추가. Chapter 상세 및 목록의 설명 문구는 숨김(데이터/편집 유지). 기존 그리드·크기 조절·편집 팝업·저장 구조 보존. 좁은 화면에서는 기존 세로 배치 및 수치 설정 유지.
- 검증: Git blob `63599c684a145f547ad0407847fee122a65fd6f4` 및 `c9c150768825ad2de45394814bd2683c69f230eb`와 일치하는 훅/모델 파일, 최소 React 타입 스텁 기반 strict TypeScript 검사 및 Node 좌표/충돌/경계 등 7개 검증 통과. 실제 React 의존성 및 브라우저 통합 검증은 미수행. PR #59는 사용자 승인 후 main 병합 완료.

![템플릿 드래그 배치 가능 및 불가 시안](images/tempo-v01/template-drag-feedback.svg)

시안은 실제 실행 캡처가 아닌 배치 피드백 명세다. 브라우저 탭 제목은 `Tempo`만 사용한다. 파비콘은 공식 WebP 로고의 책 심볼을 잘라 활용하며 원본 로고는 변경하지 않는다. `frontend/index.html` 제목 및 `public/favicon.svg` 연결. 브라우저 표시/캐시 갱신은 미검증.

## 13. 실시간 크기 조절 및 설정 ScrollSpy

템플릿 우측 하단 핸들은 이동과 동일한 Pointer Events/requestAnimationFrame 기반 크기 조절을 사용한다. 좌측 상단을 고정하고 미리보기 크기는 포인터를 따라 연속적으로 변경한다. 정수 칸 후보는 초록/빨강 점선과 W×H 및 변경 가능/불가로 표시하며, 양의 정수 칸·그리드 경계·충돌을 검사한다. 유효한 크기만 저장하고 불가/취소 시 기존 크기를 보존한다. 좁은 화면은 기존 숫자 설정을 유지한다.

Template 설정 팝업은 기본·디자인·연결을 한 화면에 연속 배치한다. 각 섹션은 Markdown 대제목처럼 제목 아래 구분선을 표시한다. 상단 세 메뉴는 스크롤 영역 밖에 고정하고 메뉴 클릭 시 해당 섹션으로 이동하며, 본문 스크롤 시 현재 섹션 메뉴를 활성화한다(ScrollSpy). 변경 적용과 하단 빨간 삭제 버튼은 유지한다. Chapter/Moment Drawer는 이번 범위에서 변경하지 않는다.

- `useTemplateDrag.ts`: move/resize 공통 처리, 포인터의 핸들 오프셋 보존, resizeCandidateAt 정수 크기 계산, 연속 픽셀 미리보기, 스냅/복귀 애니메이션, 기존 취소 및 저장 검증 공유.
- `ChapterWorkspace.tsx`: 이전 pointerup 기반 크기 계산 제거. 기존 TemplateEditor 필드를 세 섹션으로 연속 렌더링하고 독립 스크롤 영역 및 상단 활성 메뉴를 연결. 기존 팝업, 적용, 삭제 확인, 저장 구조 보존.
- `platform.css`: 크기 후보 애니메이션, 섹션 제목과 구분선, 메뉴 고정, 독립 스크롤, reduced-motion 지원.
- 검증: 실제 Git blob 0638531e7f1211f1e7a5baf10f90727a2c41e418 및 c9c150768825ad2de45394814bd2683c69f230eb와 일치하는 훅/모델 파일의 최소 React 타입 스텁 기반 strict TypeScript 검사 및 Node 10개 assertion(크기 유지/확장/최소 크기/오른쪽·아래 경계/겹침/인접/이동/반올림 등) 통과. 전체 React 빌드 및 브라우저 리사이즈/ScrollSpy 체감은 미검증. 기존 데이터 모델 및 Java/SQL 변경 없음.

## 14. 사진첩형 Sidebar 토글 및 계정 환경설정 통합

Sidebar 접기/펼치기 버튼은 햄버거 대신 사진첩 심볼을 사용한다. Sidebar가 열리면 펼쳐진 사진첩, 접히면 닫힌 사진첩을 표시하고 상태 전환에 짧은 애니메이션을 적용한다. 공식 Tempo 로고는 그대로 유지한다. 전역 환경설정 진입은 우측 상단 계정 팝업으로 일원화하며 Sidebar 고정 설정 및 설정 바로가기 추가를 제거한다. 기존 설정 바로가기도 목록에서 제외하되 실제 설정값 및 다른 바로가기는 보존한다.

- `Workspace.tsx`: 상태별 선형 사진첩 아이콘, 기존 menu 상태 및 aria-expanded/aria-controls 유지, Sidebar 환경설정 메뉴 제거, 환경설정 바로가기 필터링 및 추가 목록 제외. 우측 계정 팝업의 환경설정 이동 로직은 변경하지 않는다.
- `workspace.css`: 짧은 교차 페이드/책 펼침 느낌의 전환, 키보드 포커스 및 reduced-motion 대응.
- 검증: 소스 정적 대조 및 변경 범위 확인. 전체 React 빌드 및 실제 브라우저 애니메이션은 미검증.

## 15. Chapter Moment 보기 전환

Chapter 상세 우측 상단의 톱니바퀴 왼쪽에 GitHub식 보기 전환 아이콘 3개를 그룹으로 배치한다. 창형(WINDOW)은 기존 전체 Moment 작업 공간, 리스트형(LIST)은 제목·템플릿 수·유형의 한 줄 목록, 요약형(SUMMARY)은 실제 템플릿 배치 축소 도식과 개수의 카드 모음이다. 리스트형/요약형은 선택한 Moment 하나를 펼쳐 기존 전체 편집 화면에서 Calendar/DataBox, 배치 이동·리사이즈·설정을 사용한다. Chapter별 보기 방식(momentView)은 선택적 프론트엔드 저장 필드로 보존하고 보기 방식 미지정 데이터는 LIST가 기본이며 명시적인 기존 선택은 보존한다. 보기 변경은 기록 내용, 정수 좌표, 수정 시각을 바꾸지 않는다. 탭형(집중 작업)과 타임라인형(시간순 기록)은 후속 후보이며 현재 구현하지 않는다.

- `workspaceModel.ts`: 선택적 Chapter.momentView와 안전한 기본값 조회. 기존 스토리지 키와 버전 유지.
- `ChapterWorkspace.tsx`: 3개 아이콘의 접근 가능한 선택 그룹, 실제 템플릿 개수 및 유형 표시, 요약 카드의 좌표 기반 축소 도식, 펼침 상태 및 기존 편집 UI 재사용. 보기 변경 중 진행 중인 드래그 및 팝업을 종료한다.
- `platform.css`: GitHub형 아이콘 그룹, 리스트 밀도 및 반응형 요약 카드. 펼친 요약 카드는 전체 폭을 사용한다.
- 검증: 코드와 변경 범위 정적 대조. 실제 React 전체 빌드와 브라우저 테스트 미검증. Java/SQL/DB 변경 및 운영 배포 없음.

## 16. Moment 고정 정사각형 캔버스 및 크기 조절 경계

Moment의 X/Y 칸 수는 고정된 캔버스 경계이다. 렌더링 단계부터 전체 X×Y를 유지하며 템플릿 이동·크기 조절 중에도 행/열/캔버스 크기를 변경하지 않는다. 모든 셀은 동일한 가로·세로 길이의 정사각형이고, 가로·세로 간격도 동일한 8px을 사용한다. 배율은 가용 폭 안에서 공통 셀 크기에 적용하고 100%를 넘는 폭은 제한한다. 최소 셀 크기는 고정하지 않으며 간격은 최대 8px 범위에서 축소한다. Moment 내부 높이 제한과 가로·세로 스크롤을 제거하여 설정된 전체 X×Y 영역을 페이지에 표시한다. 이동 중 격자와 스냅 계산은 동일한 셀 간격을 사용하며, 크기 조절 미리보기는 캔버스 경계를 넘지 않는다. 경계 초과·충돌·양의 정수 칸 조건 위반 시 빨간 표시 및 기존 배치 유지. 드래그 중 Moment 및 페이지 자동 스크롤은 사용하지 않는다. 일반 페이지 스크롤은 유지한다. 기존 모바일 핸들 제한 및 숫자 설정은 유지하되 배치 자체는 정사각형 캔버스를 유지한다.

- `ChapterWorkspace.tsx`: 콘텐츠 사용 행 수 대신 설정된 전체 X/Y를 렌더링한다. 요약형 배치 도식도 실제 X/Y 비율을 유지한다.
- `platform.css`: 동일한 셀 길이와 간격, 고정 캔버스 폭/높이, 독립 스크롤 영역. 기존 좁은 화면 세로 재배치 스타일 제거. 후보 배치 표시는 캔버스 내부에 고정한다.
- `useTemplateDrag.ts`: 드래그 시작 시 행 수 강제 확대 및 페이지 자동 스크롤 제거. 공통 정사각형 스냅 간격, 미리보기 경계 제한, 내부 스크롤 및 화면 크기 변경 시 취소. 기존 validLayout 및 저장 데이터 유지.
- 검증: Git blob 58939e7405693b9abb24274f67db7705b9f02289 및 1abffca47826c1367f2dbe079bb4818672e14823과 동일한 훅/모델의 strict TypeScript 검사(React 타입 스텁) 성공. 격리 Chromium 테스트에서 실제 컴파일된 훅(React 훅 스텁)과 변경 CSS를 사용해 유효 3×3 리사이즈, 화면 밖 드롭 거부 및 페이지 스크롤/캔버스 크기 유지, 충돌 드롭 거부, 10/24열, 6~1020행, 50/100/150% 배율, 390px 화면의 정사각형 및 뷰포트 경계를 확인했다. 전체 React 빌드 및 실제 앱 통합 테스트는 미수행. Java/SQL/DB 변경 없음.

## 17. 템플릿 자유 크기 및 콘텐츠 비율, 편집 메뉴 개선

Calendar/DataBox의 유형별 최소·최대 W/H 칸 제한을 폐지한다. 초기 크기만 Calendar 6×4, DataBox 4×4로 유지한다. 양의 정수 칸(최소 1칸), Moment 고정 경계, 다른 템플릿과 충돌하지 않는 조건만 공통으로 검사한다. 직접 배치 수치는 키보드·모바일용 접힌 상세 항목으로 유지한다. 설정 디자인에 '내부 요소 비율 유지' 체크박스를 추가한다(TemplateInstance.style.proportionalContent, 이전 데이터 및 신규 기본값 false). 체크 시 외곽 비율은 고정하지 않고 실제 콘텐츠 영역의 가용 폭·높이에 따라 글자·버튼·표 등을 공통 배율로 조절한다. 초기 구현 기준은 360×260px에서 100%, 85~140%의 콘텐츠 확대·축소 범위이며, 최소 가독성 이하 축소 대신 내부 스크롤과 소형 카드의 간소화 헤더를 사용한다. 크게 늘릴 때는 과도한 확대를 제한하고 콘텐츠 재배치를 허용한다. 이는 시각 검증 후 조정 가능한 초기 배율이며 고정된 카드 크기 제한이 아니다.

Chapter 우상단의 Moment 추가 버튼은 톱니바퀴 바로 옆에 독립 배치한다. 설정 메뉴는 수정/공유에 아이콘을 표시하고 공유는 비활성 유지한다. Template 설정 팝업 기본 폭은 420px(기존 320px), 화면 폭에 맞춰 제한한다. 상단 기본/디자인/연결 ScrollSpy 유지, 고정 하단에는 변경 적용만 배치한다. 빨간 삭제 버튼은 연결 섹션 이후 스크롤 문서 최하단으로 이동하고 삭제 확인을 유지한다.

- `workspaceModel.ts`: 초기 배치 크기와 유효 배치 조건 분리. 구버전 로컬 저장 호환 및 신규 크기의 복원. 선택적 style.proportionalContent와 contentScale 함수.
- `useTemplateDrag.ts`: 종류별 크기 상한 제거, 고정 Moment 경계와 기존 충돌 검증 유지, 실제 카드와 드래그 미리보기 공통 콘텐츠 배율 측정.
- `ChapterWorkspace.tsx` / `platform.css`: ResizeObserver 및 콘텐츠 zoom, 소형 카드 헤더·스크롤, 체크박스 저장, 직접 배치 상세 항목, 420px 편집 팝업, 스크롤 삭제와 고정 적용, Chapter의 Moment 추가 버튼·수정/공유 아이콘.
- 검증: Git blob 622d287a1f0f1e435cd8b540a6d18f8cbed842e6 / 1e8aa9872c0accc2453adf605fd5334365c9235b와 동일한 모델/드래그 훅 strict TypeScript 검사(React 타입 스텁) 및 Node 10개 assertion 통과. 격리 Chromium에서 실제 컴파일 훅의 정상 리사이즈, 경계/충돌 거부 및 고정 정사각형 캔버스 회귀 검증 통과. 전체 React 빌드와 실제 앱 콘텐츠 확대·축소 및 팝업 통합 검증은 미수행. Java/SQL/DB 및 배포 설정 변경 없음.

## 18. Chapter 목록 보기와 공통 Moment 헤더

Moment 창형도 펼친 리스트형과 동일한 제목·템플릿 수·유형 요약 및 하단 구분선을 사용한다. 창형은 항상 펼쳐져 있으며 접기 버튼이 없다. My Chapters 목록의 우측 상단에도 리스트형/창형/요약형 아이콘 그룹을 표시한다. 리스트형(기본)은 기존 Chapter 목록, 창형은 Chapter별 내부 Moment 이름·템플릿 수, 요약형은 Moment 배치 축소 도식 카드이다. 모든 보기에서 검색·정렬·Chapter 열기를 유지하며 선택한 목록 보기 방식은 별도 로컬 키 tempo:workspace:chapter-view:v1에 저장한다. Chapter 내부 Moment의 보기 방식과는 독립적이다. Chapter/Moment 공통 배율 설정은 50~150% 범위에서 10% 단위 선택으로 변경하되 기존 비정규 배율값은 명시적으로 바꾸기 전까지 보존한다. Template 설정 팝업 및 Chapter/Moment Drawer는 변경 적용의 유효성 검사를 통과하고 상태가 반영되면 닫으며, 검증 실패 시 오류를 표시하고 열린 상태를 유지한다.

- `ChapterWorkspace.tsx`: 공통 MomentOverview 헤더, My Chapters의 보기 선택 및 실제 Moment 기반 미리보기, 배율 선택값, 변경 적용 후 편집창 닫기.
- `platform.css`: 창형 구분선, Chapter 목록의 창형/요약형 카드 및 반응형 배치.
- 기존 데이터 모델, 좌표 및 크기 검증, 저장 키, 백엔드는 유지한다. 전체 React 빌드와 실제 브라우저 통합 동작은 미검증.

## 19. Moment 폭 맞춤 및 리스트형 기본 보기

보기 전환 순서는 리스트형 → 창형 → 요약형이며, My Chapters 및 Chapter 내부 Moment 모두 명시적 선택이 없으면 리스트형을 기본으로 사용한다. 기존 명시적 보기 선택은 보존한다. Moment 캔버스는 전체 X×Y 정사각형 그리드를 가용 폭 안에 맞추고 가로 스크롤 및 가로 자동 스크롤을 사용하지 않는다. 세로 내부 스크롤도 제거하고 설정된 전체 캔버스 높이를 페이지에 표시한다. 배율은 가용 폭을 초과하지 않도록 제한하므로 100% 초과 설정은 폭 맞춤에서 시각적 확대가 제한된다. 고정 36px 최소 셀 크기는 폐지하고 좁은 화면에서는 간격도 최대 8px 범위에서 줄여 전체 열을 표시한다. 저장된 배율·좌표·크기와 기존 경계/충돌 규칙은 변경하지 않는다.

- 검증: 변경 CSS 규칙을 격리 Chromium에서 144개 조합(가용 폭 220/390/750/1100px, 열 4/10/24, 행 3/41/1020, 배율 50/90/100/150%)으로 검사하여 셀 가로·세로 일치, 양의 셀 크기, 가로 넘침 없음 확인. 전체 React 빌드 및 앱 통합 테스트는 미수행.

## 20. Moment 내부 세로 스크롤 제거

- `platform.css`: Moment 그리드 래퍼의 최대 높이 및 스크롤바 공간 제거. 가로는 clip, 세로는 visible로 전체 고정 캔버스 높이를 자연스럽게 표시한다. 일반 페이지 스크롤 및 템플릿 내부 콘텐츠 스크롤은 유지한다.
- `useTemplateDrag.ts`: Moment 내부 자동 스크롤 제거. 기존 좌표, 정사각형 스냅, 충돌 검증과 크기 제한 없는 템플릿 배치는 유지한다. 페이지 자동 스크롤은 추가하지 않는다.
- 검증: 변경된 CSS 규칙을 격리 Chromium에서 144개 폭/열/행/배율 조합으로 검사. 정사각형 셀, 가로 넘침 없음, 전체 높이 표시, Moment scrollTop=0 및 긴 88개 조합의 페이지 높이 확장 확인. 전체 React 빌드 및 실제 앱 통합 테스트 미수행.

## 21. TextBox 및 유효 경계 드롭

TextBox는 Calendar/DataBox와 동등한 독립 Template 유형(TEXTBOX)으로 추가한다. Moment의 + TextBox 버튼으로 생성하고 초기 크기는 6×2(가용 칸에 맞춤), 내용은 PreviewContent.text의 일반 텍스트로 최대 20,000자, 줄바꿈과 브라우저 자동 저장을 지원한다. 기존 공통 배치·크기·디자인·비율 옵션·삭제 확인을 재사용한다. Calendar/DataBox 및 구버전 데이터는 유지한다. 드래그 이동은 포인터가 Moment/Chapter 영역을 벗어나더라도 원래 Moment 내 가장 가까운 경계 정수 좌표로 보정하고 보정 위치가 유효하면 초록색 표시 및 드롭을 허용한다. 충돌하면 거부하며 다른 템플릿 자동 이동 및 Moment 간 이동/확장은 하지 않는다. 최신 크기 조절 정책도 동일한 경계 보정을 적용한다.

페이지화 설계 후보: 현재 그리드 편집 구조는 유지하고 향후 Chapter 열람 모드에서 편집 버튼/격자를 숨기며 Moment 순서대로 문서처럼 표시한다. TextBox 자동 높이와 그리드·문서 블록 혼합 배치는 후속 검토 사항이며 이번에 페이지 모드나 DB 스키마를 구현하지 않는다.

- `workspaceModel.ts`: TEXTBOX, 초기 크기, text 저장 검증 및 clampMove 함수.
- `PreviewTemplates.tsx`, `ChapterWorkspace.tsx`, `platform.css`: 텍스트 입력 UI 및 공통 템플릿 설정·요약 연결.
- `useTemplateDrag.ts`: 이동 후보를 먼저 경계에 보정하고 같은 후보를 미리보기 및 커밋 검증에 사용. 당시 리사이즈 정책 유지(최신 경계 보정 정책으로 변경).
- 검증: 실제 Git blob 900822e15a1c86ea926ed1071143056aaf042ee1 / 2ac0c5a6025b79b495668530361f9ebbfd2f46f1과 일치하는 모델·훅 strict TypeScript 검사(React 타입 스텁), Node 신규 생성/텍스트 저장 복원/기존 데이터/경계 보정/충돌/잘못된 텍스트 거부 테스트 통과. 전체 React 빌드 및 브라우저 통합 테스트 미수행.

## 22. 리사이즈 경계 보정 및 유효 표시 수정

이동과 크기 조절 모두 포인터가 Moment 밖으로 나가더라도 보정된 실제 배치 후보로 판정한다. 크기 조절은 좌측 상단을 고정하고 W/H를 1칸~남은 열/행 범위로 보정한다. 예: X=0인 24열 Moment에서 25×6 요청은 24×6으로 보정된다. 보정된 크기·좌표를 점선, 상태 문구 및 드롭 저장에 공통 사용하며, 충돌이 없으면 초록색 및 적용, 충돌하면 빨간색 및 기존 배치 유지. Moment 확장·자동 스크롤·다른 카드 밀어내기는 하지 않는다.

- `workspaceModel.ts`: `clampResize` 추가. `useTemplateDrag.ts`: 크기 조절 후보를 먼저 보정하고 포인터의 캔버스 내부 여부 검사를 제거한다. 실제 후보의 크기/색/저장 판정 일치. 미리보기의 최소 크기는 정사각형 셀 한 칸으로 조정한다.
- 검증: 변경된 좌표 계산 함수 및 기존 충돌 검사 함수 발췌본의 strict TypeScript 컴파일, Node 9개 테스트 통과(25×6→24×6, 우측/하단 경계, 원점 유지, 최소 1칸, 충돌 거부, 정상 크기 유지, 이동 회귀, 포인터 좌표 변환). 전체 React 빌드 및 실제 브라우저 포인터 통합 테스트 미수행.

## 23. 혼합 문서와 전체 Markdown 편집 (과거 이력 — 현재 미적용)

최신 확정: Moment는 순서 있는 MARKDOWN/GRID 블록 문서로 구성한다. 기본 혼합 편집은 일반 Markdown을 테두리 없이 렌더링하고 직접 수정하며, 기존 Calendar/DataBox/TextBox 그리드·설정·이동·크기 조절을 재사용한다. 별도 열람 모드는 두지 않는다. Grid의 실제 표시 높이는 내부 템플릿 마지막 행으로 계산하고 설정한 최대 행 범위 내에서 드래그 중 높이를 변경해 뒤 문서를 재배치한다. 각 Grid의 정수 좌표 및 충돌 검사는 해당 Grid 안에서만 적용한다. 기존 Moment는 main Grid로 호환하고 ID, 데이터, 좌표는 보존한다. 문서 이동 핸들(↕)로 같은 Moment의 다른 Grid 또는 Markdown 문단에 드롭한다. 문단 중앙은 위/아래 삽입, 좌우는 독립 Grid의 float로 문단과 실제 줄바꿈; 문단 단위로 분리하며 임의 문자 위치 삽입은 지원하지 않는다. Grid 너비 25~75% 드래그 조절 및 드롭 위치에 따른 좌우/독립 배치, 좁은 화면 세로 배치. 기존 그리드 이동 핸들은 내부 이동 전용. 전체 Markdown 모드는 단일 소스 문서에 {grid id:... align:full width:100%}, {template:ID type:CALENDAR x:0 y:0 width:6 height:4}, {/grid} 확장 문법으로 배치를 표현한다. 동일 구조를 검증 후 적용하며 기존 템플릿의 참조 누락·중복·잘못된 유형·충돌을 거부한다. 템플릿 생성/삭제 및 상세 내용 편집은 혼합 모드에서 한다. 기본 Markdown 렌더링은 제목, 문단, 강조, 목록, 인용, 코드, HTTP(S) 링크, 구분선의 제한된 문법이며 HTML/JS 실행 금지. Backend/DB 변경 없음; 향후 블록 및 유형별 엔티티 설계 검토.

- 변경: `workspaceModel.ts`, `documentModel.ts`, `MomentDocument.tsx`, `ChapterWorkspace.tsx`, `useTemplateDrag.ts`, `platform.css`. 이전 단일 고정 높이 정책을 문서 흐름으로 전환한다.
- 검증: 실제 Git blob d0951069889c01a8b4fb65f480164159b53fca76와 일치하는 documentModel.ts 및 workspaceModel의 관련 발췌 코드 strict TS 컴파일 및 Node 12개 테스트 통과. 기존 main Grid 호환, 독립 Grid 충돌 범위, Markdown 왕복, 코드 펜스, 중복/누락/범위/충돌 거부, 문단 분할과 템플릿 데이터 유지, 빈 Grid 제거, 자동 행 계산. 전체 React 빌드 및 브라우저 포인터/HTML Drag 통합 테스트는 미수행(로컬 환경에서 GitHub 접근 불가).

## 24. GitHub 협업 및 다음 작업

- [PR #49](https://github.com/KLJ-Dev/Tempo/pull/49)의 병합 상태 및 최신 디자인 문서 브랜치를 작업 시작 시 다시 확인한다. PR #49와 메인 UI PR #52는 main 병합 완료. 후속 작업은 최신 main을 기준으로 한다. 중복 PR/충돌을 방지하고 실제 개발은 별도 브랜치에서 진행한다.
- Issue #50에 결정·검증을 누적한다. 전체 설계 Issue는 아직 종료하지 않는다. STEP 01 세부 화면과 STEP 02~05의 기능 우선순위/ERD/API/개발 순서가 남아 있다.
- 사용자 승인 전 main 병합·배포 금지. 백엔드/DB/기존 데이터 변경은 별도 승인. PR은 한글로 변경 파일, 이유, 전후 차이, 영향 범위, 테스트 및 미검증 사항을 명시한다.
- 프론트엔드 전용 새 채팅/Work는 이 문서와 [제작지시서](../제작지시서.md)를 기준으로 시작한다. 기존 IdeaNote 및 Issue의 모든 제안을 확정된 기능으로 해석하지 않는다.


## 25. 문서 흐름 및 버튼 인접 팝업 (과거 이력 — 현재 미적용)

**최신 사용자 확정 — 문서 흐름과 버튼 인접 편집 팝업:** 혼합형은 일반 Markdown 문서와 템플릿을 같은 흐름에 둔다. 글쓰기는 문서 경계마다 제공하며 본문에는 테두리 있는 Markdown 카드/입력창을 기본 노출하지 않는다. 연필 또는 본문 더블클릭으로 버튼 인접 팝업에서 작성·수정 후 적용한다. 문서 이동 핸들(↕)로 문단 좌우(텍스트 자동 줄바꿈), 문단 사이/블록 경계(독립 Grid), 다른 Grid(기존 충돌 검사)로 드롭한다. 기존 내부 그리드 이동·리사이즈는 유지하고, 좌우 float의 바깥 너비 핸들로 25~75% 폭을 조절한다. 혼합형에서 왼쪽/오른쪽/독립 배치 선택 버튼·드롭다운 및 너비 슬라이더는 제공하지 않는다. 배치는 드롭 위치만으로 결정한다(전체 Markdown 직접 편집은 유지). 팝오버는 버튼 우측 우선, 공간 부족 시 좌측 또는 위/아래로 보정하며 배경 오버레이를 사용하지 않는다. Chapter 수정 메뉴는 닫힌 뒤에도 유지되는 톱니바퀴 버튼에 연결한다. 텍스트/문서 높이 자동 확장, 좁은 화면은 세로 배치. 전체 Markdown은 기존 Grid 문법 및 단일 float용 `{template:ID align:right width:45% height:6 grid:GRID_ID}`를 지원한다. height는 그리드 행 단위이며 grid는 기존 블록 식별자(생략 가능)다. 일반 Markdown 본문은 그대로 유지하고 기존 템플릿 ID·데이터·좌표·충돌 검증·저장 키를 보존한다. Chapter/Moment/Template/Grid/Markdown/일정/DataBox 열 편집 버튼은 클릭한 버튼 인접 비모달 팝오버(배경색/본문 폭 유지, 외부 클릭/Esc/닫기, 기존 폼 검증 유지)로 통일한다. Chapter 톱니바퀴 메뉴 등 단순 탐색 메뉴는 기존 팝오버를 유지한다. DataBox 셀 직접 입력과 TextBox 직접 입력도 유지한다. 데스크톱 문서 간 이동은 기존 HTML Drag 핸들, Grid 내부 이동은 기존 Pointer 핸들로 분리되며 터치 문서 이동과 임의 문자 위치 삽입은 미지원. 전체 Markdown 편집은 모드 전환형이며 별도 수정 버튼이 아니다. 전체 React 빌드/브라우저 검증 미수행.

이 절과 23절은 후속 Work에서 재설계할 아이디어 및 당시 구현 이력이다. 현재 코드는 PR #70의 고정 Grid 버전이며 이전 검증 기록은 당시 버전에 한한다.
