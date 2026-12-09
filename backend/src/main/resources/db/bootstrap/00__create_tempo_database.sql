-- Tempo 전용 로그인 계정 생성
CREATE ROLE tempo_user WITH LOGIN;

-- 비밀번호 설정
ALTER ROLE tempo_user
    PASSWORD '2jung$sql';

-- Tempo 데이터베이스 생성
-- OWNER: 데이터베이스 소유자
-- ENCODING: 문자 인코딩 방식
CREATE DATABASE tempo_user
    OWNER tempo_user
    ENCODING 'UTF8';



