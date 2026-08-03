-- AI Workbench: hospital registration module
-- Apply once through the Supabase SQL Editor or `supabase db push`.

create extension if not exists "pgcrypto";

do $$
begin
  create type public.availability_status as enum (
    'not_checked',
    'available_today',
    'unavailable_today',
    'booked',
    'completed'
  );
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.appointment_status as enum (
    'scheduled',
    'completed',
    'cancelled'
  );
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  city text not null default '',
  address text not null default '',
  website_url text,
  registration_url text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, name, city)
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  hospital_id uuid not null,
  name text not null check (char_length(trim(name)) > 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint departments_hospital_owner_fk
    foreign key (hospital_id, owner_id)
    references public.hospitals(id, owner_id)
    on delete cascade,
  unique (id, hospital_id, owner_id),
  unique (hospital_id, name)
);

create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  hospital_id uuid not null,
  department_id uuid not null,
  name text not null check (char_length(trim(name)) > 0),
  title text not null default '',
  specialties text not null default '',
  clinic_schedule text not null default '',
  release_time time,
  registration_url text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doctors_department_hospital_owner_fk
    foreign key (department_id, hospital_id, owner_id)
    references public.departments(id, hospital_id, owner_id)
    on delete restrict,
  unique (id, owner_id)
);

create table if not exists public.doctor_statuses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  doctor_id uuid not null,
  status_date date not null default current_date,
  status public.availability_status not null default 'not_checked',
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doctor_statuses_doctor_owner_fk
    foreign key (doctor_id, owner_id)
    references public.doctors(id, owner_id)
    on delete cascade,
  unique (doctor_id, status_date)
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  doctor_id uuid not null,
  appointment_date date,
  status public.appointment_status not null default 'scheduled',
  reference_code text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_doctor_owner_fk
    foreign key (doctor_id, owner_id)
    references public.doctors(id, owner_id)
    on delete restrict
);

create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  doctor_id uuid not null,
  created_at timestamptz not null default now(),
  constraint watchlist_doctor_owner_fk
    foreign key (doctor_id, owner_id)
    references public.doctors(id, owner_id)
    on delete cascade,
  unique (owner_id, doctor_id)
);

create index if not exists hospitals_owner_city_idx
  on public.hospitals (owner_id, city);
create index if not exists departments_hospital_idx
  on public.departments (hospital_id);
create index if not exists doctors_owner_hospital_idx
  on public.doctors (owner_id, hospital_id);
create index if not exists doctors_owner_department_idx
  on public.doctors (owner_id, department_id);
create index if not exists doctor_statuses_doctor_date_idx
  on public.doctor_statuses (doctor_id, status_date desc);
create index if not exists appointments_doctor_date_idx
  on public.appointments (doctor_id, appointment_date desc);
create index if not exists watchlist_owner_created_idx
  on public.watchlist (owner_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists hospitals_set_updated_at on public.hospitals;
create trigger hospitals_set_updated_at
before update on public.hospitals
for each row execute function public.set_updated_at();

drop trigger if exists departments_set_updated_at on public.departments;
create trigger departments_set_updated_at
before update on public.departments
for each row execute function public.set_updated_at();

drop trigger if exists doctors_set_updated_at on public.doctors;
create trigger doctors_set_updated_at
before update on public.doctors
for each row execute function public.set_updated_at();

drop trigger if exists doctor_statuses_set_updated_at on public.doctor_statuses;
create trigger doctor_statuses_set_updated_at
before update on public.doctor_statuses
for each row execute function public.set_updated_at();

drop trigger if exists appointments_set_updated_at on public.appointments;
create trigger appointments_set_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

alter table public.hospitals enable row level security;
alter table public.departments enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_statuses enable row level security;
alter table public.appointments enable row level security;
alter table public.watchlist enable row level security;

drop policy if exists "Users manage their own hospitals" on public.hospitals;
create policy "Users manage their own hospitals" on public.hospitals
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own departments" on public.departments;
create policy "Users manage their own departments" on public.departments
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own doctors" on public.doctors;
create policy "Users manage their own doctors" on public.doctors
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own doctor statuses" on public.doctor_statuses;
create policy "Users manage their own doctor statuses" on public.doctor_statuses
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own appointments" on public.appointments;
create policy "Users manage their own appointments" on public.appointments
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Users manage their own watchlist" on public.watchlist;
create policy "Users manage their own watchlist" on public.watchlist
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.hospitals to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.doctors to authenticated;
grant select, insert, update, delete on public.doctor_statuses to authenticated;
grant select, insert, update, delete on public.appointments to authenticated;
grant select, insert, update, delete on public.watchlist to authenticated;
