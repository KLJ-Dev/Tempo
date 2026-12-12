# Tempo

**하루를 기록하고, 인생의 템포를 설계하다.**

사람마다 인생의 방향과 속도는 다릅니다. 자신만의 템포로 살아가며 그 여정의 모든 순간을 소중히 기록하는 것, 그것이 Tempo의 철학입니다.

Tempo는 일정 관리에서 출발하여 자신의 삶을 기록하고 관리하는 사용자 정의 개인 인생 기록 플랫폼으로 발전합니다. 먼저 개인용으로 충분히 활용할 수 있는 서비스부터 완성하고, 이후 데이터 기반 회고 및 선택적 성취 공유로 확장합니다.

## 1. 제작 문서

| 문서 | 역할 |
|---|---|
| **[제작지시서.md](제작지시서.md)** | 최신 통합 결론, 기능/UI 명세, ERD 후보, 코드 대조 및 Work 실행 기준 |
| [제작과정.md](제작과정.md) | 기존 Java/Spring Boot/PostgreSQL 학습 내용 및 최신 개발 순서 |
| [과거 README 원문](https://github.com/KLJ-Dev/Tempo/blob/b19d7076976178a29eaae165ae20550ce149c875/README.md) | 기존 일정 관리 프로토타입, 화면/데이터 규칙, Excel, 배포 설정 및 개발 이력 |

작업 전 위 문서를 순서대로 확인합니다. 기능 범위의 이전 설명과 충돌하면 최신 제작지시서와 사용자 결정을 우선하되 실제 코드·데이터의 보존 및 호환성을 검토합니다.

## 2. 서비스 구조 및 초기 목표

```text
Tempo
└─ Account
   ├─ Chapter (Home)
   │  └─ Moment
   │     ├─ Calendar
   │     ├─ DataBox (Today)
   │     └─ DataBox (Upcoming)
   └─ Chapter ...
```

- Chapter: 웹페이지처럼 구성하는 독립 화면. Moment: 내부 템플릿을 묶는 컨테이너. Template: 배치되는 실제 기능.
- 초기 템플릿은 Calendar와 DataBox 두 종류. 데이터 원본과 화면 인스턴스를 분리하고 일정 데이터를 복제하지 않습니다.
- 전체 UI는 iOS풍으로 통일합니다. GitHub/Claude/Anytype은 메뉴·화면 구성, Android는 정수 그리드 배치의 참고입니다.
- 초기 범위: 계정·인증·설정, Header/Sidebar, Chapter/Moment 관리, 템플릿 자유 배치·설정, Calendar, DataBox, 공통 원본 참조/기본 필터, 통합 검색.
- 초기 제외/비활성: Recent Chapters(제거), 플러그인·사용자 조건식/수식/Transform·Likes(비활성), 공유·공동 편집·AI·소셜·고급 연결 기능(후속). 세부 범위는 제작지시서를 따릅니다.

![아이폰풍 UI 방향](docs/images/tempo-v01/ios-ui-direction.svg)

정적 재구성 시안입니다. 실제 구현 화면이 아닙니다. [전체 UI 시안](docs/images/tempo-v01/mvp-ui-overview.svg) · [데이터 연결 설정](docs/images/tempo-v01/data-connection.svg) · [조건부 디자인(후속)](docs/images/tempo-v01/condition-style-editor.svg).

## 3. 기술 및 현재 구현 상태

| 영역 | 상태(문서 변경 전 main 기준) |
|---|---|
| Frontend | React 18 + TypeScript + Vite. 고정 업무관리/캘린더 및 localStorage 기반 기존 프로토타입 소스 존재. 새 Chapter UI는 아직 구현되지 않음. |
| Backend | Java 21, Gradle, Spring Boot 4.2.0(선언 기준), Web MVC/JDBC/PostgreSQL 드라이버. 일반 Java Entity 4개 존재. 현재 Repository/REST API/인증 구현 필요. |
| DB | users, user_settings, tasks, schedules V1~V4 SQL 존재. 로컬 DB 연결 성공은 사용자 보고이며 현행 실제 DB 및 스키마 검증 필요. |
| 설계 | 새 Chapter/Moment/TemplateInstance/DataBox/연결 모델은 ERD 후보. 구체적인 타입·FK·API는 구현 전 확정. |
| 검증 | 이번 작업에서 빌드, 브라우저, DB 연결 및 배포를 실행하지 않음. |

기존 기능(계층형 Task, 일정 메모, Excel 가져오기, 양력/음력, 기존 localStorage 데이터 등)은 과거 원문과 소스에 보존합니다. 최신 화면에 모두 즉시 추가하라는 의미는 아니며 전환 계획 없이 삭제하거나 데이터를 손실시키지 않습니다.

## 4. 프로젝트 및 개발 환경

```text
Tempo/
├── frontend/          # React + TypeScript
├── backend/           # Java + Spring Boot
├── docs/images/       # 학습 및 UI 시안
├── README.md
├── 제작지시서.md
├── 제작과정.md
└── LICENSE
```

Controller(HTTP) → Service(업무/권한) → Repository(DB 접근). DTO는 외부 통신 계약, Model은 내부 업무 데이터, Entity는 저장 데이터 표현입니다. JDBC로 먼저 학습하고 JdbcTemplate/JPA로 순차 확장합니다. Flyway는 별도 스키마 버전 관리 도구이며 도입 시 실제 DB 확인이 필요합니다.

### 로컬 실행 및 배포 계획

```bash
cd frontend
npm install
npm run dev
# npm run build
```

Node.js 20 이상(기존 문서 기준). 백엔드는 backend의 Gradle Wrapper 및 Java 21을 사용합니다. Spring Boot 및 PostgreSQL 로컬 연결 설정은 제작과정 참고. 운영 목표는 Cloudflare 프론트엔드, Azure App Service 및 Azure PostgreSQL이며 실제 배포·비용·환경은 별도 확인합니다. 현재 배포 승인 또는 실행을 의미하지 않습니다.

## 5. AI 협업 및 코드 변경 관리

- 작업 전 README와 제작지시서, 제작과정 및 실제 소스 확인. 사용자 최종 결정권 존중.
- 프론트엔드는 GPT 중심, Java/Spring Boot/PostgreSQL은 사용자가 직접 개발·이해하는 기존 원칙 유지. Work에 전체 구현을 명시적으로 위임하는 경우에만 범위를 조정.
- 기존 문서에는 별도 브랜치/PR 우선과 채팅 내 PR 형식/직접 커밋 허용 조항이 혼재했다. 이번 통합 작업은 사용자 협업 원칙에 따라 별도 브랜치/실제 PR을 사용한다. 일반 작업의 직접 커밋 허용 여부는 명시적 사용자 지시를 확인하며, 승인 전 main 병합/배포하지 않는다.
- PR에는 변경 파일, 변경 전후, 이유, 영향, 테스트 결과/미검증, 한글 제목 및 커밋 메시지를 기록한다.
- 실제 실행하지 않은 테스트, 구현하지 않은 기능을 완료로 보고하지 않는다. 기존 코드의 무단 삭제 및 대규모 리팩터링, 운영 DB 변경은 금지한다.

## 6. 라이선스

**Tempo는 독점 소프트웨어 프로젝트이며 오픈소스 라이선스를 부여하지 않습니다.**

공개 자료는 포트폴리오·기술 소개 목적입니다. 소스코드의 별도 이용은 정당한 권리자의 허락이 필요하며, 관련 법령과 GitHub 서비스 약관에 따라 허용되는 행위는 제외합니다. [LICENSE](LICENSE)를 참고합니다.
