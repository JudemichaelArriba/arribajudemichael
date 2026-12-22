/*
 * Digital badges (for example from Credly or AWS Skill Builder), managed at /dashboard/badges.
 * Requires 20261222010000_automatic_display_order.sql for the numbering functions.
 */
begin;

create table public.badges (
    id uuid primary key default gen_random_uuid(),

    title text not null,

    issuer text not null,

    -- What kind of badge it is, for example 'Training badge'.
    label text,

    image_path text,

    -- The issuer's public record of the badge.
    verify_url text,

    is_published boolean not null default false,

    -- Assigned by badges_assign_display_order.
    display_order integer not null default 0,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    constraint badges_title_length_check
        check (
            char_length(btrim(title))
            between 1 and 200
        ),

    constraint badges_issuer_length_check
        check (
            char_length(btrim(issuer))
            between 1 and 200
        ),

    constraint badges_label_length_check
        check (
            label is null
            or char_length(btrim(label))
                between 1 and 60
        ),

    constraint badges_verify_url_check
        check (
            verify_url is null
            or (
                verify_url like 'https://_%'
                and char_length(verify_url) <= 2048
            )
        ),

    constraint badges_display_order_check
        check (
            display_order >= 0
        ),

    constraint badges_display_order_key
        unique (display_order) deferrable initially immediate,

    constraint badges_publish_requirements_check
        check (
            is_published = false
            or (
                image_path is not null
                and verify_url is not null
            )
        )
);


-- Add new content columns to this list (see 20261222010000_automatic_display_order.sql).
create trigger badges_set_updated_at
before update of
    title, issuer, label, image_path, verify_url, is_published
on public.badges
for each row
execute function public.set_updated_at();


create trigger badges_lock_display_order
before insert or delete on public.badges
for each statement
execute function public.lock_display_order();

create trigger badges_assign_display_order
before insert on public.badges
for each row
execute function public.assign_display_order('last');

create trigger badges_close_display_order_gaps
after delete on public.badges
for each statement
execute function public.close_display_order_gaps();


alter table public.badges
enable row level security;


revoke all
on table public.badges
from anon, authenticated;


grant select
on table public.badges
to anon;


grant select, insert, update, delete
on table public.badges
to authenticated;


create policy "Public can view published badges"
on public.badges
for select
to anon
using (
    is_published = true
);


create policy "Admin can view all badges"
on public.badges
for select
to authenticated
using (
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can create badges"
on public.badges
for insert
to authenticated
with check (
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can update badges"
on public.badges
for update
to authenticated
using (
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
)
with check (
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can delete badges"
on public.badges
for delete
to authenticated
using (
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


/*
 * Badge pictures. The bucket is public for viewing; the policies below keep listing, uploading,
 * replacing and deleting to the admin. SVG is left out on purpose: it can carry scripts.
 */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'badge-images',
    'badge-images',
    true,
    2097152,
    array['image/png', 'image/webp']
);


create policy "Admin can read badge images"
on storage.objects
for select
to authenticated
using (
    bucket_id = 'badge-images'
    and
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can upload badge images"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'badge-images'
    and
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can update badge images"
on storage.objects
for update
to authenticated
using (
    bucket_id = 'badge-images'
    and
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
)
with check (
    bucket_id = 'badge-images'
    and
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);


create policy "Admin can delete badge images"
on storage.objects
for delete
to authenticated
using (
    bucket_id = 'badge-images'
    and
    (select auth.uid()) =
        'c3e6c518-0e2e-446d-ba08-5e5910149bde'::uuid
);

commit;
