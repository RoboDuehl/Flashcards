-- Run in the Supabase SQL Editor. Safe to run on an existing "French" table:
-- it keeps the table and its cards, and only sets the access rules.
-- The quotes matter: without them Postgres reads French as french.

create table if not exists public."French" (
    id bigint generated always as identity primary key,
    "French" text not null,
    "English" text,
    "German" text,
    "Explanation" text
);

-- The page and its key are public, so these rules are what protects the data.
-- Also turn off new sign-ups in Supabase: any signed-in user can add and edit.
alter table public."French" enable row level security;

revoke all on public."French" from anon, authenticated;
grant select on public."French" to anon, authenticated;
grant insert, update on public."French" to authenticated;
-- For the add-flashcard function, which the Siri shortcut uses
grant insert on public."French" to service_role;

drop policy if exists "public read" on public."French";
create policy "public read" on public."French"
    for select to anon, authenticated using (true);

drop policy if exists "signed-in insert" on public."French";
create policy "signed-in insert" on public."French"
    for insert to authenticated with check (true);

drop policy if exists "signed-in update" on public."French";
create policy "signed-in update" on public."French"
    for update to authenticated using (true) with check (true);


-- Psychology: Word on the front of the card, Explanation on the back.
create table if not exists public."Psychology" (
    id bigint generated always as identity primary key,
    "Word" text not null,
    "Explanation" text not null
);

alter table public."Psychology" enable row level security;

revoke all on public."Psychology" from anon, authenticated;
grant select on public."Psychology" to anon, authenticated;
grant insert, update on public."Psychology" to authenticated;

drop policy if exists "public read" on public."Psychology";
create policy "public read" on public."Psychology"
    for select to anon, authenticated using (true);

drop policy if exists "signed-in insert" on public."Psychology";
create policy "signed-in insert" on public."Psychology"
    for insert to authenticated with check (true);

drop policy if exists "signed-in update" on public."Psychology";
create policy "signed-in update" on public."Psychology"
    for update to authenticated using (true) with check (true);
