--1. Tempo 접속 계정 생성
CREATE ROLE tempo_user
    WITH LOGIN
    NOSUPERUSER
    NOCREATEDB
    NOCREATEROLE;

--2. Tempo 데이터베이스 생성
CREATE DATABASE tempo
    OWNER tempo_user
    ENCODING 'UTF8';