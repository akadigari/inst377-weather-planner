-- Run this once in the SQL Editor of a new Supabase project.
create table public.plans (
  id bigint generated always as identity primary key,
  date date not null,
  activity text not null check (char_length(trim(activity)) between 1 and 80)
);

-- Browser clients cannot read or write the table directly.
-- Our Express server uses its secret key for the three project routes.
alter table public.plans enable row level security;
revoke all on table public.plans from anon, authenticated;
grant select, insert on table public.plans to service_role;
grant usage, select on sequence public.plans_id_seq to service_role;
