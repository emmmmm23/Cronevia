-- Close the gaps found in the December 2026 security review. Safe to run again.

-- A journal member could place the owner's private sticker in their own entry and keep it after
-- being removed. Other people's stickers may now only stay where they already are.
CREATE OR REPLACE FUNCTION public.validate_scrapbook_layout()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE p jsonb; e jsonb; field text; seen text[] := '{}'; page_index integer := 0; aid uuid; asset_owner uuid; asset_path text;
BEGIN
  IF NEW.scrapbook_layout IS NULL THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.scrapbook_layout) IS DISTINCT FROM 'object'
    OR NEW.scrapbook_layout->>'version' IS DISTINCT FROM '1'
    OR jsonb_typeof(NEW.scrapbook_layout->'pages') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid scrapbook version or pages'; END IF;
  IF jsonb_array_length(NEW.scrapbook_layout->'pages') <> 2 THEN RAISE EXCEPTION 'Two notebook pages required'; END IF;
  FOR p IN SELECT value FROM jsonb_array_elements(NEW.scrapbook_layout->'pages') LOOP
    page_index := page_index+1;
    IF p->>'id' IS DISTINCT FROM (ARRAY['page-left','page-right'])[page_index]
      OR jsonb_typeof(p->'elements') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid page'; END IF;
    IF jsonb_array_length(p->'elements') > 100 THEN RAISE EXCEPTION 'Too many decorations'; END IF;
    FOR e IN SELECT value FROM jsonb_array_elements(p->'elements') LOOP
      IF coalesce(e->>'id','')='' OR (e->>'id')=ANY(seen) THEN RAISE EXCEPTION 'Invalid placement ID'; END IF;
      seen:=array_append(seen,e->>'id');
      IF coalesce(e->>'type','') NOT IN ('sticker','photo') OR coalesce(e->>'frame','') NOT IN ('plain','polaroid','paper','washi') THEN RAISE EXCEPTION 'Invalid decoration type or frame'; END IF;
      FOREACH field IN ARRAY ARRAY['x','y','width','aspectRatio','rotation','zIndex'] LOOP
        IF jsonb_typeof(e->field) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Invalid numeric geometry'; END IF;
      END LOOP;
      IF (e->>'x')::numeric NOT BETWEEN 0 AND 1 OR (e->>'y')::numeric NOT BETWEEN 0 AND 1
        OR (e->>'width')::numeric NOT BETWEEN .06 AND .8 OR (e->>'aspectRatio')::numeric NOT BETWEEN .1 AND 10
        OR (e->>'rotation')::numeric NOT BETWEEN -180 AND 180 OR (e->>'zIndex')::numeric NOT BETWEEN -10000 AND 10000
        OR (e->>'zIndex')::numeric <> trunc((e->>'zIndex')::numeric) THEN RAISE EXCEPTION 'Decoration geometry out of bounds'; END IF;
      IF e->>'type'='sticker' AND e->>'assetId' = ANY(ARRAY[
        'builtin-heart-01.svg','builtin-heart-02.svg','builtin-star-01.svg','builtin-star-02.svg',
        'builtin-flower-01.svg','builtin-flower-02.svg','builtin-tape-01.svg','builtin-tape-02.svg',
        'builtin-leaf-01.svg','builtin-stamp-travel-01.svg','builtin-doodle-abstract-01.svg','builtin-doodle-abstract-02.svg']) THEN CONTINUE; END IF;
      aid := (e->>'assetId')::uuid;
      asset_owner := NULL; asset_path := NULL;
      IF e->>'type'='photo' THEN
        SELECT user_id,storage_path INTO asset_owner,asset_path FROM public.media WHERE id=aid;
      ELSE
        SELECT user_id,storage_path INTO asset_owner,asset_path FROM public.sticker_assets WHERE id=aid;
      END IF;
      IF (asset_owner IS DISTINCT FROM NEW.user_id AND NOT (TG_TABLE_NAME='journal_entries' AND e->>'type'='sticker' AND (asset_owner=auth.uid() OR COALESCE(TG_OP='UPDATE' AND jsonb_path_exists(OLD.scrapbook_layout,'$.pages[*].elements[*] ? (@.type=="sticker" && @.assetId==$a)',jsonb_build_object('a',aid::text)),false)) AND public.can_edit_journal_entry(NEW.id))) OR asset_path IS NULL OR split_part(asset_path,'/',1) IS DISTINCT FROM asset_owner::text THEN
        RAISE EXCEPTION 'Decoration asset must belong to the record owner';
      END IF;
    END LOOP;
  END LOOP;
  RETURN NEW;
END $function$;

-- Removing a member also cancels unused invitations, so a spare link cannot let them back in.
CREATE OR REPLACE FUNCTION public.manage_journal_sharing(target_journal uuid, action text, target_id uuid, new_role text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM cronevia_private.journal_quota('manage',30);
 PERFORM 1 FROM public.journals WHERE id=target_journal FOR UPDATE;
 IF action='leave' AND target_id=auth.uid() AND public.journal_role(target_journal) IN ('viewer','editor') THEN
 DELETE FROM public.journal_members WHERE journal_id=target_journal AND user_id=auth.uid(); RETURN;
 END IF;
 IF public.journal_role(target_journal) IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required' USING ERRCODE='42501'; END IF;
 IF action='revoke' THEN UPDATE cronevia_private.journal_invites SET revoked_at=COALESCE(revoked_at,now()) WHERE journal_id=target_journal AND id=target_id AND accepted_at IS NULL;
 ELSIF action='remove' THEN DELETE FROM public.journal_members WHERE journal_id=target_journal AND user_id=target_id;
  UPDATE cronevia_private.journal_invites SET revoked_at=now() WHERE journal_id=target_journal AND accepted_at IS NULL AND revoked_at IS NULL;
 ELSIF action='role' AND new_role IN ('viewer','editor') THEN UPDATE public.journal_members SET role=new_role WHERE journal_id=target_journal AND user_id=target_id;
 ELSE RAISE EXCEPTION 'Invalid sharing action' USING ERRCODE='22023'; END IF;
END $function$;

-- Deleting an account must not fail because its sticker is used in someone else's journal.
CREATE OR REPLACE FUNCTION public.protect_scrapbook_asset()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=OLD.user_id) THEN RETURN OLD; END IF;
  IF EXISTS(SELECT 1 FROM public.journal_entries j, jsonb_array_elements(j.scrapbook_layout->'pages') p, jsonb_array_elements(p->'elements') e WHERE e->>'assetId'=OLD.id::text)
    OR EXISTS(SELECT 1 FROM public.memories m, jsonb_array_elements(m.scrapbook_layout->'pages') p, jsonb_array_elements(p->'elements') e WHERE e->>'assetId'=OLD.id::text) THEN
    RAISE EXCEPTION 'Remove saved scrapbook placements before deleting this asset';
  END IF;
  RETURN OLD;
END $function$;

ALTER TABLE cronevia_private.journal_invites DROP CONSTRAINT IF EXISTS journal_invites_created_by_fkey;
ALTER TABLE cronevia_private.journal_invites ADD CONSTRAINT journal_invites_created_by_fkey FOREIGN KEY(created_by) REFERENCES auth.users(id) ON DELETE CASCADE;

-- One account cannot fill or jump the shared letter delivery queue.
CREATE OR REPLACE FUNCTION public.protect_letter_delivery()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP='INSERT' THEN
      IF NEW.sent_at IS NOT NULL OR NEW.delivery_started_at IS NOT NULL OR NEW.delivery_attempts<>0 OR NEW.delivery_error IS NOT NULL THEN RAISE EXCEPTION 'Delivery fields are server managed'; END IF;
      IF NEW.scheduled_for<=now() THEN RAISE EXCEPTION 'Choose a future delivery date'; END IF;
      IF (SELECT count(*) FROM public.future_letters WHERE user_id=NEW.user_id AND sent_at IS NULL)>=50 THEN RAISE EXCEPTION 'Too many pending letters'; END IF;
    ELSE
      IF NEW.scheduled_for IS DISTINCT FROM OLD.scheduled_for AND NEW.scheduled_for<=now() THEN RAISE EXCEPTION 'Choose a future delivery date'; END IF;
      IF OLD.sent_at IS NOT NULL OR OLD.delivery_started_at IS NOT NULL THEN RAISE EXCEPTION 'A letter already being delivered cannot be changed'; END IF;
      IF NEW.sent_at IS DISTINCT FROM OLD.sent_at OR NEW.delivery_started_at IS DISTINCT FROM OLD.delivery_started_at OR NEW.delivery_attempts IS DISTINCT FROM OLD.delivery_attempts OR NEW.delivery_error IS DISTINCT FROM OLD.delivery_error THEN RAISE EXCEPTION 'Delivery fields are server managed'; END IF;
    END IF;
  END IF;
  RETURN NEW;
END; $function$;

ALTER TABLE public.time_capsules DROP CONSTRAINT IF EXISTS time_capsules_message_length;
ALTER TABLE public.time_capsules ADD CONSTRAINT time_capsules_message_length CHECK(length(message)<=50000);
ALTER TABLE public.trips DROP CONSTRAINT IF EXISTS trips_description_length;
ALTER TABLE public.trips ADD CONSTRAINT trips_description_length CHECK(length(description)<=50000);

-- These tables already enforce 2FA through their helper functions. Match every other private table.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['journals','journal_members','journal_sticker_placements','sticker_assets'] LOOP
  EXECUTE format('DROP POLICY IF EXISTS account_mfa_required ON public.%I',t);
  EXECUTE format('CREATE POLICY account_mfa_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.is_mfa_satisfied())) WITH CHECK ((SELECT public.is_mfa_satisfied()))',t);
 END LOOP;
END $$;

-- Trigger functions are never API endpoints.
REVOKE EXECUTE ON FUNCTION public.handle_new_user(),public.protect_profile(),public.protect_scrapbook_asset() FROM PUBLIC,anon,authenticated;
ALTER FUNCTION public.update_updated_at_column() SET search_path='';
ALTER FUNCTION public.avatar_schema_version() SET search_path='';
ALTER FUNCTION public.tracker_grid_schema_version() SET search_path='';
ALTER FUNCTION public.promote_to_super_admin(text) SET search_path=public;
NOTIFY pgrst, 'reload schema';
