-- PostgreSQL table definitions for the API paths covered here, based on the November 2026 schema.

-- Keep production constraints and unique indexes. Non-unique indexes and auth triggers are omitted.

CREATE SEQUENCE public.analytics_salts_id_seq;

CREATE TABLE public.customers (
    id text NOT NULL,
    stripe_customer_id text,
    email text NOT NULL,
    company text,
    tier text DEFAULT 'free'::text,
    admin bigint DEFAULT 0,
    telemetry_opt_out bigint DEFAULT 0 NOT NULL,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    updated_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT customers_pkey PRIMARY KEY (id),
    CONSTRAINT customers_stripe_customer_id_key UNIQUE (stripe_customer_id)
);
CREATE UNIQUE INDEX idx_customers_email ON public.customers USING btree (email);

CREATE TABLE public.licenses (
    id text NOT NULL,
    customer_id text NOT NULL,
    license_key text NOT NULL,
    tier text DEFAULT 'free'::text NOT NULL,
    status text DEFAULT 'active'::text,
    max_seats bigint,
    used_seats bigint DEFAULT 0,
    max_machines bigint DEFAULT 1,
    expires_at text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    updated_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT licenses_pkey PRIMARY KEY (id),
    CONSTRAINT licenses_license_key_key UNIQUE (license_key),
    CONSTRAINT licenses_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX idx_licenses_customer ON public.licenses USING btree (customer_id);

CREATE TABLE public.sessions (
    id text NOT NULL,
    customer_id text NOT NULL,
    token text NOT NULL,
    ip_address text,
    user_agent text,
    expires_at text NOT NULL,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    token_hash text,
    CONSTRAINT sessions_pkey PRIMARY KEY (id),
    CONSTRAINT sessions_token_key UNIQUE (token),
    CONSTRAINT sessions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX idx_sessions_token_hash ON public.sessions USING btree (token_hash) WHERE (token_hash IS NOT NULL);

CREATE TABLE public.subscriptions (
    id text NOT NULL,
    customer_id text NOT NULL,
    stripe_subscription_id text,
    stripe_price_id text,
    status text DEFAULT 'active'::text,
    current_period_start text,
    current_period_end text,
    cancel_at_period_end bigint DEFAULT 0,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    updated_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    status_rank bigint DEFAULT 0 NOT NULL,
    CONSTRAINT subscriptions_pkey PRIMARY KEY (id),
    CONSTRAINT subscriptions_stripe_subscription_id_key UNIQUE (stripe_subscription_id),
    CONSTRAINT subscriptions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);

CREATE TABLE public.invoices (
    id text NOT NULL,
    customer_id text NOT NULL,
    stripe_invoice_id text,
    amount_cents bigint NOT NULL,
    currency text DEFAULT 'usd'::text,
    status text,
    invoice_url text,
    invoice_pdf text,
    period_start text,
    period_end text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT invoices_pkey PRIMARY KEY (id),
    CONSTRAINT invoices_stripe_invoice_id_key UNIQUE (stripe_invoice_id),
    CONSTRAINT invoices_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);

CREATE TABLE public.machines (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    hostname text,
    os text,
    arch text,
    omg_version text,
    user_name text,
    user_email text,
    last_seen_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    first_seen_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    is_active bigint DEFAULT 1,
    revoked_at text,
    CONSTRAINT machines_pkey PRIMARY KEY (id),
    CONSTRAINT machines_license_id_machine_id_key UNIQUE (license_id, machine_id),
    CONSTRAINT machines_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.usage_daily (
    id text NOT NULL,
    license_id text NOT NULL,
    date text NOT NULL,
    commands_run bigint DEFAULT 0,
    packages_installed bigint DEFAULT 0,
    packages_searched bigint DEFAULT 0,
    runtimes_switched bigint DEFAULT 0,
    sbom_generated bigint DEFAULT 0,
    vulnerabilities_found bigint DEFAULT 0,
    time_saved_ms bigint DEFAULT 0,
    CONSTRAINT usage_daily_pkey PRIMARY KEY (id),
    CONSTRAINT usage_daily_license_id_date_key UNIQUE (license_id, date),
    CONSTRAINT usage_daily_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.usage_package_daily (
    license_id text NOT NULL,
    date text NOT NULL,
    package_name text NOT NULL,
    usage_count bigint DEFAULT 0 NOT NULL,
    CONSTRAINT usage_package_daily_pkey PRIMARY KEY (license_id, date, package_name),
    CONSTRAINT usage_package_daily_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE,
    CONSTRAINT usage_package_daily_usage_count_check CHECK (usage_count >= 0)
);

CREATE TABLE public.usage_runtime_daily (
    license_id text NOT NULL,
    date text NOT NULL,
    runtime text NOT NULL,
    usage_count bigint DEFAULT 0 NOT NULL,
    CONSTRAINT usage_runtime_daily_pkey PRIMARY KEY (license_id, date, runtime),
    CONSTRAINT usage_runtime_daily_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE,
    CONSTRAINT usage_runtime_daily_usage_count_check CHECK (usage_count >= 0)
);

CREATE TABLE public.usage_member_daily (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    date text NOT NULL,
    commands_run bigint DEFAULT 0,
    packages_installed bigint DEFAULT 0,
    runtimes_switched bigint DEFAULT 0,
    time_saved_ms bigint DEFAULT 0,
    CONSTRAINT usage_member_daily_pkey PRIMARY KEY (id),
    CONSTRAINT usage_member_daily_license_id_machine_id_date_key UNIQUE (license_id, machine_id, date),
    CONSTRAINT usage_member_daily_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.achievements (
    id text NOT NULL,
    customer_id text NOT NULL,
    achievement_id text NOT NULL,
    unlocked_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT achievements_pkey PRIMARY KEY (id),
    CONSTRAINT achievements_customer_id_achievement_id_key UNIQUE (customer_id, achievement_id),
    CONSTRAINT achievements_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE
);

CREATE TABLE public.auth_user (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    email_verified bigint DEFAULT 0 NOT NULL,
    image text,
    role text DEFAULT 'user'::text NOT NULL,
    created_at text DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    updated_at text DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    CONSTRAINT auth_user_pkey PRIMARY KEY (id),
    CONSTRAINT auth_user_email_key UNIQUE (email)
);

CREATE TABLE public.auth_session (
    id text NOT NULL,
    expires_at text NOT NULL,
    token text NOT NULL,
    created_at text DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    updated_at text DEFAULT ((EXTRACT(epoch FROM clock_timestamp()) * (1000)::numeric))::bigint NOT NULL,
    ip_address text,
    user_agent text,
    user_id text NOT NULL,
    active_organization_id text,
    CONSTRAINT auth_session_pkey PRIMARY KEY (id),
    CONSTRAINT auth_session_token_key UNIQUE (token),
    CONSTRAINT auth_session_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id) ON DELETE CASCADE
);

CREATE TABLE public.auth_organization (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    logo text,
    created_at text NOT NULL,
    metadata text,
    billing_customer_id text NOT NULL,
    CONSTRAINT auth_organization_pkey PRIMARY KEY (id),
    CONSTRAINT auth_organization_billing_customer_id_key UNIQUE (billing_customer_id),
    CONSTRAINT auth_organization_slug_key UNIQUE (slug),
    CONSTRAINT auth_organization_billing_customer_id_fkey FOREIGN KEY (billing_customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT
);

CREATE TABLE public.auth_member (
    id text NOT NULL,
    organization_id text NOT NULL,
    user_id text NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    created_at text NOT NULL,
    CONSTRAINT auth_member_pkey PRIMARY KEY (id),
    CONSTRAINT auth_member_organization_id_user_id_key UNIQUE (organization_id, user_id),
    CONSTRAINT auth_member_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.auth_organization(id) ON DELETE CASCADE,
    CONSTRAINT auth_member_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.auth_user(id) ON DELETE CASCADE,
    CONSTRAINT auth_member_role_check CHECK (role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text]))
);

CREATE TABLE public.auth_invitation (
    id text NOT NULL,
    organization_id text NOT NULL,
    email text NOT NULL,
    role text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    expires_at text NOT NULL,
    created_at text NOT NULL,
    inviter_id text NOT NULL,
    CONSTRAINT auth_invitation_pkey PRIMARY KEY (id),
    CONSTRAINT auth_invitation_inviter_id_fkey FOREIGN KEY (inviter_id) REFERENCES public.auth_user(id) ON DELETE CASCADE,
    CONSTRAINT auth_invitation_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.auth_organization(id) ON DELETE CASCADE,
    CONSTRAINT auth_invitation_email_check CHECK (email = lower(email)),
    CONSTRAINT auth_invitation_role_check CHECK (role = ANY (ARRAY['admin'::text, 'member'::text])),
    CONSTRAINT auth_invitation_status_check CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'canceled'::text]))
);
CREATE UNIQUE INDEX auth_invitation_pending_email_idx ON public.auth_invitation USING btree (organization_id, email) WHERE (status = 'pending'::text);

CREATE TABLE public.site_analytics_events (
    id text NOT NULL,
    event_type text NOT NULL,
    event_name text NOT NULL,
    properties text NOT NULL,
    timestamp bigint NOT NULL,
    session_id text NOT NULL,
    visitor_id text NOT NULL,
    country_code text,
    city text,
    duration_ms bigint,
    created_at bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()))::bigint * 1000),
    CONSTRAINT site_analytics_events_pkey PRIMARY KEY (id),
    CONSTRAINT site_analytics_events_event_type_check CHECK (event_type = ANY (ARRAY['pageview'::text, 'click'::text, 'form'::text, 'error'::text, 'performance'::text]))
);

CREATE TABLE public.site_analytics_realtime (
    visitor_id text NOT NULL,
    session_id text NOT NULL,
    page_path text NOT NULL,
    country_code text,
    city text,
    referrer text,
    last_seen_at bigint NOT NULL,
    page_count bigint DEFAULT 1,
    CONSTRAINT site_analytics_realtime_pkey PRIMARY KEY (visitor_id)
);

CREATE TABLE public.analytics_salts (
    id bigint DEFAULT nextval('public.analytics_salts_id_seq'::regclass) NOT NULL,
    salt bytea NOT NULL,
    inserted_at bigint DEFAULT ((EXTRACT(epoch FROM clock_timestamp()))::bigint * 1000),
    CONSTRAINT analytics_salts_pkey PRIMARY KEY (id)
);

CREATE TABLE public.install_stats (
    id text NOT NULL,
    install_id text NOT NULL,
    version text,
    platform text,
    backend text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT install_stats_pkey PRIMARY KEY (id),
    CONSTRAINT install_stats_install_id_key UNIQUE (install_id)
);

CREATE TABLE public.analytics_events (
    id text NOT NULL,
    event_type text NOT NULL,
    event_name text NOT NULL,
    properties text,
    timestamp text NOT NULL,
    session_id text NOT NULL,
    machine_id text NOT NULL,
    license_key text,
    version text,
    platform text,
    duration_ms bigint,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT analytics_events_pkey PRIMARY KEY (id)
);

CREATE TABLE public.stripe_events (
    id text NOT NULL,
    stripe_event_id text NOT NULL,
    event_type text NOT NULL,
    customer_id text,
    stripe_customer_id text,
    event_data text,
    processed bigint DEFAULT 0,
    processed_at text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    status text DEFAULT 'received'::text NOT NULL,
    attempt_count bigint DEFAULT 0 NOT NULL,
    processing_started_at text,
    last_error text,
    claim_token text,
    CONSTRAINT stripe_events_pkey PRIMARY KEY (id),
    CONSTRAINT stripe_events_stripe_event_id_key UNIQUE (stripe_event_id),
    CONSTRAINT stripe_events_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL,
    CONSTRAINT stripe_events_status_check CHECK (status = ANY (ARRAY['received'::text, 'processing'::text, 'processed'::text, 'failed'::text, 'dead'::text]))
);

CREATE TABLE public.marketing_offer_leads (
    id text NOT NULL,
    email text NOT NULL,
    status text NOT NULL,
    claim_token text,
    stripe_promotion_code_id text,
    promotion_code text,
    expires_at text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text) NOT NULL,
    updated_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text) NOT NULL,
    last_error text,
    CONSTRAINT marketing_offer_leads_pkey PRIMARY KEY (id),
    CONSTRAINT marketing_offer_leads_email_key UNIQUE (email),
    CONSTRAINT marketing_offer_leads_promotion_code_key UNIQUE (promotion_code),
    CONSTRAINT marketing_offer_leads_stripe_promotion_code_id_key UNIQUE (stripe_promotion_code_id),
    CONSTRAINT marketing_offer_leads_check CHECK (status = 'ready'::text AND stripe_promotion_code_id IS NOT NULL AND promotion_code IS NOT NULL AND expires_at IS NOT NULL OR status <> 'ready'::text),
    CONSTRAINT marketing_offer_leads_status_check CHECK (status = ANY (ARRAY['creating'::text, 'ready'::text, 'failed'::text]))
);

CREATE TABLE public.audit_log (
    id text NOT NULL,
    customer_id text,
    action text NOT NULL,
    resource_type text,
    resource_id text,
    ip_address text,
    user_agent text,
    metadata text,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT audit_log_pkey PRIMARY KEY (id),
    CONSTRAINT audit_log_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL
);

CREATE TABLE public.scheduled_task_health (
    task text NOT NULL,
    attempt_token text NOT NULL,
    last_success_at bigint,
    last_attempt_at bigint NOT NULL,
    last_attempt_succeeded bigint NOT NULL,
    last_failure_at bigint DEFAULT 0 NOT NULL,
    CONSTRAINT scheduled_task_health_pkey PRIMARY KEY (task),
    CONSTRAINT scheduled_task_health_last_attempt_succeeded_check CHECK (last_attempt_succeeded = ANY (ARRAY[0::bigint, 1::bigint]))
);

CREATE TABLE public.docs_analytics_events (
    id text NOT NULL,
    event_type text NOT NULL,
    event_name text NOT NULL,
    properties text NOT NULL,
    timestamp text NOT NULL,
    session_id text NOT NULL,
    duration_ms bigint,
    created_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT docs_analytics_events_pkey PRIMARY KEY (id),
    CONSTRAINT docs_analytics_events_event_type_check CHECK (event_type = ANY (ARRAY['pageview'::text, 'interaction'::text, 'navigation'::text, 'performance'::text]))
);

CREATE TABLE public.docs_analytics_sessions (
    session_id text NOT NULL,
    first_seen_at text NOT NULL,
    last_seen_at text NOT NULL,
    page_count bigint DEFAULT 1,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    referrer text,
    entry_page text,
    exit_page text,
    total_time_ms bigint DEFAULT 0,
    CONSTRAINT docs_analytics_sessions_pkey PRIMARY KEY (session_id)
);

CREATE TABLE public.docs_analytics_pageviews_daily (
    date text NOT NULL,
    path text NOT NULL,
    views bigint DEFAULT 0,
    unique_sessions bigint DEFAULT 0,
    avg_time_on_page_ms bigint DEFAULT 0,
    bounce_rate double precision DEFAULT 0.0,
    CONSTRAINT docs_analytics_pageviews_daily_pkey PRIMARY KEY (date, path)
);

CREATE TABLE public.docs_analytics_referrers_daily (
    date text NOT NULL,
    referrer text NOT NULL,
    sessions bigint DEFAULT 0,
    pageviews bigint DEFAULT 0,
    CONSTRAINT docs_analytics_referrers_daily_pkey PRIMARY KEY (date, referrer)
);

CREATE TABLE public.docs_analytics_utm_daily (
    date text NOT NULL,
    utm_source text NOT NULL,
    utm_medium text NOT NULL,
    utm_campaign text NOT NULL,
    sessions bigint DEFAULT 0,
    pageviews bigint DEFAULT 0,
    CONSTRAINT docs_analytics_utm_daily_pkey PRIMARY KEY (date, utm_source, utm_medium, utm_campaign)
);

CREATE TABLE public.docs_analytics_interactions_daily (
    date text NOT NULL,
    interaction_type text NOT NULL,
    target text NOT NULL,
    count bigint DEFAULT 0,
    CONSTRAINT docs_analytics_interactions_daily_pkey PRIMARY KEY (date, interaction_type, target)
);

CREATE TABLE public.docs_analytics_geo_daily (
    date text NOT NULL,
    country_code text NOT NULL,
    sessions bigint DEFAULT 0,
    pageviews bigint DEFAULT 0,
    CONSTRAINT docs_analytics_geo_daily_pkey PRIMARY KEY (date, country_code)
);

CREATE TABLE public.command_event (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    session_id text,
    command text NOT NULL,
    subcommand text,
    packages text,
    duration_ms bigint DEFAULT 0,
    success bigint DEFAULT 1,
    error text,
    result_count bigint,
    updated_count bigint,
    timestamp text NOT NULL,
    CONSTRAINT command_event_pkey PRIMARY KEY (id),
    CONSTRAINT command_event_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.session (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    session_id text NOT NULL,
    event_type text NOT NULL,
    start_time text,
    end_time text,
    commands_run bigint,
    duration_secs bigint,
    timestamp text NOT NULL,
    CONSTRAINT session_pkey PRIMARY KEY (id),
    CONSTRAINT session_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.performance_metric (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    metric_type text NOT NULL,
    duration_ms bigint NOT NULL,
    context text,
    timestamp text NOT NULL,
    CONSTRAINT performance_metric_pkey PRIMARY KEY (id),
    CONSTRAINT performance_metric_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.feature_usage (
    id text NOT NULL,
    license_id text NOT NULL,
    machine_id text NOT NULL,
    feature text NOT NULL,
    enabled bigint NOT NULL,
    metadata text,
    timestamp text NOT NULL,
    CONSTRAINT feature_usage_pkey PRIMARY KEY (id),
    CONSTRAINT feature_usage_license_id_fkey FOREIGN KEY (license_id) REFERENCES public.licenses(id) ON DELETE CASCADE
);

CREATE TABLE public.analytics_errors (
    error_message text NOT NULL,
    occurrences bigint DEFAULT 0,
    last_occurred_at text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT analytics_errors_pkey PRIMARY KEY (error_message)
);

CREATE TABLE public.analytics_active_users (
    date text NOT NULL,
    machine_id text NOT NULL,
    CONSTRAINT analytics_active_users_pkey PRIMARY KEY (date, machine_id)
);

CREATE TABLE public.analytics_daily (
    date text NOT NULL,
    metric text NOT NULL,
    dimension text NOT NULL,
    value bigint DEFAULT 0,
    CONSTRAINT analytics_daily_pkey PRIMARY KEY (date, metric, dimension)
);

CREATE TABLE public.usage (
    id text NOT NULL,
    license_key text NOT NULL,
    feature text NOT NULL,
    count bigint DEFAULT 1,
    machine_id text,
    timestamp text DEFAULT to_char((clock_timestamp() AT TIME ZONE 'UTC'::text), 'YYYY-MM-DD HH24:MI:SS'::text),
    CONSTRAINT usage_pkey PRIMARY KEY (id)
);
