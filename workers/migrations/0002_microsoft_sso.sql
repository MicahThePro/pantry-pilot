-- Link Microsoft Entra accounts to PantryPilot users (SSO alongside email/password).

ALTER TABLE users ADD COLUMN microsoft_oid TEXT;

CREATE UNIQUE INDEX idx_users_microsoft_oid
  ON users (microsoft_oid)
  WHERE microsoft_oid IS NOT NULL;
