-- TekSkool schema. Run migrations in order: 001, 002, 003.
create extension if not exists pgcrypto;

create type user_role          as enum ('student','instructor','admin');
create type application_status as enum ('pending','approved','rejected');
create type course_status      as enum ('draft','pending_review','published','rejected','suspended');
create type order_status       as enum ('pending','paid','failed','refunded');
create type payment_status     as enum ('pending','success','failed','refunded');
create type withdrawal_status  as enum ('pending','approved','paid','rejected');
create type ledger_type        as enum ('sale','refund','withdrawal','withdrawal_reversal');

-- ---------- Identity ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  role user_role not null default 'student',
  is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table instructor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  headline text not null,
  expertise text not null,
  bio text not null,
  experience text,
  portfolio_url text,
  course_idea text,
  status application_status not null default 'pending',
  review_note text,
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_application on instructor_applications(user_id) where status = 'pending';

create table instructor_profiles (
  user_id uuid primary key references profiles(id) on delete cascade,
  headline text not null default '',
  bio text not null default '',
  expertise text[] not null default '{}',
  website text,
  commission_rate numeric(5,2) check (commission_rate between 0 and 100), -- null = platform default
  is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

-- Private payout details: never exposed through public views.
create table instructor_payout_details (
  user_id uuid primary key references profiles(id) on delete cascade,
  bank_name text not null,
  account_name text not null,
  account_number text not null,
  updated_at timestamptz not null default now()
);

-- ---------- Catalogue ----------
create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references profiles(id),
  category_id uuid references categories(id),
  title text not null,
  slug text not null unique,
  short_description text not null default '',
  description text not null default '',
  thumbnail_url text,
  preview_provider text check (preview_provider in ('bunny','cloudflare')),
  preview_video_id text,
  price_ngn numeric(12,2) not null default 0 check (price_ngn >= 0),
  discount_price_ngn numeric(12,2) check (discount_price_ngn >= 0),
  level text not null default 'beginner' check (level in ('beginner','intermediate','advanced','all')),
  objectives text[] not null default '{}',
  requirements text[] not null default '{}',
  target_audience text[] not null default '{}',
  status course_status not null default 'draft',
  rejection_reason text,
  is_featured boolean not null default false,
  is_platform_owned boolean not null default false,
  commission_rate_override numeric(5,2) check (commission_rate_override between 0 and 100),
  certificate_enabled boolean not null default true,
  module_count int not null default 0,
  lesson_count int not null default 0,
  duration_seconds int not null default 0,
  enrolment_count int not null default 0,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  submitted_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index courses_status_idx on courses(status);
create index courses_instructor_idx on courses(instructor_id);
create index courses_category_idx on courses(category_id);

create table course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index modules_course_idx on course_modules(course_id, position);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references course_modules(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  position int not null default 0,
  duration_seconds int not null default 0,
  is_free_preview boolean not null default false,
  created_at timestamptz not null default now()
);
create index lessons_course_idx on lessons(course_id, position);

-- Video identifiers are kept apart from lessons so public curriculum reads never leak them.
create table lesson_videos (
  lesson_id uuid primary key references lessons(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  provider text not null check (provider in ('bunny','cloudflare')),
  video_id text not null,
  created_at timestamptz not null default now()
);

create table lesson_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  file_path text not null,            -- path inside the private 'resources' bucket
  created_at timestamptz not null default now()
);

-- ---------- Commerce ----------
create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  value numeric(12,2) not null check (value > 0),
  course_id uuid references courses(id) on delete cascade,
  instructor_id uuid references profiles(id) on delete cascade,
  max_redemptions int,
  redeemed_count int not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create unique index coupons_code_unique on coupons (upper(code));

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  course_id uuid not null references courses(id),
  coupon_id uuid references coupons(id),
  reference text not null unique,
  list_price numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'NGN',
  provider text not null check (provider in ('paystack','flutterwave','free')),
  status order_status not null default 'pending',
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index one_paid_order_per_user_course on orders(user_id, course_id) where status = 'paid';
create index orders_user_idx on orders(user_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  provider text not null,
  provider_reference text not null,
  amount numeric(12,2) not null,
  currency text not null,
  status payment_status not null,
  raw jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_reference)
);

create table enrolments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  course_id uuid not null references courses(id),
  order_id uuid references orders(id),
  source text not null default 'purchase' check (source in ('purchase','grant')),
  last_lesson_id uuid references lessons(id) on delete set null,
  last_accessed_at timestamptz,
  completed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table commissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id),   -- one commission per order: no duplicates
  course_id uuid not null references courses(id),
  instructor_id uuid not null references profiles(id),
  gross_amount numeric(12,2) not null,
  rate numeric(5,2) not null,
  platform_amount numeric(12,2) not null,
  instructor_amount numeric(12,2) not null,
  status text not null default 'active' check (status in ('active','reversed')),
  created_at timestamptz not null default now()
);

create table withdrawals (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references profiles(id),
  amount numeric(12,2) not null check (amount > 0),
  status withdrawal_status not null default 'pending',
  bank_snapshot jsonb not null,
  payout_reference text,
  admin_note text,
  processed_by uuid references profiles(id),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index withdrawals_reference_unique on withdrawals(payout_reference) where payout_reference is not null;

-- Append-only ledger. Available balance = sum(amount).
create table instructor_earnings (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references profiles(id),
  entry_type ledger_type not null,
  amount numeric(12,2) not null,            -- signed
  commission_id uuid references commissions(id),
  withdrawal_id uuid references withdrawals(id),
  description text,
  created_at timestamptz not null default now(),
  unique (commission_id, entry_type),
  unique (withdrawal_id, entry_type)
);
create index earnings_instructor_idx on instructor_earnings(instructor_id, created_at desc);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id),
  amount numeric(12,2) not null,
  reason text,
  provider_refund_reference text,
  processed_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- Learning ----------
create table lesson_progress (
  user_id uuid not null references profiles(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  position_seconds int not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text not null unique,
  user_id uuid not null references profiles(id),
  course_id uuid not null references courses(id),
  student_name text not null,
  course_title text not null,
  instructor_name text not null,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  is_hidden boolean not null default false,
  is_reported boolean not null default false,
  report_reason text,
  created_at timestamptz not null default now(),
  unique (course_id, user_id)
);

-- ---------- Platform ----------
create table platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  entity_type text,
  entity_id text,
  metadata jsonb,
  created_at timestamptz not null default now()
);
create index activity_created_idx on activity_logs(created_at desc);

create table newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, subject text, message text not null,
  created_at timestamptz not null default now()
);

-- ---------- Seed: configuration and the initial categories only (no demo data) ----------
insert into platform_settings(key, value) values
  ('default_commission_rate', '20'),
  ('min_withdrawal_ngn', '5000'),
  ('certificate_completion_percent', '90'),
  ('site_name', '"TekSkool"'),
  ('support_email', '""');

insert into categories(name, slug) values
  ('Data Analytics','data-analytics'), ('Microsoft Excel','microsoft-excel'), ('Power BI','power-bi'),
  ('SQL and Databases','sql-and-databases'), ('Artificial Intelligence','artificial-intelligence'),
  ('AI Automation','ai-automation'), ('Business and Entrepreneurship','business-and-entrepreneurship'),
  ('Digital Marketing','digital-marketing'), ('Software Development','software-development'),
  ('Other Skills','other-skills');
