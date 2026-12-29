alter table public.game_scores drop constraint if exists game_scores_game_check;
alter table public.game_scores add constraint game_scores_game_check check (game = any (array['match','speed','scramble','hangman','sentence','verbs','listen','live','speak','podcast']));
create or replace function public.submit_game_score(p_game text, p_score integer)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := (select auth.uid()); n int; cap int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  cap := case p_game when 'match' then 270 when 'speed' then 600 when 'scramble' then 100 when 'hangman' then 120 when 'sentence' then 100 when 'verbs' then 200 when 'listen' then 200 when 'speak' then 300 when 'podcast' then 40 else null end;
  if cap is null then raise exception 'unknown game'; end if;
  select count(*) into n from public.game_scores where user_id = uid and created_at > now() - interval '1 hour';
  if n >= 40 then raise exception 'too many scores, try later'; end if;
  insert into public.game_scores(user_id, game, score) values (uid, p_game, least(greatest(coalesce(p_score,0),0), cap));
end $function$;
