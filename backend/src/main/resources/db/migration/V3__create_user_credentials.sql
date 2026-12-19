CREATE TABLE user_credentials (
     user_id         UUID            PRIMARY KEY,
     login_email     VARCHAR(254)    NOT NULL UNIQUE,
     password_hash   VARCHAR(255)    NOT NULL,
     email_verified  BOOLEAN         NOT NULL DEFAULT FALSE,
     created_at      TIMESTAMPTZ     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at      TIMESTAMPTZ     NOT NULL DEFAULT CURRENT_TIMESTAMP,

     CONSTRAINT user_credentials_fk FOREIGN KEY(user_id) REFERENCES users(id)
);