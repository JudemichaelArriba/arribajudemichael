/*
 * Automatic numbering for projects, experiences and certificates.
 *
 * The database owns display_order: whatever number the app sends on insert is ignored, and the
 * numbers always run 1..n with no gaps. The unique constraint is the guarantee; it is checked at
 * the end of each statement, so a whole list can shift in one update.
 *
 * Undo with supabase/rollbacks/automatic_display_order.sql.
 */
begin;

lock table public.projects, public.experiences, public.certificates
in share row exclusive mode;


/*
 * updated_at now follows the content columns only. Renumbering must not touch it: certificate PDF
 * URLs are versioned by updated_at, so a shift would make visitors download every PDF again.
 * A trigger on listed columns still fires when an edit saves the same values, which is what
 * refreshes the URL after a PDF is replaced at its fixed path.
 *
 * Add new content columns to these lists.
 */
drop trigger projects_set_updated_at on public.projects;

create trigger projects_set_updated_at
before update of
    slug, title, category, description, image_path, image_alt, github_url, tags, is_published
on public.projects
for each row
execute function public.set_updated_at();


drop trigger experiences_set_updated_at on public.experiences;

create trigger experiences_set_updated_at
before update of
    title, subtitle, date_label, description, status, is_published
on public.experiences
for each row
execute function public.set_updated_at();


drop trigger certificates_set_updated_at on public.certificates;

create trigger certificates_set_updated_at
before update of
    slug, title, issuer, pdf_path, is_published
on public.certificates
for each row
execute function public.set_updated_at();


/*
 * Number the existing rows in the order the site shows them today.
 */
update public.projects as target
set display_order = numbered.position
from (
    select id, row_number() over (order by display_order, created_at desc, id) as position
    from public.projects
) as numbered
where target.id = numbered.id
  and target.display_order <> numbered.position;

update public.experiences as target
set display_order = numbered.position
from (
    select id, row_number() over (order by display_order, created_at desc, id) as position
    from public.experiences
) as numbered
where target.id = numbered.id
  and target.display_order <> numbered.position;

update public.certificates as target
set display_order = numbered.position
from (
    select id, row_number() over (order by display_order, created_at desc, id) as position
    from public.certificates
) as numbered
where target.id = numbered.id
  and target.display_order <> numbered.position;


alter table public.projects
add constraint projects_display_order_key
    unique (display_order) deferrable initially immediate;

alter table public.experiences
add constraint experiences_display_order_key
    unique (display_order) deferrable initially immediate;

alter table public.certificates
add constraint certificates_display_order_key
    unique (display_order) deferrable initially immediate;


/*
 * One insert or delete at a time per table, so two saves can never read the same last number.
 * Taken before the statement touches any row, which also rules out deadlocks between the two.
 */
create function public.lock_display_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    perform pg_catalog.pg_advisory_xact_lock(tg_relid::bigint);
    return null;
end;
$$;


/*
 * Numbers a new row. The trigger argument says where it goes:
 * 'last'  -> after every other row;
 * 'first' -> number 1, and every other row moves down one.
 */
create function public.assign_display_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    case tg_argv[0]
        when 'first' then
            execute format(
                'update %I.%I set display_order = display_order + 1',
                tg_table_schema,
                tg_table_name
            );
            new.display_order := 1;
        when 'last' then
            execute format(
                'select coalesce(max(display_order), 0) + 1 from %I.%I',
                tg_table_schema,
                tg_table_name
            )
            into new.display_order;
        else
            raise exception 'assign_display_order expects ''first'' or ''last''.';
    end case;

    return new;
end;
$$;


/*
 * Closes the gaps after a delete. It runs once per statement and renumbers what is left, so
 * deleting several rows at once is safe.
 */
create function public.close_display_order_gaps()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    execute format(
        'update %1$I.%2$I as target
         set display_order = numbered.position
         from (
             select id, row_number() over (order by display_order) as position
             from %1$I.%2$I
         ) as numbered
         where target.id = numbered.id
           and target.display_order <> numbered.position',
        tg_table_schema,
        tg_table_name
    );
    return null;
end;
$$;


/*
 * These run as triggers only; nobody may call them through the API.
 */
revoke all on function public.lock_display_order() from public, anon, authenticated;
revoke all on function public.assign_display_order() from public, anon, authenticated;
revoke all on function public.close_display_order_gaps() from public, anon, authenticated;


create trigger projects_lock_display_order
before insert or delete on public.projects
for each statement
execute function public.lock_display_order();

create trigger projects_assign_display_order
before insert on public.projects
for each row
execute function public.assign_display_order('last');

create trigger projects_close_display_order_gaps
after delete on public.projects
for each statement
execute function public.close_display_order_gaps();


create trigger experiences_lock_display_order
before insert or delete on public.experiences
for each statement
execute function public.lock_display_order();

create trigger experiences_assign_display_order
before insert on public.experiences
for each row
execute function public.assign_display_order('first');

create trigger experiences_close_display_order_gaps
after delete on public.experiences
for each statement
execute function public.close_display_order_gaps();


create trigger certificates_lock_display_order
before insert or delete on public.certificates
for each statement
execute function public.lock_display_order();

create trigger certificates_assign_display_order
before insert on public.certificates
for each row
execute function public.assign_display_order('last');

create trigger certificates_close_display_order_gaps
after delete on public.certificates
for each statement
execute function public.close_display_order_gaps();

commit;
