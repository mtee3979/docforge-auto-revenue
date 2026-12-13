-- ==============================================================================
-- DocForge AI — Supabase Free Tier Schema (PostgreSQL)
-- Paste this into Supabase Dashboard -> SQL Editor -> Run once.
-- ==============================================================================

create table if not exists orders (
  order_code text primary key,
  product_id text not null,
  product_name text not null,
  market text not null default 'VN', -- 'VN' | 'GLOBAL' | 'SOLANA_DEVNET'
  currency text not null default 'VND', -- 'VND' | 'USD' | 'USDC'
  amount numeric not null,
  customer_email text,
  customer_name text,
  payment_method text not null default 'VIETQR_CASSO', -- 'VIETQR_CASSO' | 'GUMROAD' | 'PAYPAL' | 'SOLANA_DEVNET_USDC' | 'SANDBOX'
  status text not null default 'PENDING', -- 'PENDING' | 'PAID' | 'FAILED'
  license_key text,
  provider_tx_id text,
  utm_source text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists licenses (
  license_key text primary key,
  product_id text not null,
  order_code text references orders(order_code),
  customer_email text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id bigserial primary key,
  event_type text not null, -- 'pageview' | 'tool_run' | 'ai_chat' | 'checkout_open' | 'purchase'
  tool_name text,
  locale text default 'vi',
  utm_source text,
  path text,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id text primary key,
  source text not null,
  title text not null,
  url text not null,
  snippet text,
  matched_tool text not null,
  draft_reply text not null,
  status text not null default 'NEW', -- 'NEW' | 'APPROVED' | 'DISMISSED'
  discovered_at timestamptz not null default now()
);

create table if not exists feedback (
  id text primary key,
  tool_name text not null,
  category text not null default 'FEEDBACK', -- 'BUG' | 'FEATURE' | 'UX' | 'AUTO_ERROR'
  rating int,
  message text not null,
  locale text default 'vi',
  status text not null default 'OPEN', -- 'OPEN' | 'RESOLVED'
  created_at timestamptz not null default now()
);

create table if not exists subscribers (
  email text primary key,
  locale text default 'vi',
  utm_source text default 'direct',
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_status on orders(status);
create unique index if not exists idx_orders_provider_tx_id_unique on orders(provider_tx_id) where provider_tx_id is not null;
create index if not exists idx_events_type on analytics_events(event_type);
create index if not exists idx_leads_status on leads(status);
create index if not exists idx_feedback_status on feedback(status);
