-- Run once in the Supabase SQL Editor, before importing cards.csv.

create table public.flashcards (
    id bigint generated always as identity primary key,
    word text not null,
    meaning text not null,
    example text,
    category text not null default 'vocabulary'
);

-- The page and its key are public, so these rules are what protects the data.
-- Also turn off new sign-ups in Supabase: any signed-in user can add and edit.
alter table public.flashcards enable row level security;

revoke all on public.flashcards from anon, authenticated;
grant select on public.flashcards to anon, authenticated;
grant insert, update on public.flashcards to authenticated;

create policy "public read" on public.flashcards
    for select to anon, authenticated using (true);
create policy "signed-in insert" on public.flashcards
    for insert to authenticated with check (true);
create policy "signed-in update" on public.flashcards
    for update to authenticated using (true) with check (true);
