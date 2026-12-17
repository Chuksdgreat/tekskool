-- Helpers, triggers, grants and Row Level Security.

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and not is_suspended);
$$;

create function public.is_approved_instructor() returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p join instructor_profiles ip on ip.user_id = p.id
    where p.id = auth.uid() and p.role = 'instructor' and not p.is_suspended and not ip.is_suspended
  );
$$;

create function public.owns_course(p_course uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from courses where id = p_course and instructor_id = auth.uid());
$$;

create function public.is_enrolled(p_course uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from enrolments where course_id = p_course and user_id = auth.uid() and revoked_at is null);
$$;

-- New auth user -> profile. Role is ALWAYS student; roles are only changed by admin-controlled code.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Courses created by an admin are TekSkool-owned (platform keeps 100%).
create function public.tg_course_defaults() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.is_platform_owned := exists (select 1 from profiles where id = new.instructor_id and role = 'admin');
  new.status := 'draft';
  return new;
end $$;
create trigger course_defaults before insert on courses for each row execute function public.tg_course_defaults();

create function public.tg_touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger courses_touch before update on courses for each row execute function public.tg_touch();

-- Denormalised curriculum counts.
create function public.fn_refresh_course_stats(p_course uuid) returns void language sql security definer set search_path = public as $$
  update courses set
    module_count = (select count(*) from course_modules where course_id = p_course),
    lesson_count = (select count(*) from lessons where course_id = p_course),
    duration_seconds = coalesce((select sum(duration_seconds) from lessons where course_id = p_course), 0)
  where id = p_course;
$$;
create function public.tg_refresh_stats() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform fn_refresh_course_stats(coalesce(new.course_id, old.course_id));
  return null;
end $$;
create trigger lessons_stats after insert or update or delete on lessons for each row execute function public.tg_refresh_stats();
create trigger modules_stats after insert or update or delete on course_modules for each row execute function public.tg_refresh_stats();

-- Rating aggregates (hidden reviews are excluded).
create function public.tg_review_stats() returns trigger language plpgsql security definer set search_path = public as $$
declare c uuid := coalesce(new.course_id, old.course_id);
begin
  update courses set
    rating_avg = coalesce((select round(avg(rating)::numeric, 2) from reviews where course_id = c and not is_hidden), 0),
    rating_count = (select count(*) from reviews where course_id = c and not is_hidden)
  where id = c;
  return null;
end $$;
create trigger reviews_stats after insert or update or delete on reviews for each row execute function public.tg_review_stats();

-- Public, limited-column view of instructors (no email, no payout data).
create view public.course_instructors as
  select p.id, p.full_name, p.avatar_url, ip.headline, ip.bio, ip.expertise, ip.website
  from profiles p left join instructor_profiles ip on ip.user_id = p.id
  where p.role in ('instructor','admin') and not p.is_suspended and coalesce(not ip.is_suspended, true);
grant select on public.course_instructors to anon, authenticated;

-- ---------- Column-level privileges (defence in depth beneath RLS) ----------
revoke update on profiles from anon, authenticated;
grant  update (full_name, avatar_url) on profiles to authenticated;

revoke update on instructor_profiles from anon, authenticated;
grant  update (headline, bio, expertise, website) on instructor_profiles to authenticated;

revoke insert, update on courses from anon, authenticated;
grant insert (instructor_id, category_id, title, slug, short_description, description, thumbnail_url, preview_provider, preview_video_id,
              price_ngn, discount_price_ngn, level, objectives, requirements, target_audience, certificate_enabled) on courses to authenticated;
grant update (category_id, title, short_description, description, thumbnail_url, preview_provider, preview_video_id,
              price_ngn, discount_price_ngn, level, objectives, requirements, target_audience, certificate_enabled) on courses to authenticated;

-- Money / access tables are written only by SECURITY DEFINER functions or the server (service role).
revoke insert, update, delete on orders, payments, enrolments, commissions, instructor_earnings, withdrawals, refunds,
  lesson_progress, certificates, activity_logs from anon, authenticated;
revoke insert, update, delete on instructor_applications from anon, authenticated;
grant insert (user_id, headline, expertise, bio, experience, portfolio_url, course_idea) on instructor_applications to authenticated;
revoke update on reviews from anon, authenticated;
grant update (rating, comment) on reviews to authenticated;
revoke select on instructor_payout_details from anon;

-- ---------- Enable RLS everywhere ----------
alter table profiles enable row level security;
alter table instructor_applications enable row level security;
alter table instructor_profiles enable row level security;
alter table instructor_payout_details enable row level security;
alter table categories enable row level security;
alter table courses enable row level security;
alter table course_modules enable row level security;
alter table lessons enable row level security;
alter table lesson_videos enable row level security;
alter table lesson_resources enable row level security;
alter table coupons enable row level security;
alter table orders enable row level security;
alter table payments enable row level security;
alter table enrolments enable row level security;
alter table commissions enable row level security;
alter table withdrawals enable row level security;
alter table instructor_earnings enable row level security;
alter table refunds enable row level security;
alter table lesson_progress enable row level security;
alter table certificates enable row level security;
alter table reviews enable row level security;
alter table platform_settings enable row level security;
alter table activity_logs enable row level security;
alter table newsletter_subscribers enable row level security;
alter table contact_messages enable row level security;

-- ---------- Policies ----------
-- profiles
create policy profiles_self_select on profiles for select using (id = auth.uid());
create policy profiles_admin_all  on profiles for all using (is_admin()) with check (is_admin());
create policy profiles_self_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- instructor applications
create policy apps_insert_own on instructor_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
create policy apps_select_own on instructor_applications for select using (user_id = auth.uid());
create policy apps_admin_all  on instructor_applications for all using (is_admin()) with check (is_admin());

-- instructor profiles + payout details
create policy ip_select_own  on instructor_profiles for select using (user_id = auth.uid());
create policy ip_update_own  on instructor_profiles for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ip_admin_all   on instructor_profiles for all using (is_admin()) with check (is_admin());
create policy payout_own_all on instructor_payout_details for all
  using (user_id = auth.uid() and is_approved_instructor()) with check (user_id = auth.uid() and is_approved_instructor());
create policy payout_admin_select on instructor_payout_details for select using (is_admin());

-- categories
create policy cat_public_select on categories for select using (is_active or is_admin());
create policy cat_instructor_insert on categories for insert to authenticated with check (is_approved_instructor() and created_by = auth.uid());
create policy cat_admin_all on categories for all using (is_admin()) with check (is_admin());

-- courses
create policy courses_public_select on courses for select using (status = 'published');
create policy courses_owner_select  on courses for select using (instructor_id = auth.uid());
create policy courses_enrolled_select on courses for select using (is_enrolled(id));
create policy courses_owner_insert  on courses for insert to authenticated
  with check (instructor_id = auth.uid() and (is_approved_instructor() or is_admin()));
create policy courses_owner_update  on courses for update to authenticated
  using (instructor_id = auth.uid() and status <> 'suspended' and (is_approved_instructor() or is_admin()))
  with check (instructor_id = auth.uid());
create policy courses_admin_all on courses for all using (is_admin()) with check (is_admin());

-- curriculum (titles/descriptions are public for published courses; video ids are NOT here)
create policy modules_public_select on course_modules for select
  using (exists (select 1 from courses c where c.id = course_id and c.status = 'published') or owns_course(course_id) or is_enrolled(course_id));
create policy modules_owner_write on course_modules for all using (owns_course(course_id)) with check (owns_course(course_id));
create policy modules_admin_all on course_modules for all using (is_admin()) with check (is_admin());

create policy lessons_public_select on lessons for select
  using (exists (select 1 from courses c where c.id = course_id and c.status = 'published') or owns_course(course_id) or is_enrolled(course_id));
create policy lessons_owner_write on lessons for all using (owns_course(course_id)) with check (owns_course(course_id));
create policy lessons_admin_all on lessons for all using (is_admin()) with check (is_admin());

create policy videos_owner_all on lesson_videos for all using (owns_course(course_id)) with check (owns_course(course_id));
create policy videos_admin_all on lesson_videos for all using (is_admin()) with check (is_admin());

create policy resources_select on lesson_resources for select using (is_enrolled(course_id) or owns_course(course_id) or is_admin());
create policy resources_owner_write on lesson_resources for all using (owns_course(course_id)) with check (owns_course(course_id));

-- coupons
create policy coupons_owner_all on coupons for all
  using (instructor_id = auth.uid() and is_approved_instructor())
  with check (instructor_id = auth.uid() and is_approved_instructor() and (course_id is null or owns_course(course_id)));
create policy coupons_admin_all on coupons for all using (is_admin()) with check (is_admin());

-- commerce (read-only for owners)
create policy orders_own_select on orders for select using (user_id = auth.uid());
create policy orders_admin_select on orders for select using (is_admin());
create policy payments_own_select on payments for select using (exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy payments_admin_select on payments for select using (is_admin());
create policy enrol_own_select on enrolments for select using (user_id = auth.uid());
create policy enrol_admin_select on enrolments for select using (is_admin());
create policy comm_instructor_select on commissions for select using (instructor_id = auth.uid());
create policy comm_admin_select on commissions for select using (is_admin());
create policy earn_instructor_select on instructor_earnings for select using (instructor_id = auth.uid());
create policy earn_admin_select on instructor_earnings for select using (is_admin());
create policy wd_instructor_select on withdrawals for select using (instructor_id = auth.uid());
create policy wd_admin_select on withdrawals for select using (is_admin());
create policy refunds_admin_select on refunds for select using (is_admin());

-- learning
create policy progress_own_select on lesson_progress for select using (user_id = auth.uid());
create policy cert_own_select on certificates for select using (user_id = auth.uid());
create policy cert_admin_select on certificates for select using (is_admin());

-- reviews
create policy reviews_public_select on reviews for select using (not is_hidden or user_id = auth.uid() or is_admin());
create policy reviews_enrolled_insert on reviews for insert to authenticated with check (user_id = auth.uid() and is_enrolled(course_id));
create policy reviews_own_update on reviews for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy reviews_own_delete on reviews for delete using (user_id = auth.uid());
create policy reviews_admin_all on reviews for all using (is_admin()) with check (is_admin());

-- settings, logs
create policy settings_public_select on platform_settings for select using (key in ('default_commission_rate','site_name','min_withdrawal_ngn','certificate_completion_percent') or is_admin());
create policy settings_admin_write on platform_settings for all using (is_admin()) with check (is_admin());
create policy logs_admin_select on activity_logs for select using (is_admin());

-- newsletter / contact: inserts go through the server (service role); admins can read
create policy newsletter_admin_select on newsletter_subscribers for select using (is_admin());
create policy contact_admin_select on contact_messages for select using (is_admin());

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values
  ('thumbnails','thumbnails', true), ('avatars','avatars', true), ('resources','resources', false)
on conflict (id) do nothing;

create policy "public read images" on storage.objects for select using (bucket_id in ('thumbnails','avatars'));
create policy "owner read resources" on storage.objects for select to authenticated
  using (bucket_id = 'resources' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('thumbnails','avatars','resources') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner update own folder" on storage.objects for update to authenticated
  using (bucket_id in ('thumbnails','avatars','resources') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner delete own folder" on storage.objects for delete to authenticated
  using (bucket_id in ('thumbnails','avatars','resources') and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Extra hardening ----------
revoke insert on reviews from anon, authenticated;
grant insert (course_id, user_id, rating, comment) on reviews to authenticated;

revoke insert, update on coupons from anon, authenticated;
grant insert (code, discount_type, value, course_id, instructor_id, created_by, max_redemptions, expires_at) on coupons to authenticated;
grant update (is_active) on coupons to authenticated;

-- Child rows must belong to the same course as their parent (stops cross-course attachment).
create function public.tg_same_course() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'lessons' then
    if not exists (select 1 from course_modules where id = new.module_id and course_id = new.course_id) then raise exception 'Module does not belong to this course'; end if;
  else
    if not exists (select 1 from lessons where id = new.lesson_id and course_id = new.course_id) then raise exception 'Lesson does not belong to this course'; end if;
  end if;
  return new;
end $$;
create trigger lessons_same_course before insert or update on lessons for each row execute function public.tg_same_course();
create trigger videos_same_course before insert or update on lesson_videos for each row execute function public.tg_same_course();
create trigger resources_same_course before insert or update on lesson_resources for each row execute function public.tg_same_course();
