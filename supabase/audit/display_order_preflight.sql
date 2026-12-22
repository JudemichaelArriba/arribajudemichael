-- Read-only check to run in the Supabase SQL editor BEFORE applying
-- 20261222010000_automatic_display_order.sql and 20261222020000_create_badges.sql.
-- It changes nothing. Expected results are noted above each query; anything else means the live
-- database differs from the migrations in this repo, so stop and compare first.


-- 1. Today's numbers, in the order the site shows them. Repeats and gaps are fine here: the
--    migration turns new_number into the real number and keeps this order. Save this result.
select 'projects' as list, title, display_order as current_number,
       row_number() over (order by display_order, created_at desc, id) as new_number
from public.projects
union all
select 'experiences', title, display_order,
       row_number() over (order by display_order, created_at desc, id)
from public.experiences
union all
select 'certificates', title, display_order,
       row_number() over (order by display_order, created_at desc, id)
from public.certificates
order by list, new_number;


-- 2. Triggers on the three tables.
--    Expected: exactly three rows, projects_/experiences_/certificates_set_updated_at.
select event_object_table as table_name, trigger_name, action_timing, event_manipulation
from information_schema.triggers
where event_object_schema = 'public'
  and event_object_table in ('projects', 'experiences', 'certificates')
order by table_name, trigger_name;


-- 3. Columns of the three tables. updated_at will follow only the columns the migration lists.
--    Expected: no column beyond the ones in the create_* migrations.
select table_name, string_agg(column_name, ', ' order by ordinal_position) as columns
from information_schema.columns
where table_schema = 'public'
  and table_name in ('projects', 'experiences', 'certificates')
group by table_name
order by table_name;


-- 4. Policies on the three tables: names, commands and roles only.
--    Expected: five per table (one public SELECT, four admin).
select tablename, policyname, cmd, roles
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('projects', 'experiences', 'certificates')
order by tablename, policyname;


-- 5. Names the migrations are about to create.
--    Expected: zero rows.
select 'table' as kind, 'badges' as name where to_regclass('public.badges') is not null
union all
select 'function', proname::text
from pg_catalog.pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('lock_display_order', 'assign_display_order', 'close_display_order_gaps')
union all
select 'bucket', id from storage.buckets where id = 'badge-images';
