BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '15s';

ALTER FUNCTION public.sqlite_parse_ts(text)
  SET TimeZone TO 'UTC';
ALTER FUNCTION public.sqlite_apply_modifier(timestamptz, text)
  SET TimeZone TO 'UTC';

COMMIT;
