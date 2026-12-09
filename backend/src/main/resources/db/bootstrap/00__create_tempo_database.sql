-- Tempo local PostgreSQL bootstrap (manual; NOT a Flyway migration).
-- Connect to database postgres as administrator (postgres).
-- Enable Auto Commit and execute each numbered statement separately.
-- Run once on a fresh local server. If the role or DB exists, inspect it
-- before proceeding; do not drop or overwrite existing data.

-- 1. Create the dedicated login role without embedding any password.
CREATE ROLE tempo_user WITH LOGIN;

-- 2. Set its password in pgAdmin: Login/Group Roles > tempo_user >
-- Properties > Definition > Password (or use psql \password tempo_user).
-- Do not commit the actual password to Git.

-- 3. Create database (must run outside a transaction block).
CREATE DATABASE tempo
    OWNER tempo_user
    ENCODING 'UTF8';

-- 4. Verify database, owner and encoding.
SELECT datname AS database_name,
       pg_get_userbyid(datdba) AS owner,
       pg_encoding_to_char(encoding) AS encoding
FROM pg_database
WHERE datname = 'tempo';

-- 5. Verify the login role exists and is not a superuser.
SELECT rolname, rolcanlogin, rolsuper
FROM pg_roles
WHERE rolname = 'tempo_user';

-- 6. Open a NEW connection to tempo as tempo_user, then run separately:
-- SELECT current_database(), current_user;
