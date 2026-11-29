# Schema tests

Checks `../schema.sql` and its row-level security against a plain local PostgreSQL (16+), with a
small stand-in for Supabase's `auth` schema and roles.

```bash
createdb hanyu_test
psql -d hanyu_test -f supabase/tests/supabase-shim.sql
psql -d hanyu_test -f supabase/schema.sql
psql -d hanyu_test -f supabase/tests/classes-rls.sql
```

Every line printed by `classes-rls.sql` should match its label (e.g. "student before join sees
classes: 0", "teacher sees student progress chunks: 0"); a `FAIL:` exception means a policy is too
open. Running `schema.sql` a second time must also succeed (the newer blocks are re-runnable).
