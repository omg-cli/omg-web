-- Local equivalents of the compatibility functions used by the Worker queries.
CREATE FUNCTION fixture_time(value text, modifier text DEFAULT NULL)
RETURNS timestamptz LANGUAGE plpgsql STABLE SET TimeZone = 'UTC' AS $$
DECLARE base timestamptz;
BEGIN
  IF modifier = 'unixepoch' THEN
    RETURN to_timestamp(value::double precision);
  ELSIF value = 'now' THEN
    base := statement_timestamp();
  ELSIF value ~ '^[0-9]{13}$' THEN
    base := to_timestamp(value::double precision / 1000);
  ELSE
    base := value::timestamptz;
  END IF;
  IF modifier IS NULL THEN RETURN base; END IF;
  IF modifier = 'start of day' THEN RETURN date_trunc('day', base, 'UTC'); END IF;
  IF modifier = 'start of month' THEN RETURN date_trunc('month', base, 'UTC'); END IF;
  RETURN base + modifier::interval;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR invalid_text_representation THEN
  RETURN NULL;
END $$;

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
