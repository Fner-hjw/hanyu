\set ON_ERROR_STOP 1
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
-- as the teacher (a)
set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
insert into public.classes (owner, name, join_code) values (auth.uid(), 'Finance team', 'ABC123');
insert into public.decks (owner, code, title, words) values (auth.uid(), 'DECK0001', 'Our product terms', '[{"zh":"现金流","py":"xiànjīnliú","en":"cash flow"}]');
insert into public.class_assignments (class_id, kind, ref, title) select id, 'deck', 'DECK0001', 'Product terms' from public.classes;
-- as the student (b): sees nothing until joining
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select 'student before join sees classes: ' || count(*) from public.classes;
select 'student can open a deck by code: ' || title from public.get_deck('DECK0001');
select 'student lists decks directly: ' || count(*) from public.decks;
select 'joined: ' || class_name from public.join_class('abc123', 'Ming');
select 'student after join sees class: ' || name from public.classes;
select 'student sees assignments: ' || count(*) from public.class_assignments;
insert into public.member_stats (class_id, user_id, stats) select id, auth.uid(), '{"streak":3}' from public.classes;
select 'student sees members: ' || count(*) from public.class_members;
-- the student cannot write assignments or change the class
do $$ begin
  begin insert into public.class_assignments (class_id, kind, ref, title) select id, 'unit', 'unit-1-1', 'x' from public.classes; raise exception 'FAIL: student added an assignment'; exception when insufficient_privilege or check_violation then raise notice 'ok: student cannot add assignments'; end;
end $$;
update public.classes set name = 'hacked';
select 'class name after student update: ' || name from public.classes;
-- an outsider (c): sees nothing, can't write stats into the class
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select 'outsider sees classes/assignments/stats: ' || (select count(*) from public.classes) || '/' || (select count(*) from public.class_assignments) || '/' || (select count(*) from public.member_stats);
do $$ begin
  begin insert into public.member_stats (class_id, user_id, stats) select id, auth.uid(), '{}' from public.classes; exception when insufficient_privilege then raise notice 'ok'; end;
end $$;
select 'outsider stats rows inserted (none expected, class invisible): ' || count(*) from public.member_stats;
do $$ declare cid uuid; begin
  reset role; select id into cid from public.classes; set role authenticated;
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
  begin insert into public.member_stats (class_id, user_id, stats) values (cid, auth.uid(), '{}'); raise exception 'FAIL: outsider wrote stats'; exception when insufficient_privilege then raise notice 'ok: outsider cannot write stats even knowing the class id'; end;
end $$;
-- the teacher sees members and their stats
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select 'teacher sees: ' || m.display_name || ' ' || s.stats::text from public.class_members m join public.member_stats s using (class_id, user_id);
-- progress stays private
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
insert into public.progress_chunks (user_id, key, data) values (auth.uid(), 'cards/01', '{}');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select 'teacher sees student progress chunks: ' || count(*) from public.progress_chunks;
-- anon can open a deck by link, not list classes
reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);
select 'anon opens deck: ' || title from public.get_deck('DECK0001');
select 'anon sees classes: ' || count(*) from public.classes;
-- the student leaves
set role authenticated; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
delete from public.class_members;
select 'after leaving, student sees classes: ' || count(*) from public.classes;
