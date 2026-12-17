# Tempo

> **#203 사용자 확정 — Flow 내부 메뉴 간격:** Home·새 Chapter·검색과 즐겨찾기/Chapter 탐색 영역은 내부 구분선 없이 기존 4px 간격에 16px 초과 여백(총 20px)으로 분리한다. Flow/Social 사이의 기존 구분선, 각 그룹 접기, 메뉴 위치·기능, 라이트/다크 테마는 유지한다.


> **최신 확정 (#201) — 개인관리 핵심 Moments:** 신규 로컬 작업공간의 기본 구성은 개인관리 Chapter의 스케줄관리와 자금관리 두 Moment만 제공한다. 기존 로컬 작업공간은 백업한 뒤 두 양식을 1회 추가하고 기존 Moment/사용자 기록·설정은 삭제하지 않는다. 스케줄관리의 Calendar는 Today(상태/중요도/내용/비고)와 노트의 날짜별 행을 선택하고 Tasks는 전체 과제, Upcoming은 선택일 이후 및 미정 기한을 표시한다. Tasks/Upcoming의 D-Day는 선택일을 기준으로 계산한다. 자금관리는 기존 DataBox 기반의 수급·정산·예상소득·고정비·자산·대출 표 및 합계/잔액, 플랜 텍스트 박스를 제공한다. 범용 수식 엔진이나 반복 일정·서버 연동이 아닌 제한된 로컬 양식 계산 및 날짜 조회이며 실제 개인 데이터는 저장소에 포함하지 않는다. 브라우저 저장 데이터에는 coreRevision을 유지한다.


![Tempo 공식 로고](docs/images/tempo-v01/final-tempo-logo.webp)

**하루를 기록하고, 인생의 템포를 설계하다.**

사람마다 인생의 방향과 속도는 다릅니다. 자신만의 템포로 살아가며 그 여정의 모든 순간을 소중히 기록하는 것, 그것이 Tempo의 철학입니다.

Tempo는 일정 관리에서 출발하여 자신의 삶을 기록하고 관리하는 사용자 정의 개인 인생 기록 플랫폼으로 발전합니다. 먼저 개인용으로 충분히 활용할 수 있는 서비스부터 완성하고, 이후 데이터 기반 회고 및 선택적 성취 공유로 확장합니다.

인생은 시작과 끝보다 그 사이의 여정이 중요하다. Tempo는 가슴 뛰는 설렘, 몽글몽글한 감성, 멋지고 재미있는 역동적인 인생의 순간을 기록하는 공간을 지향한다. 감성은 장식적인 색상이 아니라 서체, 곡선, 테두리, 여백과 인터랙션에서 표현한다.

## 1. 제작 문서

| 문서 | 역할 |
|---|---|
| **[제작지시서.md](제작지시서.md)** | 제품 철학·사용자 설계 아이디어·UI/기능·ERD/API·기술 학습·개발 순서·검증의 단일 기준 |
| **[프론트엔드 제작지시서](docs/frontend-v01.md)** | 새 채팅/Work 인수인계, 구현 이력 및 테스트 참고(최신 기준은 제작지시서) |
| [Issue #50](https://github.com/KLJ-Dev/Tempo/issues/50) | 실제 설계 결정 및 후속 토론 |
| [과거 README 원문](https://github.com/KLJ-Dev/Tempo/blob/b19d7076976178a29eaae165ae20550ce149c875/README.md) | 기존 일정 관리 프로토타입, 화면/데이터 규칙, Excel, 배포 설정 및 개발 이력 |

작업 전 위 문서를 순서대로 확인합니다. 기능 범위의 이전 설명과 충돌하면 최신 제작지시서와 사용자 결정을 우선하되 실제 코드·데이터의 보존 및 호환성을 검토합니다.

## 2. 서비스 구조 및 초기 목표

**최신 서비스 구성 (#175):** 좌측 탐색기는 Johnny → Flow → Social → 내 계정 순이다. Flow는 기존 개인 작업 공간(Chapter/Folder/Moment/Template)을 그대로 제공하며 Social은 Home/Search/Explore/Shorts/DM/Notifications/Create/Profile 전부 비활성이다. Johnny는 빨간 상태 표시와 비활성 채팅 팝업만 제공하며 향후 자연어 기반 Flow 공간 구성·편집을 지원할 계획이다. Account/Flow/Social/Johnny 도메인 경계를 기준으로 회원 ERD를 후속 검토한다.

**최신 확정 (#165, #167, #169):** Chapter → 선택적 Folder → Moment → Template 구조를 사용한다. Home 아래 새 Chapter는 이름만 입력하며, Chapter/Folder 안에서 기존 5가지 Moment 양식을 선택한다. 기존 루트 기록은 기본 Chapter로 이관하고 기존 사용자 그룹은 Chapter로 유지한다. Moment는 제목 좌측 정렬, 모든 Moment에 Home 아이콘을 표시하며 지정된 항목만 강조한다. 목록 헤더 우측 보기 옵션 및 흰색 생성 버튼을 적용한다. 기존 UI 구조를 유지하고 공통 Light 색상은 `frontend/src/theme.css`로 관리한다. 빈 Chapter/Folder/즐겨찾기는 펼침 화살표를 숨기며 Chapter 간 드래그 순서 변경과 리스트/창형/요약 보기 전환을 지원한다. 탐색기 Chapter/Folder/Moment 및 즐겨찾기 항목은 호버 시 우측 `···`로 기존 우클릭 메뉴를 열 수 있다. 검색과 공유된 항목은 비활성, Projects 및 기존 그리드 메뉴와 진입 경로는 제거, 플러그인 연결은 비활성이다. [최신 회원 ERD 및 백엔드 개발 순서](제작지시서.md#00-최신-확정--탐색기-및-회원-도메인-issue-159)를 우선한다. User/UserSetting ERD → Java Entity/DTO → Azure PostgreSQL → Flyway → JPA CRUD → Spring Security/OAuth2/OIDC 순이며 기존 DB와 Java 소스는 보존한다.

**최신 확정 (#155) — Moment 및 텍스트 편집:** 독립 기록 페이지는 Moment/모먼트로 표시하며 #165에 따라 최상위 공간은 Chapter로 구분한다. 기존 Grid의 내부 Moment는 Group으로 표시한다. 저장 키·ID·기존 이름(사용자 작성 제목)·API 및 SQL 스키마는 호환성을 위해 유지한다. 향후 ERD/DDD 재설계 시 새 Moment는 구 Chapter에 대응하며 내부 Group은 기존 Grid 호환 구조로 검토한다. `textFormat`을 `text` 또는 `markdown`으로 명시한다. 새 일반 Text는 문자 그대로, 제목 및 Markdown 텍스트 박스는 읽기에서 렌더링하고 수정에서 원문을 표시한다. 기존 `kind:markdown`은 서식 구문으로 최초 분류하며 저장 이후 분류를 유지한다. 본 정책은 아래의 구 명칭 및 이전 편집 정책보다 우선한다.

```text
Tempo
└─ Account
   ├─ Chapter
   │  ├─ Moment (Home)
   │  │  ├─ Calendar
   │  │  ├─ DataBox (Today)
   │  │  └─ DataBox (Upcoming)
   │  └─ Folder (선택)
   │     └─ Moment ...
   └─ Chapter ...
```

- Moment: 웹페이지처럼 구성하는 독립 기록 화면. Template: 배치되는 실제 기능. Group: 기존 Grid 모드에서만 사용하는 내부 컨테이너.
- 예시 개편 시 기존 및 신규 하이브리드 로컬 환경을 일정 관리, 학습 노트, 가계부, 프로젝트 관리, 일상과 습관 예시 챕터 5종으로 최초 1회 교체한다. 기존 저장 JSON은 별도 백업 키에 보존하고, 교체 이후 편집/삭제/추가를 정상 저장한다. 예시 추가 버튼은 제거한다.
- DataBox 열 구조 잠금과 기본 Button(안내 메시지/동일 Chapter 이동)을 지원한다. 잠금은 행·셀 데이터 편집을 제한하지 않으며 서버 권한과는 별개다.
- 초기 템플릿은 Calendar와 DataBox 두 종류. 기본 하이브리드에는 TextBox/이미지/AI 및 CheckList, Timeline, Chart, Metric, Progress, Habit, D-Day, Timer, Gallery의 로컬 구현을 추가한다(Board 제외). 신규 DataBox는 빈 카드의 + 버튼에서 이미지 또는 테이블 양식을 선택합니다. 데이터 원본과 화면 인스턴스를 분리하고 일정 데이터를 복제하지 않습니다.
- 메인 UI의 시각 스타일은 Signature(1안)+Focus(3안) 결합형으로 사용자 선택 확정. 메인 UI는 5안 작업형(Chapter/Moment/Template 상세 수정은 버튼 인접 팝오버), 로그인/가입은 3안 좌우 분할형. 네이버·카카오·Google 계정 인증은 후속 기능입니다.
- Instagram 수준의 절제된 색상과 부드러운 조형을 적용합니다. 감성은 일기장, 몰입감은 Football Manager, 편의성은 iOS, 자유도는 Android를 참고합니다. 구체적인 UI 서체·디자인 토큰은 미확정입니다.
- 초기 범위: 계정·인증·설정, Header/Sidebar, Chapter/Moment 관리, 템플릿 자유 배치·설정, Calendar, DataBox, 공통 원본 참조/기본 필터, 통합 검색.
- 초기 제외/비활성: Recent Chapters(제거), 플러그인·사용자 조건식/수식/Transform·Likes(비활성), 공유·공동 편집·AI·소셜·고급 연결 기능(후속). 세부 범위는 제작지시서를 따릅니다.

![확정 메인 레이아웃 — 5안 작업형](docs/images/tempo-v01/approved-main-workspace.svg)

[로그인 좌우 분할형 재구성](docs/images/tempo-v01/approved-login-split.svg) · [기존 iOS풍 시안](docs/images/tempo-v01/ios-ui-direction.svg)

정적 재구성 시안입니다. 실제 구현 화면이 아닙니다. [전체 UI 시안](docs/images/tempo-v01/mvp-ui-overview.svg) · [데이터 연결 설정](docs/images/tempo-v01/data-connection.svg) · [조건부 디자인(후속)](docs/images/tempo-v01/condition-style-editor.svg).

**1주 로컬 MVP 목표(2026-12-19):** 로그인/회원가입, 메인 화면, Chapter/Moment/Template CRUD, Calendar/DataBox CRUD 및 실제 DB 연동. [최신 개발 순서](제작지시서.md#5-개발-로드맵--1주-로컬-mvp-목표)와 [1차 5개 Entity ERD 및 2차 확장 설계](제작지시서.md#3-erd--1차-구현-기준-5개-entity)을 참조합니다. 기존 V1~V4 SQL과 DB는 유지합니다. 최신 결정에 따라 DDD 원칙으로 회원가입·로그인 → 사용자 ID별 Chapter → 템플릿 및 텍스트 기본 기능 순서로 개발합니다. 기존 일정은 과거 목표로 보존하고 템플릿 상세 구현과 일정은 후속 검토합니다.

## 3. 기술 및 현재 구현 상태

| 영역 | 상태(문서 변경 전 main 기준) |
|---|---|
| Frontend | React 18 + TypeScript + Vite. 프론트엔드 1차 개편: 로그인/회원가입 분할 폼(입력 검증 및 미연동 안내), My Chapters 및 기본 Home 선택, Chapter/Moment/Template CRUD, Calendar 일정 및 DataBox 열·행·셀 로컬 CRUD, 가변 그리드 배치/크기 조절과 개별 Drawer 구현. Chapter 톱니바퀴 메뉴, Moment 우상단 연필·− 버튼, Template 버튼 인접 팝업 및 하단 빨간 삭제, X/Y 칸 수 및 배율(기본 10×12, 100%; X 4~24, Y 3~1020, 배율 50~150%), 접이식 Sidebar, 새로 만들기 우측 Chapter 팝업, 검색 비활성, 바로가기 하단 추가/제거, DataBox 빈 행 추가 제한. 새 저장 키 `tempo:workspace:preview:v1` 사용, 기존 기록은 별도 메뉴와 기존 저장 키로 보존. 실제 인증/API/DB 및 공통 DataSource 연동은 미구현. 전체 React 빌드/브라우저는 미검증. |
| Backend | Java 21, Gradle, Spring Boot 4.2.0(선언 기준), Web MVC/JDBC/PostgreSQL 드라이버. 일반 Java Entity 4개 존재. 현재 Repository/REST API/인증 구현 필요. |
| DB | users, user_settings, tasks, schedules V1~V4 SQL 존재. 로컬 DB 연결 성공은 사용자 보고이며 현행 실제 DB 및 스키마 검증 필요. |
| 설계 | 1차 User/UserSetting/Chapter/Moment/TemplateInstance. Calendar/DataBox는 공통 템플릿 유형. 2차 DataSource·일정·행/열 확장 설계 보존. 프론트엔드 개편 우선. |
| 검증 | 이번 작업에서 빌드, 브라우저, DB 연결 및 배포를 실행하지 않음. |

기존 기능(계층형 Task, 일정 메모, Excel 가져오기, 양력/음력, 기존 localStorage 데이터 등)은 과거 원문과 소스에 보존합니다. 최신 화면에 모두 즉시 추가하라는 의미는 아니며 전환 계획 없이 삭제하거나 데이터를 손실시키지 않습니다.

기존 그리드의 편집 정책: Chapter 우상단은 보기 전환, Moment 추가, 톱니바퀴를 표시(수정·공유 아이콘, 필요한 경우 기본 Home 지정, 공유 비활성, 하단 빨간 삭제). Template 헤더는 연필만 편집 버튼으로 표시하고 삭제는 버튼 인접 설정 팝업 최하단 빨간 버튼으로 분리. 삭제 확인 유지. Chapter/Moment 수정은 버튼 인접 팝오버로 표시합니다.

템플릿 이동 UI: 포인터를 따라가는 카드, 격자 스냅 및 초록/빨강 배치 가능 표시, 불가 위치 복귀. Chapter 제목 아이콘 및 여백 적용, 설명 문구는 화면에서 숨기고 기존 값은 보존.

[드래그 앤 드롭 시안](docs/images/tempo-v01/template-drag-feedback.svg). 브라우저 탭 제목은 `Tempo`만 사용한다. 파비콘은 공식 WebP 로고의 책 심볼을 잘라 활용하며 원본 로고는 변경하지 않는다.

템플릿 크기 조절도 실시간 미리보기와 배치 가능/불가 표시를 사용합니다. 설정 팝업은 기본·디자인·연결의 연속 섹션 및 스크롤 연동 메뉴로 구성합니다.

Sidebar는 사진첩 열림/닫힘 아이콘으로 상태를 나타내며, 환경설정은 우측 상단 계정 메뉴에서만 진입합니다.

Chapter에서 Moment의 리스트형·창형·요약형을 전환할 수 있습니다. 선택한 보기 방식은 Chapter별로 저장합니다.

Moment는 설정된 X×Y의 정사각형 고정 그리드를 사용하며, 이동·크기 조절 중 캔버스가 확장되지 않습니다. Moment 내부에는 가로·세로 스크롤을 두지 않고 전체 캔버스를 표시하며 페이지에서 스크롤합니다.

템플릿은 Moment 경계 안에서 자유롭게 크기를 변경하며, 디자인의 내부 요소 비율 유지 옵션으로 콘텐츠를 함께 확대·축소할 수 있습니다. 설정 팝업은 420px, 삭제는 스크롤 맨 아래에 배치합니다.

My Chapters 목록에도 리스트형·창형·요약형을 제공하며 Moment 구분 헤더를 통일합니다. 배율은 10% 단위 선택, 변경 적용 성공 시 편집창을 닫습니다.

Moment 내부 가로·세로 스크롤 없이 정사각형 그리드를 폭에 맞추며, 리스트형을 첫 번째 및 기본 보기로 사용합니다.

TextBox 일반 텍스트 템플릿 추가, 드래그 시 유효한 Moment 경계 위치 자동 보정. Chapter 페이지 열람 모드는 후속 설계 후보입니다.

템플릿 이동·크기 조절은 Moment 내부의 실제 보정된 후보를 기준으로 배치 가능 여부를 표시합니다.

> **현재 프론트엔드 — 문서 편집기 v7 ([#82](https://github.com/KLJ-Dev/Tempo/issues/82))** 읽기 화면에서는 보기 전환 아이콘을 숨긴다. 수정 또는 본문 더블클릭으로 편집을 시작하면 화면·Markdown 전환이 나타난다. 완료와 취소 모두 일반 화면으로 돌아간다. 기존 그리드는 왼쪽 메뉴 또는 `?workspace=grid`로 연다.

**최신 편집 구조 (#138):** 일반 Text를 포함한 모든 템플릿은 독립 ID와 좌표/너비/높이를 가진다. 가로 24분할·세로 4px 단위의 반응형 캔버스에서 이동 및 8방향 크기 조절, 충돌 방지, 포인터 추적과 배치 후보 표시를 지원한다. #144: 이동 중 빈 공간 자유 배치, 위·아래 삽입 시 충돌 요소 아래로 이동, 좌우 가장자리 삽입 시 기존 폭 분할, 주변 템플릿 실시간 재배치 미리보기 및 놓는 시점 일괄 저장을 지원한다. 취소/불가 시 원복한다. #146: 크기 확대 및 높이 맞춤 시에도 주변 템플릿을 확장 방향으로 연쇄 이동하며, 공간 부족 시 하향 재배치한다. 축소는 주변 위치를 유지하며 크기 조절 중 미리보기와 일괄 실행 취소를 지원한다. 일반 Text는 배경·테두리 없이 내부 여백을 좌우 6px/상하 3px로 조정한다(높이 32px 미만은 상하 1px, #142). TextBox는 기존 디자인을 유지한다. Markdown은 템플릿 내부 표현에 사용하며 글 감싸기 및 열 강제 배치를 하지 않는다. 편집 시 기존 Tempo의 우측 상단 이동 손잡이와 연필 수정 버튼을 한 그룹으로 사용하고, 템플릿 추가는 기존 상단 버튼을 사용한다 (#140). 기존 블록은 데이터·ID·연결을 보존해 변환하고 로컬 원본을 별도 백업한다. 기존 Grid 모드와 서버는 변경하지 않는다. 새 저장 키는 `tempo:workspace:hybrid:v2`이며 기존 v6 원본은 유지합니다.

> **이전 작업 이력 — 그리드 전용 버전 복원:** 혼합 Markdown 편집의 실제 UI가 기대와 달라 PR #71/#72에서 도입한 프론트엔드 코드를 PR #70 병합 시점(`6cbff8f`)의 그리드 전용 상태로 복원한다. Calendar/DataBox/TextBox, 기존 정사각형 그리드, 이동·리사이즈·경계 보정 및 당시의 설정 UI를 유지한다. 혼합 편집 아이디어와 시안은 향후 Work에서 재설계/재구현할 참고 자료로 보존한다. 아래 혼합형 요구는 구현 완료 상태가 아니며 현재 실행 기준은 기존 Grid이다. 기존 localStorage를 삭제하거나 변환하지 않는다. 혼합형에서 만든 복수 Grid의 좌표는 구버전에서 충돌하거나 Markdown 내용이 표시되지 않을 수 있으므로 브라우저 저장 데이터 백업 및 호환성 검증이 필요하다. 전체 빌드/브라우저 검증 및 배포 확인은 별도다.

[혼합형 후속 설계 — 제작지시서 1.5절](제작지시서.md#15-chapter-내부--grid-현행-기준-및-혼합형-후속-설계)

## 4. 프로젝트 및 개발 환경

```text
Tempo/
├── frontend/          # React + TypeScript
├── backend/           # Java + Spring Boot
├── docs/              # 프론트엔드 제작지시서 및 학습·UI 시안
├── README.md
├── 제작지시서.md
└── LICENSE
```

**DDD 원칙:** 업무 책임과 도메인 경계를 먼저 설계하고 기능별로 구현합니다. 기존 계층 구조는 유지하되 도메인별 패키지 구성을 검토하며, 자세한 규칙은 제작지시서 4.1절을 따릅니다. Controller(HTTP) → Service(업무/권한) → Repository(DB 접근). DTO는 외부 통신 계약, Model은 내부 업무 데이터, Entity는 저장 데이터 표현입니다. **사용자 확정: Spring Data JPA/Hibernate로 바로 개발합니다.** JDBC 및 JdbcTemplate은 기반 원리와 비교 학습 자료로 보존하며, 직접 CRUD 구현을 선행 조건으로 삼지 않습니다. 현재 JPA 의존성 및 매핑 전환은 후속 작업입니다. Flyway는 별도 스키마 버전 관리 도구이며 도입 시 실제 DB 확인이 필요합니다.

### 로컬 실행 및 배포 계획

```bash
cd frontend
npm install
npm run dev
# npm run build
```

Node.js 20 이상(기존 문서 기준). 백엔드는 backend의 Gradle Wrapper 및 Java 21을 사용합니다. Spring Boot 및 PostgreSQL 로컬 연결 설정은 제작지시서의 기술 학습 및 제작 과정 참고. 운영 목표는 Cloudflare 프론트엔드, Azure App Service 및 Azure PostgreSQL이며 실제 배포·비용·환경은 별도 확인합니다. 현재 배포 승인 또는 실행을 의미하지 않습니다.

## 5. AI 협업 및 코드 변경 관리

- 작업 전 README와 제작지시서 및 실제 소스 확인. 사용자 최종 결정권 존중.
- 프론트엔드는 GPT 중심, Java/Spring Boot/PostgreSQL은 사용자가 직접 개발·이해하는 기존 원칙 유지. Work에 전체 구현을 명시적으로 위임하는 경우에만 범위를 조정.
- 기존 문서에는 별도 브랜치/PR 우선과 채팅 내 PR 형식/직접 커밋 허용 조항이 혼재했다. 이번 통합 작업은 사용자 협업 원칙에 따라 별도 브랜치/실제 PR을 사용한다. 일반 작업의 직접 커밋 허용 여부는 명시적 사용자 지시를 확인하며, 승인 전 main 병합/배포하지 않는다.
- PR에는 변경 파일, 변경 전후, 이유, 영향, 테스트 결과/미검증, 한글 제목 및 커밋 메시지를 기록한다.
- 실제 실행하지 않은 테스트, 구현하지 않은 기능을 완료로 보고하지 않는다. 기존 코드의 무단 삭제 및 대규모 리팩터링, 운영 DB 변경은 금지한다.

### Issue 기반 작업 이력 관리

- 작업 요청을 받으면 구현 전에 해당 저장소의 Issue를 생성한다. 제목은 한 줄, 본문은 핵심 요구사항을 간결한 항목으로 기록한다.
- 동일 작업의 후속 요청은 기존 Issue에 결정·진행·변경 사항을 Comment로 누적하고, 별개 작업만 새 Issue로 등록한다.
- 시안을 선택하면 Issue Comment에 선택 번호·명칭과 이미지를 Markdown으로 표시한다. 원본이 없으면 정적 재구성임을 명시하고, 버전 관리 경로 또는 접근 권한이 유지되는 첨부 파일에 보존한다. 첨부 불가 시 사유를 기록한다.
- 병합 승인 전에는 Issue를 종료하지 않는다. 승인 후 실제 병합 결과, 주요 변경 및 검증 상태를 기록하고 작업 전체가 완료된 경우 종료한다. 미완료·실패 시 열린 상태를 유지한다.
- 문서는 한글로 간결하게 작성하고 민감정보나 비공개 로직을 기록하지 않는다. 기존 브랜치·PR 승인 규칙은 유지한다.

## 6. 라이선스

**Tempo는 독점 소프트웨어 프로젝트이며 오픈소스 라이선스를 부여하지 않습니다.**

공개 자료는 포트폴리오·기술 소개 목적입니다. 소스코드의 별도 이용은 정당한 권리자의 허락이 필요하며, 관련 법령과 GitHub 서비스 약관에 따라 허용되는 행위는 제외합니다. [LICENSE](LICENSE)를 참고합니다.
