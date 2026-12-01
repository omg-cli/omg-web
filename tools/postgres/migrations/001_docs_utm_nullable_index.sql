CREATE UNIQUE INDEX CONCURRENTLY docs_analytics_utm_daily_group_uidx
  ON public.docs_analytics_utm_daily (date, utm_source, utm_medium, utm_campaign)
  NULLS NOT DISTINCT;
