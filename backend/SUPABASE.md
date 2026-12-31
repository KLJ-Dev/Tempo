# Supabase PostgreSQL 연결 및 Flyway 실행

## 1. 연결 구성

기존 로컬 PostgreSQL은 기본 프로필과 `public` 스키마를 그대로 사용합니다. 운영 또는 Supabase 연결 시에만 `supabase` 프로필을 지정합니다. 두 앱이 동일 Supabase 프로젝트를 사용하더라도 Tempo는 `tempo`, JobSearcher는 `jobsearcher` 스키마로 구분합니다. 별도 Supabase 프로젝트에서도 동일한 설정을 사용합니다. 이는 이름 공간 분리이며 DB 권한 분리를 대체하지 않습니다. 운영 계정은 가능하면 각 앱의 전용 역할을 구성하고 해당 스키마에 필요한 권한만 부여합니다. Supabase Data API의 공개 스키마에 앱 스키마를 추가하지 않습니다.

Supabase Dashboard → Connect → Session pooler에서 호스트, DB명, 사용자명을 확인합니다. IPv4 환경에서 일반적인 Spring Boot + HikariCP/Flyway 연결은 Session pooler(5432)를 사용합니다. IPv6 연결이 가능하면 Direct connection도 가능합니다. Transaction pooler(6543)는 사용하지 않습니다. Database Settings에서 공식 서버 CA 인증서를 확보합니다.

## 2. 실행 환경변수

IntelliJ Run → Edit Configurations → Environment variables 또는 Azure App Service → Environment variables에 각각 입력합니다. 아래는 **예시**이며 실제 값은 Dashboard와 일치시킵니다. `sslrootcert`는 실행 서버에서 읽을 수 있는 CA 인증서 경로입니다(공백 등 URL 특수문자는 인코딩). JDBC URL에 비밀번호를 포함하지 않습니다.

| 변수 | 설정값 |
|---|---|
| SPRING_PROFILES_ACTIVE | supabase |
| TEMPO_DB_URL | `jdbc:postgresql://POOLER_HOST:5432/postgres?sslmode=verify-full&sslrootcert=/absolute/path/to/supabase-ca.cer` |
| TEMPO_DB_USER | Dashboard Session pooler 사용자명(예: `postgres.PROJECT_REF`; 전용 역할 사용 시 해당 접속 사용자명) |
| TEMPO_DB_PASSWORD | 실제 DB 계정 비밀번호(환경변수 값으로 직접 입력) |

환경변수 GUI에는 비밀번호를 그대로 입력합니다. PowerShell/Bash에서 입력할 때는 달러 기호 등 특수문자 해석에 유의하고 작은따옴표로 감쌉니다. 실제 값은 Git/SQL/로그/프론트엔드에 기록하지 않습니다. Spring Boot는 .env 파일을 자동으로 읽지 않으므로 실제 프로세스 환경변수로 주입합니다. 로컬 DB로 돌아갈 때는 supabase 프로필과 해당 접속 환경변수를 해제하고 기존 로컬 비밀번호를 지정합니다.

## 3. Flyway 마이그레이션

- 기존 V1~V6 파일은 수정하지 않습니다(기존 Flyway 이력 체크섬 보존).
- 비어 있는 새 스키마에 앱을 처음 실행하면 Flyway가 스키마를 생성하고 기존 V1~V6를 순서대로 적용합니다. 접속 역할에 스키마 생성 권한 또는 준비된 스키마에 대한 권한이 필요합니다. `tempo.flyway_schema_history`에서 결과를 확인합니다.
- JDBC 기본 스키마(Hikari), Hibernate 기본 스키마, Flyway 기본 스키마를 일치시킵니다. Hibernate는 `ddl-auto=validate`만 수행하며 Flyway clean은 비활성화합니다.
- Supabase에서 로컬 전용 `db/bootstrap/00_create_tempo_database.sql`을 실행하지 않습니다. 기존 PostgreSQL 데이터와 GitHub JSON을 자동 이전하지 않습니다. 기존 테이블이 이미 다른 스키마에 있다면 백업 및 이력 검토 후 별도로 이관해야 합니다. 이력 없이 기존 테이블이 있는 스키마에 baseline/repair/clean을 임의 실행하지 않습니다.

앱 시작 로그에서 Flyway 적용 및 Hibernate 검증이 성공하는지 확인하고 Supabase SQL Editor에서 다음 읽기 전용 쿼리로 이력을 확인합니다.

```sql
SELECT version, description, success
FROM tempo.flyway_schema_history
ORDER BY installed_rank;
```

이후 로그인/회원가입 및 Chapter/Folder/Moment CRUD를 검증합니다. 실제 Supabase 연결, 기존 데이터 이관 및 Azure 배포는 별도 검증 대상입니다.

참고: [Supabase PostgreSQL 접속](https://supabase.com/docs/guides/database/connecting-to-postgres), [SSL 설정](https://supabase.com/docs/guides/database/psql), [Flyway 기본 스키마](https://documentation.red-gate.com/flyway/reference/configuration/flyway-namespace/flyway-default-schema-setting).
