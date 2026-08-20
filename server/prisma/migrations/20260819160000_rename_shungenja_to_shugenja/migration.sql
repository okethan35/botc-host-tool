-- Correct the Shugenja's name to the official spelling.
-- Done as a rename rather than leaving the seed to insert a new row: the seed
-- upserts roles by name, so without this the old "Shungenja" row would be
-- orphaned while still being referenced by any Player.roleId / ScriptRole
-- pointing at it.
--
-- Guarded so it is safe to re-run and safe if a "Shugenja" row somehow already
-- exists (the name column is unique, so a blind UPDATE could fail).
UPDATE "Role"
SET "name" = 'Shugenja'
WHERE "name" = 'Shungenja'
  AND NOT EXISTS (SELECT 1 FROM "Role" WHERE "name" = 'Shugenja');
