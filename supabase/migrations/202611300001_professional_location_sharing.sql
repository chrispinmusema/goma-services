-- Exact map positions are private unless a professional opts in.
alter table public.professionals
  add column if not exists share_exact_location boolean not null default false;

create or replace function public.set_my_professional_location(
  p_latitude double precision,
  p_longitude double precision,
  p_share_exact_location boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (p_latitude is null) <> (p_longitude is null) then
    raise exception 'Latitude and longitude must be supplied together';
  end if;
  if p_latitude is not null and (
    p_latitude < -90 or p_latitude > 90 or p_longitude < -180 or p_longitude > 180
  ) then
    raise exception 'Invalid coordinates';
  end if;
  if p_share_exact_location and p_latitude is null then
    raise exception 'Coordinates are required to share an exact location';
  end if;
  if auth.uid() is null or (select public.current_app_role()) <> 'professional' then
    raise exception 'Professional account required' using errcode = '42501';
  end if;

  update public.professionals
  set location = case when p_latitude is null then null else
        extensions.st_setsrid(extensions.st_makepoint(p_longitude, p_latitude), 4326)::extensions.geography
      end,
      share_exact_location = coalesce(p_share_exact_location, false)
  where profile_id = (select auth.uid());
  if not found then
    raise exception 'Professional profile not found' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.my_professional_location()
returns table(latitude double precision, longitude double precision, share_exact_location boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select extensions.st_y(p.location::extensions.geometry),
         extensions.st_x(p.location::extensions.geometry),
         p.share_exact_location
  from public.professionals p
  where p.profile_id = (select auth.uid())
    and (select public.current_app_role()) = 'professional';
$$;

create or replace function public.public_professional_map()
returns table(
  profile_id uuid,
  display_name text,
  category_name text,
  neighborhood text,
  latitude double precision,
  longitude double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.profile_id, pr.display_name, c.name, pr.neighborhood,
         extensions.st_y(p.location::extensions.geometry),
         extensions.st_x(p.location::extensions.geometry)
  from public.professionals p
  join public.profiles pr on pr.id = p.profile_id
  join public.categories c on c.id = p.category_id
  where p.status = 'verified'
    and p.share_exact_location
    and p.location is not null
  order by pr.display_name;
$$;

revoke all on function public.set_my_professional_location(double precision, double precision, boolean) from public;
grant execute on function public.set_my_professional_location(double precision, double precision, boolean) to authenticated;
revoke all on function public.my_professional_location() from public;
grant execute on function public.my_professional_location() to authenticated;
revoke all on function public.public_professional_map() from public;
grant execute on function public.public_professional_map() to anon, authenticated;
