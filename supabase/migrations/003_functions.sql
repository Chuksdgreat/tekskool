-- Business-critical functions. Money functions are callable ONLY by the server (service_role).

create function public.log_activity(p_actor uuid, p_action text, p_type text, p_id text, p_meta jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into activity_logs(actor_id, action, entity_type, entity_id, metadata) values (p_actor, p_action, p_type, p_id, p_meta);
$$;

create function public.setting_numeric(p_key text, p_default numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::numeric from platform_settings where key = p_key), p_default);
$$;

-- ---------- Payment completion (idempotent, atomic) ----------
create function public.fn_complete_order(
  p_reference text, p_provider text, p_provider_ref text, p_amount numeric, p_currency text, p_raw jsonb
) returns text language plpgsql security definer set search_path = public as $$
declare
  o orders%rowtype; c courses%rowtype;
  v_rate numeric; v_platform numeric; v_instr numeric; v_commission uuid;
begin
  select * into o from orders where reference = p_reference for update;   -- serialises concurrent verify + webhook
  if not found then return 'order_not_found'; end if;
  if o.status = 'paid' then return 'already_processed'; end if;
  if o.status = 'refunded' then return 'refunded'; end if;

  if p_amount <> o.amount or upper(p_currency) <> upper(o.currency) then
    insert into payments(order_id, provider, provider_reference, amount, currency, status, raw)
      values (o.id, p_provider, p_provider_ref, p_amount, p_currency, 'failed', p_raw) on conflict do nothing;
    perform log_activity(null, 'payment_amount_mismatch', 'order', o.id::text,
      jsonb_build_object('expected', o.amount, 'received', p_amount, 'currency', p_currency));
    return 'amount_mismatch';
  end if;

  insert into payments(order_id, provider, provider_reference, amount, currency, status, raw, verified_at)
    values (o.id, p_provider, p_provider_ref, p_amount, p_currency, 'success', p_raw, now())
    on conflict (provider, provider_reference) do nothing;
  if not found then return 'duplicate_payment'; end if;

  -- Already enrolled through another paid order: keep the money record, flag for refund, never double-enrol or double-commission.
  if exists (select 1 from enrolments where user_id = o.user_id and course_id = o.course_id and revoked_at is null) then
    update orders set status = 'failed', note = 'Duplicate purchase - refund required' where id = o.id;
    perform log_activity(null, 'duplicate_payment_needs_refund', 'order', o.id::text, null);
    return 'duplicate_enrolment';
  end if;

  update orders set status = 'paid', paid_at = now() where id = o.id;

  insert into enrolments(user_id, course_id, order_id, source)
    values (o.user_id, o.course_id, o.id, 'purchase')
    on conflict (user_id, course_id) do update set revoked_at = null, order_id = excluded.order_id;
  update courses set enrolment_count = (select count(*) from enrolments where course_id = o.course_id and revoked_at is null)
    where id = o.course_id;

  if o.coupon_id is not null then update coupons set redeemed_count = redeemed_count + 1 where id = o.coupon_id; end if;

  select * into c from courses where id = o.course_id;
  if c.is_platform_owned then
    v_rate := 100;
  else
    v_rate := coalesce(c.commission_rate_override,
                       (select commission_rate from instructor_profiles where user_id = c.instructor_id),
                       setting_numeric('default_commission_rate', 20));
  end if;
  v_platform := round(o.amount * v_rate / 100, 2);
  v_instr    := o.amount - v_platform;

  if o.amount > 0 then
    insert into commissions(order_id, course_id, instructor_id, gross_amount, rate, platform_amount, instructor_amount)
      values (o.id, o.course_id, c.instructor_id, o.amount, v_rate, v_platform, v_instr)
      on conflict (order_id) do nothing returning id into v_commission;
    if v_commission is not null and v_instr > 0 then
      insert into instructor_earnings(instructor_id, entry_type, amount, commission_id, description)
        values (c.instructor_id, 'sale', v_instr, v_commission, 'Sale of ' || c.title) on conflict do nothing;
    end if;
  end if;

  perform log_activity(o.user_id, 'order_paid', 'order', o.id::text, jsonb_build_object('amount', o.amount, 'rate', v_rate));
  return 'paid';
end $$;

create function public.fn_mark_order_failed(p_reference text) returns void language sql security definer set search_path = public as $$
  update orders set status = 'failed' where reference = p_reference and status = 'pending';
$$;

-- Full refund: reverses commission and instructor earning, revokes access.
create function public.fn_refund_order(p_order uuid, p_admin uuid, p_reason text, p_provider_ref text)
returns text language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; cm commissions%rowtype;
begin
  select * into o from orders where id = p_order for update;
  if not found then return 'order_not_found'; end if;
  if o.status <> 'paid' then return 'not_refundable'; end if;

  insert into refunds(order_id, amount, reason, provider_refund_reference, processed_by)
    values (o.id, o.amount, p_reason, p_provider_ref, p_admin) on conflict (order_id) do nothing;
  update orders set status = 'refunded' where id = o.id;
  update payments set status = 'refunded' where order_id = o.id and status = 'success';
  update enrolments set revoked_at = now() where user_id = o.user_id and course_id = o.course_id;
  update courses set enrolment_count = (select count(*) from enrolments where course_id = o.course_id and revoked_at is null) where id = o.course_id;

  select * into cm from commissions where order_id = o.id for update;
  if found and cm.status = 'active' then
    update commissions set status = 'reversed' where id = cm.id;
    if cm.instructor_amount > 0 then
      insert into instructor_earnings(instructor_id, entry_type, amount, commission_id, description)
        values (cm.instructor_id, 'refund', -cm.instructor_amount, cm.id, 'Refund of order ' || o.reference) on conflict do nothing;
    end if;
  end if;
  perform log_activity(p_admin, 'order_refunded', 'order', o.id::text, jsonb_build_object('reason', p_reason));
  return 'refunded';
end $$;

-- ---------- Withdrawals ----------
create function public.fn_request_withdrawal(p_amount numeric) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_balance numeric; v_min numeric; v_bank instructor_payout_details%rowtype; v_id uuid;
begin
  if v_uid is null or not is_approved_instructor() then raise exception 'Only approved instructors can withdraw'; end if;
  perform pg_advisory_xact_lock(hashtext('wd:' || v_uid::text));            -- serialise requests per instructor
  select * into v_bank from instructor_payout_details where user_id = v_uid;
  if not found then raise exception 'Add your payout details first'; end if;
  v_min := setting_numeric('min_withdrawal_ngn', 5000);
  select coalesce(sum(amount), 0) into v_balance from instructor_earnings where instructor_id = v_uid;
  if p_amount < v_min then raise exception 'Minimum withdrawal is %', v_min; end if;
  if p_amount > v_balance then raise exception 'Amount exceeds your available balance'; end if;
  insert into withdrawals(instructor_id, amount, bank_snapshot)
    values (v_uid, p_amount, jsonb_build_object('bank_name', v_bank.bank_name, 'account_name', v_bank.account_name, 'account_number', v_bank.account_number))
    returning id into v_id;
  insert into instructor_earnings(instructor_id, entry_type, amount, withdrawal_id, description)
    values (v_uid, 'withdrawal', -p_amount, v_id, 'Withdrawal request');
  perform log_activity(v_uid, 'withdrawal_requested', 'withdrawal', v_id::text, jsonb_build_object('amount', p_amount));
  return v_id;
end $$;

-- action: 'approve' | 'pay' | 'reject'. Row-locked and status-guarded so repeated clicks cannot double process.
create function public.fn_review_withdrawal(p_id uuid, p_action text, p_reference text, p_note text)
returns text language plpgsql security definer set search_path = public as $$
declare w withdrawals%rowtype;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into w from withdrawals where id = p_id for update;
  if not found then return 'not_found'; end if;

  if p_action = 'approve' then
    if w.status <> 'pending' then return 'invalid_state'; end if;
    update withdrawals set status = 'approved', admin_note = p_note, processed_by = auth.uid() where id = p_id;
  elsif p_action = 'pay' then
    if w.status not in ('pending','approved') then return 'invalid_state'; end if;
    if coalesce(trim(p_reference), '') = '' then raise exception 'A payout reference is required'; end if;
    update withdrawals set status = 'paid', payout_reference = trim(p_reference), admin_note = p_note,
      processed_by = auth.uid(), processed_at = now() where id = p_id;
  elsif p_action = 'reject' then
    if w.status not in ('pending','approved') then return 'invalid_state'; end if;
    update withdrawals set status = 'rejected', admin_note = p_note, processed_by = auth.uid(), processed_at = now() where id = p_id;
    insert into instructor_earnings(instructor_id, entry_type, amount, withdrawal_id, description)
      values (w.instructor_id, 'withdrawal_reversal', w.amount, w.id, 'Withdrawal rejected') on conflict do nothing;
  else
    raise exception 'Unknown action';
  end if;
  perform log_activity(auth.uid(), 'withdrawal_' || p_action, 'withdrawal', p_id::text, jsonb_build_object('reference', p_reference));
  return 'ok';
end $$;

-- ---------- Learning progress + certificates ----------
create function public.fn_check_completion(p_user uuid, p_course uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_total int; v_done int; v_pct int; v_code text; c courses%rowtype; v_threshold numeric;
begin
  select * into c from courses where id = p_course;
  select count(*) into v_total from lessons where course_id = p_course;
  select count(*) into v_done from lesson_progress where user_id = p_user and course_id = p_course and completed;
  v_pct := case when v_total = 0 then 0 else floor(v_done * 100.0 / v_total) end;
  v_threshold := setting_numeric('certificate_completion_percent', 90);
  if v_total > 0 and v_pct >= v_threshold then
    update enrolments set completed_at = coalesce(completed_at, now()) where user_id = p_user and course_id = p_course;
    if c.certificate_enabled then
      insert into certificates(certificate_code, user_id, course_id, student_name, course_title, instructor_name)
      select 'TSK-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12)), p_user, p_course,
             coalesce(nullif(sp.full_name, ''), sp.email), c.title, coalesce(nullif(ip.full_name, ''), 'TekSkool')
      from profiles sp, profiles ip where sp.id = p_user and ip.id = c.instructor_id
      on conflict (user_id, course_id) do nothing;
    end if;
  end if;
  select certificate_code into v_code from certificates where user_id = p_user and course_id = p_course;
  return jsonb_build_object('percent', v_pct, 'completed', v_done, 'total', v_total, 'certificate_code', v_code);
end $$;
revoke execute on function public.fn_check_completion(uuid, uuid) from public, anon, authenticated;

create function public.fn_update_progress(p_lesson uuid, p_position int, p_completed boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_course uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select course_id into v_course from lessons where id = p_lesson;
  if v_course is null then raise exception 'Lesson not found'; end if;
  if not exists (select 1 from enrolments where user_id = v_uid and course_id = v_course and revoked_at is null) then
    raise exception 'Not enrolled';
  end if;
  insert into lesson_progress(user_id, lesson_id, course_id, position_seconds, completed, completed_at)
    values (v_uid, p_lesson, v_course, greatest(p_position, 0), coalesce(p_completed, false), case when p_completed then now() end)
  on conflict (user_id, lesson_id) do update set
    position_seconds = excluded.position_seconds,
    completed = lesson_progress.completed or excluded.completed,
    completed_at = coalesce(lesson_progress.completed_at, excluded.completed_at),
    updated_at = now();
  update enrolments set last_lesson_id = p_lesson, last_accessed_at = now() where user_id = v_uid and course_id = v_course;
  return fn_check_completion(v_uid, v_course);
end $$;

-- Public certificate verification (limited columns only).
create function public.fn_verify_certificate(p_code text) returns table(
  certificate_code text, student_name text, course_title text, instructor_name text, issued_at timestamptz)
language sql stable security definer set search_path = public as $$
  select certificate_code, student_name, course_title, instructor_name, issued_at from certificates where certificate_code = upper(trim(p_code));
$$;
grant execute on function public.fn_verify_certificate(text) to anon, authenticated;

-- ---------- Course submission ----------
create function public.fn_submit_course(p_course uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c courses%rowtype; v_videos int;
begin
  select * into c from courses where id = p_course for update;
  if not found or c.instructor_id <> auth.uid() then raise exception 'Course not found'; end if;
  if not (is_approved_instructor() or is_admin()) then raise exception 'Your instructor account is not approved'; end if;
  if c.status not in ('draft','rejected') then raise exception 'Course is already submitted or published'; end if;
  if length(trim(c.title)) < 5 or length(trim(c.description)) < 50 then raise exception 'Add a title and a description of at least 50 characters'; end if;
  if c.thumbnail_url is null then raise exception 'Upload a thumbnail'; end if;
  if c.category_id is null then raise exception 'Choose a category'; end if;
  select count(*) into v_videos from lesson_videos where course_id = p_course;
  if v_videos < 1 then raise exception 'Add at least one lesson with a video'; end if;
  update courses set status = 'pending_review', submitted_at = now(), rejection_reason = null where id = p_course;
  perform log_activity(auth.uid(), 'course_submitted', 'course', p_course::text, null);
  return 'pending_review';
end $$;

-- ---------- Dashboards ----------
create function public.fn_instructor_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  return jsonb_build_object(
    'total_courses',     (select count(*) from courses where instructor_id = u),
    'published_courses', (select count(*) from courses where instructor_id = u and status = 'published'),
    'pending_courses',   (select count(*) from courses where instructor_id = u and status = 'pending_review'),
    'total_students',    (select count(distinct e.user_id) from enrolments e join courses c on c.id = e.course_id where c.instructor_id = u and e.revoked_at is null),
    'total_enrolments',  (select count(*) from enrolments e join courses c on c.id = e.course_id where c.instructor_id = u and e.revoked_at is null),
    'total_sales',       (select count(*) from commissions where instructor_id = u and status = 'active'),
    'gross_earnings',    (select coalesce(sum(gross_amount), 0) from commissions where instructor_id = u and status = 'active'),
    'platform_commission', (select coalesce(sum(platform_amount), 0) from commissions where instructor_id = u and status = 'active'),
    'net_earnings',      (select coalesce(sum(instructor_amount), 0) from commissions where instructor_id = u and status = 'active'),
    'available_balance', (select coalesce(sum(amount), 0) from instructor_earnings where instructor_id = u),
    'pending_withdrawals', (select coalesce(sum(amount), 0) from withdrawals where instructor_id = u and status in ('pending','approved')),
    'paid_out',          (select coalesce(sum(amount), 0) from withdrawals where instructor_id = u and status = 'paid')
  );
end $$;

create function public.fn_instructor_enrolments() returns table(
  enrolled_at timestamptz, course_id uuid, course_title text, student_name text, progress_pct int)
language sql stable security definer set search_path = public as $$
  select e.created_at, c.id, c.title, coalesce(nullif(p.full_name, ''), 'Student'),
    case when c.lesson_count = 0 then 0 else floor((select count(*) from lesson_progress lp where lp.user_id = e.user_id and lp.course_id = c.id and lp.completed) * 100.0 / c.lesson_count)::int end
  from enrolments e join courses c on c.id = e.course_id join profiles p on p.id = e.user_id
  where c.instructor_id = auth.uid() and e.revoked_at is null order by e.created_at desc;
$$;

create function public.fn_admin_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'students',    (select count(*) from profiles where role = 'student'),
    'instructors', (select count(*) from profiles where role = 'instructor'),
    'courses',     (select count(*) from courses),
    'enrolments',  (select count(*) from enrolments where revoked_at is null),
    'sales_count', (select count(*) from orders where status = 'paid'),
    'total_sales', (select coalesce(sum(amount), 0) from orders where status = 'paid'),
    'platform_revenue', (select coalesce(sum(platform_amount), 0) from commissions where status = 'active'),
    'instructor_earnings', (select coalesce(sum(instructor_amount), 0) from commissions where status = 'active'),
    'refunded', (select coalesce(sum(amount), 0) from refunds),
    'pending_applications', (select count(*) from instructor_applications where status = 'pending'),
    'pending_courses', (select count(*) from courses where status = 'pending_review'),
    'pending_withdrawals', (select count(*) from withdrawals where status in ('pending','approved'))
  );
end $$;

create function public.fn_admin_monthly_revenue() returns table(month date, gross numeric, platform numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return query
    select date_trunc('month', created_at)::date, sum(gross_amount), sum(platform_amount)
    from commissions where status = 'active' and created_at > now() - interval '12 months'
    group by 1 order by 1;
end $$;

-- ---------- Lock down who may call what ----------
revoke execute on function public.fn_complete_order(text,text,text,numeric,text,jsonb) from public, anon, authenticated;
revoke execute on function public.fn_mark_order_failed(text) from public, anon, authenticated;
revoke execute on function public.fn_refund_order(uuid,uuid,text,text) from public, anon, authenticated;
revoke execute on function public.log_activity(uuid,text,text,text,jsonb) from public, anon, authenticated;
grant  execute on function public.fn_complete_order(text,text,text,numeric,text,jsonb) to service_role;
grant  execute on function public.fn_mark_order_failed(text) to service_role;
grant  execute on function public.fn_refund_order(uuid,uuid,text,text) to service_role;
grant  execute on function public.log_activity(uuid,text,text,text,jsonb) to service_role;
