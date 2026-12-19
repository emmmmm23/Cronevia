-- Weekly planner spreads, a notes board and trip expenses.
-- Additive: no existing table, column or policy is changed.
BEGIN;

-- One spread per person and week. A week always starts on Monday.
CREATE TABLE IF NOT EXISTS public.planner_weeks (
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 week_start date NOT NULL CHECK (extract(isodow FROM week_start)=1),
 focus text NOT NULL DEFAULT '' CHECK (length(focus)<=300),
 days jsonb NOT NULL DEFAULT '[[],[],[],[],[],[],[]]'::jsonb,
 goals jsonb NOT NULL DEFAULT '[]'::jsonb,
 notes text NOT NULL DEFAULT '' CHECK (length(notes)<=4000),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, week_start),
 CONSTRAINT planner_days_shape CHECK (jsonb_typeof(days)='array' AND jsonb_array_length(days)=7),
 CONSTRAINT planner_goals_shape CHECK (jsonb_typeof(goals)='array' AND jsonb_array_length(goals)<=20),
 CONSTRAINT planner_size CHECK (octet_length(days::text)+octet_length(goals::text)<=60000)
);

CREATE TABLE IF NOT EXISTS public.notebook_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 title text NOT NULL DEFAULT '' CHECK (length(title)<=120),
 body text NOT NULL DEFAULT '' CHECK (length(body)<=4000),
 style text NOT NULL DEFAULT 'index' CHECK (style IN ('index','sticky','ticket')),
 color text NOT NULL DEFAULT 'cream' CHECK (color IN ('cream','rose','sage','sky','ochre')),
 pinned boolean NOT NULL DEFAULT false,
 tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags)<=10),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT note_has_words CHECK (length(trim(title))>0 OR length(trim(body))>0)
);
CREATE INDEX IF NOT EXISTS notebook_notes_owner ON public.notebook_notes(user_id, pinned DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.trip_expenses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 trip_id uuid NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
 label text NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 200),
 category text NOT NULL DEFAULT 'other' CHECK (category IN ('stay','transport','food','activities','shopping','other')),
 amount numeric(12,2) NOT NULL CHECK (amount>=0 AND amount<10000000000),
 spent_on date,
 note text NOT NULL DEFAULT '' CHECK (length(note)<=500),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trip_expenses_trip ON public.trip_expenses(trip_id, spent_on, created_at);

-- An expense may only be filed under a trip its author owns.
CREATE OR REPLACE FUNCTION public.owns_trip(target uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.trips t WHERE t.id=target AND t.user_id=auth.uid() AND t.deleted_at IS NULL);
$$;
REVOKE ALL ON FUNCTION public.owns_trip(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owns_trip(uuid) TO authenticated;

DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['planner_weeks','notebook_notes','trip_expenses'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
  EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON public.%I',t,t);
  EXECUTE format('CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()',t,t);
  -- Same restrictive MFA and recovery-session gate as every other private table.
  EXECUTE format('DROP POLICY IF EXISTS account_mfa_required ON public.%I',t);
  EXECUTE format('CREATE POLICY account_mfa_required ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.is_mfa_satisfied())) WITH CHECK ((SELECT public.is_mfa_satisfied()))',t);
 END LOOP;
END $$;

DROP POLICY IF EXISTS owner_access ON public.planner_weeks;
CREATE POLICY owner_access ON public.planner_weeks FOR ALL TO authenticated
 USING (user_id=auth.uid() AND public.is_account_active())
 WITH CHECK (user_id=auth.uid() AND public.is_account_active());
DROP POLICY IF EXISTS owner_access ON public.notebook_notes;
CREATE POLICY owner_access ON public.notebook_notes FOR ALL TO authenticated
 USING (user_id=auth.uid() AND public.is_account_active())
 WITH CHECK (user_id=auth.uid() AND public.is_account_active());
DROP POLICY IF EXISTS owner_access ON public.trip_expenses;
CREATE POLICY owner_access ON public.trip_expenses FOR ALL TO authenticated
 USING (user_id=auth.uid() AND public.is_account_active() AND public.owns_trip(trip_id))
 WITH CHECK (user_id=auth.uid() AND public.is_account_active() AND public.owns_trip(trip_id));

CREATE OR REPLACE FUNCTION public.planner_notes_schema_version() RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT '2026-12-19.1'::text $$;
REVOKE ALL ON FUNCTION public.planner_notes_schema_version() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.planner_notes_schema_version() TO authenticated;
COMMIT;
