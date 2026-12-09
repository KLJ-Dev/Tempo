-- ============================================================
-- Tempo PostgreSQL 초기 데이터베이스 구축 (최초 1회 수동 실행)
-- 접속: localhost:5432 / postgres 데이터베이스 / postgres 관리자
-- pgAdmin Query Tool에서 Auto Commit을 활성화하고 각 SQL을 개별 실행한다.
-- Flyway 자동 실행 대상이 아니다. 기존 계정이나 DB가 있으면 먼저 확인한다.
-- 기존 데이터를 삭제하거나 덮어쓰지 않는다.
-- ============================================================

-- 1. Tempo 전용 접속 계정 생성
-- CREATE ROLE: PostgreSQL 계정(역할)을 생성한다.
-- WITH LOGIN: 해당 역할에 서버 로그인 권한을 부여한다.
-- MSSQL의 CREATE LOGIN과 유사하며, 기본적으로 SUPERUSER 권한은 없다.
CREATE ROLE tempo_user WITH LOGIN;

-- 2. tempo_user 비밀번호 설정 (SQL 실행 전 별도 로컬 설정)
-- pgAdmin: Login/Group Roles > tempo_user > Properties > Definition > Password
-- 또는 psql에서 \password tempo_user 명령으로 비밀번호를 설정한다.
-- 실제 비밀번호는 공개 GitHub 저장소에 기록하지 않는다.
-- 비밀번호 설정 후에 3단계로 진행한다.

-- 3. Tempo 데이터베이스 생성
-- CREATE DATABASE: PostgreSQL 서버에 독립적인 데이터베이스를 생성한다.
-- OWNER: tempo_user를 데이터베이스 소유자로 지정한다.
-- ENCODING 'UTF8': 한글을 포함한 유니코드 데이터 저장을 지원한다.
-- 주의: CREATE DATABASE는 트랜잭션 내부에서 실행할 수 없다.
CREATE DATABASE tempo
    OWNER tempo_user
    ENCODING 'UTF8';

-- 4. 데이터베이스 생성 여부 및 설정 확인
-- pg_database: PostgreSQL의 데이터베이스 정보를 관리하는 시스템 카탈로그.
-- datname: 데이터베이스 이름.
-- pg_get_userbyid(datdba): 소유자 ID를 계정 이름으로 변환한다.
-- pg_encoding_to_char(encoding): 인코딩 ID를 문자 이름으로 변환한다.
-- WHERE: tempo 데이터베이스만 조회한다.
-- 기대 결과: tempo | tempo_user | UTF8
-- 결과가 없으면 DB가 생성되지 않은 상태이다.
SELECT datname AS database_name,
       pg_get_userbyid(datdba) AS owner,
       pg_encoding_to_char(encoding) AS encoding
FROM pg_database
WHERE datname = 'tempo';

-- 5. 사용자 계정 생성 여부 및 권한 확인
-- pg_roles: PostgreSQL의 역할 및 권한 정보를 조회하는 시스템 뷰.
-- rolname: 계정(역할) 이름.
-- rolcanlogin: 로그인 허용 여부.
-- rolsuper: 슈퍼유저 권한 보유 여부.
-- 기대 결과: tempo_user | true | false
-- 결과가 없으면 해당 역할이 생성되지 않은 상태이다.
SELECT rolname, rolcanlogin, rolsuper
FROM pg_roles
WHERE rolname = 'tempo_user';

-- 6. 실제 데이터베이스 접속 확인
-- 기존 postgres 관리자 연결이 아닌 tempo_user 계정으로 tempo DB에 새로 접속한다.
-- current_database(): 현재 접속 중인 데이터베이스 이름.
-- current_user: 현재 SQL 실행 권한을 가진 계정 이름.
-- 아래 주석을 해제하여 실행한다. 기대 결과: tempo | tempo_user
-- SELECT current_database(), current_user;
