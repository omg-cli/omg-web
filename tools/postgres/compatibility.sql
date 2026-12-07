-- Local equivalents of the compatibility functions used by the Worker queries.
CREATE OR REPLACE FUNCTION public.sqlite_apply_modifier(ts timestamp with time zone, mod text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
  m TEXT[];
BEGIN
  IF ts IS NULL OR mod IS NULL THEN RETURN ts; END IF;
  IF lower(mod) = 'unixepoch' THEN RETURN ts; END IF;
  -- Match SQLite modifiers like '-30 days', '+5 minutes', '-6 months', '-1 year', '-24 hours'
  m := regexp_match(lower(trim(mod)), '^([+-]?\d+(?:\.\d+)?)\s*(second|minute|hour|day|month|year)s?$');
  IF m IS NOT NULL THEN
    RETURN ts + (m[1] || ' ' || m[2])::interval;
  END IF;
  IF lower(trim(mod)) = 'start of day' THEN RETURN date_trunc('day', ts AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'; END IF;
  IF lower(trim(mod)) = 'start of month' THEN RETURN date_trunc('month', ts AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'; END IF;
  IF lower(trim(mod)) = 'start of year' THEN RETURN date_trunc('year', ts AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'; END IF;
  RETURN ts;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sqlite_parse_ts(val text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
AS $function$
BEGIN
  IF val IS NULL THEN RETURN NULL; END IF;
  IF lower(val) = 'now' THEN RETURN clock_timestamp(); END IF;
  -- Pure numeric epoch ms or seconds
  IF val ~ '^\d{13}$' THEN
    RETURN to_timestamp(val::double precision / 1000.0);
  ELSIF val ~ '^\d{10}$' THEN
    RETURN to_timestamp(val::double precision);
  END IF;
  BEGIN
    RETURN val::timestamptz;
  EXCEPTION WHEN others THEN
    RETURN NULL;
  END;
END;
$function$;

-- The timestamp helpers above mirror the live definitions before the UTC migration.
CREATE FUNCTION fixture_time(value text, modifier text DEFAULT NULL)
RETURNS timestamptz LANGUAGE SQL STABLE AS $$
  SELECT CASE WHEN modifier = 'unixepoch' THEN to_timestamp(value::double precision)
         ELSE sqlite_apply_modifier(sqlite_parse_ts(value), modifier) END
$$;

CREATE FUNCTION datetime(value text DEFAULT 'now', modifier text DEFAULT NULL)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT to_char(fixture_time(value, modifier) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
$$;

CREATE FUNCTION datetime(value double precision, modifier text)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT datetime(value::text, modifier)
$$;

CREATE FUNCTION sqlite_date(value text DEFAULT 'now', modifier text DEFAULT NULL)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT to_char(fixture_time(value, modifier) AT TIME ZONE 'UTC', 'YYYY-MM-DD')
$$;

CREATE FUNCTION sqlite_date(value double precision, modifier text)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT sqlite_date(value::text, modifier)
$$;

CREATE FUNCTION julianday(value text DEFAULT 'now', modifier text DEFAULT NULL)
RETURNS double precision LANGUAGE SQL STABLE AS $$
  SELECT (extract(epoch FROM fixture_time(value, modifier)) / 86400 + 2440587.5)::double precision
$$;

CREATE FUNCTION strftime(pattern text, value text, modifier text DEFAULT NULL)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT CASE WHEN pattern = '%w' THEN extract(dow FROM fixture_time(value, modifier) AT TIME ZONE 'UTC')::text
    ELSE to_char(fixture_time(value, modifier) AT TIME ZONE 'UTC',
      replace(replace(replace(replace(replace(replace(replace(pattern,
        '%Y', 'YYYY'), '%m', 'MM'), '%d', 'DD'), '%H', 'HH24'), '%M', 'MI'), '%S', 'SS'), '%f', 'SS.MS'))
    END
$$;

CREATE FUNCTION strftime(pattern text, value double precision, modifier text)
RETURNS text LANGUAGE SQL STABLE AS $$
  SELECT strftime(pattern, value::text, modifier)
$$;

CREATE FUNCTION json_extract(payload text, path text)
RETURNS text LANGUAGE SQL IMMUTABLE AS $$
  SELECT payload::jsonb #>> string_to_array(substr(path, 3), '.')
$$;

CREATE FUNCTION json_set(payload text, k1 text, v1 text, k2 text, v2 text, k3 text, v3 text, k4 text, v4 text)
RETURNS text LANGUAGE SQL IMMUTABLE AS $$
  SELECT (payload::jsonb || jsonb_build_object(
    substr(k1, 3), v1, substr(k2, 3), v2, substr(k3, 3), v3, substr(k4, 3), v4
  ))::text
$$;
