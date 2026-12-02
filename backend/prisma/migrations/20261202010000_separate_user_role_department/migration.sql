-- Preserve effective access for accounts that previously stored a department as role.
UPDATE "users"
SET "departement" = CASE
      WHEN lower(trim("roleuser")) = 'ppc' THEN 'ppc'
      ELSE upper(trim("roleuser"))
    END,
    "roleuser" = 'user'
WHERE lower(trim("roleuser")) IN ('eng', 'it', 'ppc', 'qc');

UPDATE "users"
SET "roleuser" = CASE
      WHEN lower(trim("roleuser")) IN ('admin', 'superuser') THEN 'superuser'
      ELSE 'user'
    END
WHERE lower(trim("roleuser")) IN ('admin', 'superuser', 'user');
