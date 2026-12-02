-- High Heaven view-once campaign manager.
-- The business WhatsApp number below is a workspace setting default, not an API credential.
-- This schema does not send WhatsApp messages. A human confirms sends in the app.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null default 'High Heaven',
  default_country_code text not null default '+237',
  business_whatsapp text not null default '+237682774178',
  display_name text not null default 'Admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.business_whatsapp is
  'Workspace setting for the handset the team sends from. Not a secret and not used to log into WhatsApp.';

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null,
  phone_e164 text not null,
  notes text not null default '',
  status text not null default 'ineligible' check (status in ('eligible', 'ineligible', 'opted_out')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, phone_e164)
);

create table public.contact_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table public.contact_group_members (
  group_id uuid not null references public.contact_groups (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, contact_id)
);

create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  source text not null,
  consented_at timestamptz not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  check (length(trim(source)) > 0)
);

create table public.opt_outs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  phone_e164 text not null,
  reason text not null default '',
  opted_out_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_id, phone_e164)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  video_filename text not null default '',
  video_note text not null default '',
  status text not null default 'active' check (status in ('draft', 'active', 'paused', 'stopped', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paused_at timestamptz,
  stopped_at timestamptz,
  cancelled_at timestamptz,
  completed_at timestamptz
);

create table public.campaign_recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  position integer not null check (position > 0),
  status text not null default 'pending' check (
    status in (
      'pending',
      'chat_opened',
      'manually_confirmed_sent',
      'replied',
      'failed',
      'skipped',
      'opted_out'
    )
  ),
  chat_opened_at timestamptz,
  manually_confirmed_at timestamptz,
  replied_at timestamptz,
  failed_at timestamptz,
  failure_note text not null default '',
  skipped_at timestamptz,
  skip_reason text not null default '',
  opted_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, contact_id),
  unique (campaign_id, position),
  check (status <> 'manually_confirmed_sent' or manually_confirmed_at is not null)
);

comment on column public.campaign_recipients.chat_opened_at is
  'When the operator opened a wa.me chat. This is not a send and not delivery.';
comment on column public.campaign_recipients.manually_confirmed_at is
  'Server time the operator attested they sent a native view-once video. Not a WhatsApp delivery receipt.';

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index contacts_owner_idx on public.contacts (owner_id);
create index contacts_phone_idx on public.contacts (owner_id, phone_e164);
create index groups_owner_idx on public.contact_groups (owner_id);
create index members_owner_idx on public.contact_group_members (owner_id);
create index consent_contact_idx on public.consent_records (contact_id);
create index opt_outs_phone_idx on public.opt_outs (owner_id, phone_e164);
create index campaigns_owner_idx on public.campaigns (owner_id, created_at desc);
create index recipients_campaign_idx on public.campaign_recipients (campaign_id, position);
create index activity_owner_idx on public.activity_logs (owner_id, created_at desc);

create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger contacts_updated_at before update on public.contacts
for each row execute function public.set_updated_at();
create trigger campaigns_updated_at before update on public.campaigns
for each row execute function public.set_updated_at();
create trigger recipients_updated_at before update on public.campaign_recipients
for each row execute function public.set_updated_at();

create or replace function public.guard_recipient_status()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.owner_id is distinct from old.owner_id then
    raise exception 'owner cannot be reassigned';
  end if;
  if tg_op = 'UPDATE' and old.status = 'failed' and new.status is distinct from 'failed' then
    raise exception 'failed sends cannot be retried';
  end if;
  if new.status = 'manually_confirmed_sent' and new.manually_confirmed_at is null then
    raise exception 'manual confirmation requires a timestamp';
  end if;
  if tg_op = 'INSERT' and new.status = 'manually_confirmed_sent' then
    raise exception 'a new recipient cannot start as confirmed';
  end if;
  if tg_op = 'UPDATE'
     and new.status = 'manually_confirmed_sent'
     and old.status is distinct from 'chat_opened'
     and old.status is distinct from 'manually_confirmed_sent' then
    raise exception 'confirm only after the chat was opened; opening a chat is not a send';
  end if;
  return new;
end;
$$;

create trigger campaign_recipients_guard
before insert or update on public.campaign_recipients
for each row execute function public.guard_recipient_status();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, business_name, default_country_code, business_whatsapp, display_name)
  values (
    new.id,
    'High Heaven',
    '+237',
    '+237682774178',
    coalesce(new.raw_user_meta_data ->> 'display_name', 'Admin')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.contact_groups enable row level security;
alter table public.contact_group_members enable row level security;
alter table public.consent_records enable row level security;
alter table public.opt_outs enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_recipients enable row level security;
alter table public.activity_logs enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy contacts_all on public.contacts for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy groups_all on public.contact_groups for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy members_all on public.contact_group_members for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy consent_all on public.consent_records for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy opt_outs_all on public.opt_outs for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy campaigns_all on public.campaigns for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy recipients_all on public.campaign_recipients for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy activity_select on public.activity_logs for select to authenticated using (owner_id = auth.uid());
create policy activity_insert on public.activity_logs for insert to authenticated with check (owner_id = auth.uid());

revoke all on table public.profiles from anon;
revoke all on table public.contacts from anon;
revoke all on table public.contact_groups from anon;
revoke all on table public.contact_group_members from anon;
revoke all on table public.consent_records from anon;
revoke all on table public.opt_outs from anon;
revoke all on table public.campaigns from anon;
revoke all on table public.campaign_recipients from anon;
revoke all on table public.activity_logs from anon;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.contacts to authenticated;
grant select, insert, update, delete on table public.contact_groups to authenticated;
grant select, insert, update, delete on table public.contact_group_members to authenticated;
grant select, insert, update, delete on table public.consent_records to authenticated;
grant select, insert, update, delete on table public.opt_outs to authenticated;
grant select, insert, update, delete on table public.campaigns to authenticated;
grant select, insert, update, delete on table public.campaign_recipients to authenticated;
grant select, insert on table public.activity_logs to authenticated;
