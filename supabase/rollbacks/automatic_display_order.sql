/*
 * Undoes 20261222010000_automatic_display_order.sql. Run by hand in the Supabase SQL editor, and
 * only together with reverting the app to the version that sends display_order itself.
 *
 * Nothing is deleted: every row keeps its current number, and the badges table (if it exists)
 * keeps its data and only loses its automatic numbering.
 */
begin;

do $$
declare
    table_name text;
begin
    foreach table_name in array array['projects', 'experiences', 'certificates', 'badges']
    loop
        if to_regclass(format('public.%I', table_name)) is null then
            continue;
        end if;

        execute format('drop trigger if exists %I on public.%I', table_name || '_lock_display_order', table_name);
        execute format('drop trigger if exists %I on public.%I', table_name || '_assign_display_order', table_name);
        execute format('drop trigger if exists %I on public.%I', table_name || '_close_display_order_gaps', table_name);
        execute format('alter table public.%I drop constraint if exists %I', table_name, table_name || '_display_order_key');

        execute format('drop trigger if exists %I on public.%I', table_name || '_set_updated_at', table_name);
        execute format(
            'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
            table_name || '_set_updated_at',
            table_name
        );
    end loop;
end
$$;

drop function if exists public.lock_display_order();
drop function if exists public.assign_display_order();
drop function if exists public.close_display_order_gaps();

commit;
