-- CareConnect Phase 7 of 8: Realtime Chat, Voice Messages, Audio & Video Calling (WebRTC)
-- Depends on: 0001_phase2_auth_profiles_rbac.sql .. 0005_phase6_maternal_newborn_care.sql
--
-- Security & Privacy notes:
-- - Zero fabricated conversations, messages, or call sessions are seeded.
-- - Reuses existing public.user_notifications (no duplicate notification table).
-- - Extends existing public.appointments with communication metadata.
-- - All tables enforce strict RLS with ZERO 'anon' grants.
-- - Private storage bucket 'chat-media' (public = false, 15 MB) restricts access strictly
--   to conversation members via path prefix '<conversation_id>/...'.
-- - Call audio/video is NOT recorded by default (check constraint enforces recording_enabled = false).
-- - Signaling table 'call_signals' is readable/writable ONLY by verified call participants.

-- 1. Extend existing user_notifications categories for chat messages & calls
alter table public.user_notifications
  drop constraint if exists user_notifications_category_check;

alter table public.user_notifications
  add constraint user_notifications_category_check
  check (category in (
    'appointment',
    'verification',
    'system',
    'medication',
    'prescription',
    'follow_up',
    'record',
    'message',
    'call'
  ));

-- 2. Extend existing appointments table with communication metadata
alter table public.appointments
  add column if not exists call_enabled boolean not null default true,
  add column if not exists last_call_session_id uuid,
  add column if not exists consultation_started_at timestamptz,
  add column if not exists consultation_ended_at timestamptz;

-- 3. Conversations & Membership
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type text not null default 'direct_patient_doctor'
    check (conversation_type in ('direct_patient_doctor', 'appointment')),
  patient_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid not null references auth.users(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (patient_id <> doctor_id)
);

create unique index if not exists idx_conversations_direct_pair
  on public.conversations (patient_id, doctor_id)
  where appointment_id is null;

create unique index if not exists idx_conversations_appointment
  on public.conversations (appointment_id)
  where appointment_id is not null;

create index if not exists idx_conversations_patient
  on public.conversations (patient_id, last_message_at desc nulls last);
create index if not exists idx_conversations_doctor
  on public.conversations (doctor_id, last_message_at desc nulls last);

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

create table if not exists public.conversation_members (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null check (member_role in ('patient', 'doctor')),
  last_read_at timestamptz,
  last_delivered_at timestamptz,
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create index if not exists idx_conversation_members_user
  on public.conversation_members (user_id, conversation_id);

-- 4. Messages (text, voice notes, authorized private documents, call event summaries)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message_type text not null default 'text'
    check (message_type in ('text', 'voice', 'document', 'call_event')),
  body text check (body is null or length(body) <= 4000),
  attachment_path text,
  attachment_name text check (attachment_name is null or length(attachment_name) <= 200),
  attachment_mime text check (attachment_mime is null or attachment_mime in (
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/mpeg',
    'audio/wav'
  )),
  attachment_size_bytes integer check (
    attachment_size_bytes is null
    or (attachment_size_bytes > 0 and attachment_size_bytes <= 15728640)
  ),
  voice_duration_seconds integer check (
    voice_duration_seconds is null
    or (voice_duration_seconds >= 0 and voice_duration_seconds <= 300)
  ),
  delivery_status text not null default 'sent'
    check (delivery_status in ('sent', 'delivered', 'read')),
  read_at timestamptz,
  client_temp_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at desc);

create unique index if not exists idx_messages_idempotency
  on public.messages (conversation_id, sender_id, client_temp_id)
  where client_temp_id is not null;

-- 5. Call Sessions, Participants & Protected WebRTC Signaling
create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  initiated_by uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing'
    check (status in ('ringing', 'accepted', 'connected', 'declined', 'missed', 'ended', 'failed')),
  started_at timestamptz not null default now(),
  connected_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  connection_quality text not null default 'unknown'
    check (connection_quality in ('unknown', 'good', 'fair', 'poor', 'reconnecting')),
  end_reason text,
  recording_enabled boolean not null default false check (recording_enabled = false),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (initiated_by <> recipient_id)
);

create index if not exists idx_call_sessions_conversation
  on public.call_sessions (conversation_id, started_at desc);
create index if not exists idx_call_sessions_recipient_status
  on public.call_sessions (recipient_id, status, started_at desc);
create index if not exists idx_call_sessions_initiator
  on public.call_sessions (initiated_by, started_at desc);

drop trigger if exists trg_call_sessions_updated_at on public.call_sessions;
create trigger trg_call_sessions_updated_at
  before update on public.call_sessions
  for each row execute function public.set_updated_at();

create table if not exists public.call_participants (
  id uuid primary key default gen_random_uuid(),
  call_session_id uuid not null references public.call_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_role text not null check (participant_role in ('patient', 'doctor')),
  joined_at timestamptz,
  left_at timestamptz,
  muted_audio boolean not null default false,
  camera_enabled boolean not null default true,
  ice_connection_state text default 'new',
  unique (call_session_id, user_id)
);

create table if not exists public.call_signals (
  id uuid primary key default gen_random_uuid(),
  call_session_id uuid not null references public.call_sessions(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  signal_type text not null
    check (signal_type in ('offer', 'answer', 'ice_candidate', 'hangup', 'renegotiate')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_call_signals_session_created
  on public.call_signals (call_session_id, created_at asc);

-- 6. SECURITY DEFINER Membership Helpers (avoids RLS recursion & prevents IDOR)
create or replace function public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = p_user_id
  );
$$;

create or replace function public.is_call_participant(
  p_call_session_id uuid,
  p_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.call_sessions cs
    where cs.id = p_call_session_id
      and (cs.initiated_by = p_user_id or cs.recipient_id = p_user_id)
  );
$$;

-- 7. Authorized Conversation Creation RPC
create or replace function public.ensure_patient_doctor_conversation(
  p_patient_id uuid,
  p_doctor_id uuid,
  p_appointment_id uuid default null
)
returns public.conversations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_conv public.conversations;
  v_doctor_verified boolean := false;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if v_actor <> p_patient_id and v_actor <> p_doctor_id then
    raise exception 'Not authorized to access this conversation';
  end if;

  if p_patient_id = p_doctor_id then
    raise exception 'Cannot start a conversation with yourself';
  end if;

  if p_appointment_id is not null then
    if not exists (
      select 1 from public.appointments a
      where a.id = p_appointment_id
        and a.patient_id = p_patient_id
        and a.doctor_id = p_doctor_id
        and a.status not in ('rejected', 'cancelled')
    ) then
      raise exception 'Authorized appointment not found';
    end if;

    select * into v_conv
    from public.conversations
    where appointment_id = p_appointment_id
    limit 1;
  else
    select exists (
      select 1 from public.doctor_profiles dp
      where dp.user_id = p_doctor_id
        and dp.verification_status = 'verified'
    ) into v_doctor_verified;

    if not v_doctor_verified and not public.doctor_has_patient_relationship(p_doctor_id, p_patient_id) then
      raise exception 'Direct communication requires a verified doctor or active appointment';
    end if;

    select * into v_conv
    from public.conversations
    where patient_id = p_patient_id
      and doctor_id = p_doctor_id
      and appointment_id is null
    limit 1;
  end if;

  if v_conv.id is null then
    insert into public.conversations (
      conversation_type,
      patient_id,
      doctor_id,
      appointment_id
    ) values (
      case when p_appointment_id is not null then 'appointment' else 'direct_patient_doctor' end,
      p_patient_id,
      p_doctor_id,
      p_appointment_id
    )
    returning * into v_conv;

    insert into public.conversation_members (conversation_id, user_id, member_role)
    values
      (v_conv.id, p_patient_id, 'patient'),
      (v_conv.id, p_doctor_id, 'doctor')
    on conflict (conversation_id, user_id) do nothing;
  end if;

  return v_conv;
end;
$$;

-- 8. Rate-Limited Message Sending RPC (max 30 messages/min per user per conversation)
create or replace function public.send_chat_message(
  p_conversation_id uuid,
  p_message_type text,
  p_body text default null,
  p_attachment_path text default null,
  p_attachment_name text default null,
  p_attachment_mime text default null,
  p_attachment_size_bytes integer default null,
  p_voice_duration_seconds integer default null,
  p_client_temp_id text default null
)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_conv public.conversations;
  v_msg public.messages;
  v_recent_count integer;
  v_recipient uuid;
  v_preview text;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_conversation_member(p_conversation_id, v_actor) then
    raise exception 'Not a member of this conversation';
  end if;

  select * into v_conv from public.conversations where id = p_conversation_id;

  -- Idempotency check
  if p_client_temp_id is not null then
    select * into v_msg
    from public.messages
    where conversation_id = p_conversation_id
      and sender_id = v_actor
      and client_temp_id = p_client_temp_id
    limit 1;
    if v_msg.id is not null then
      return v_msg;
    end if;
  end if;

  -- Rate limit: 30 messages per 60 seconds
  select count(*) into v_recent_count
  from public.messages
  where conversation_id = p_conversation_id
    and sender_id = v_actor
    and created_at >= (now() - interval '60 seconds');

  if v_recent_count >= 30 then
    raise exception 'Rate limit exceeded. Please wait a moment before sending more messages.';
  end if;

  insert into public.messages (
    conversation_id,
    sender_id,
    message_type,
    body,
    attachment_path,
    attachment_name,
    attachment_mime,
    attachment_size_bytes,
    voice_duration_seconds,
    delivery_status,
    client_temp_id
  ) values (
    p_conversation_id,
    v_actor,
    p_message_type,
    p_body,
    p_attachment_path,
    p_attachment_name,
    p_attachment_mime,
    p_attachment_size_bytes,
    p_voice_duration_seconds,
    'sent',
    p_client_temp_id
  )
  returning * into v_msg;

  -- Privacy-safe preview (never leak sensitive medical text into notifications)
  v_preview := case p_message_type
    when 'voice' then 'Voice message'
    when 'document' then 'Shared document'
    when 'call_event' then coalesce(left(p_body, 60), 'Call update')
    else 'New message'
  end;

  update public.conversations
  set last_message_at = v_msg.created_at,
      last_message_preview = v_preview
  where id = p_conversation_id;

  v_recipient := case when v_conv.patient_id = v_actor then v_conv.doctor_id else v_conv.patient_id end;

  if p_message_type <> 'call_event' then
    insert into public.user_notifications (
      user_id,
      category,
      event_type,
      title,
      body,
      related_appointment_id,
      privacy_preview_redacted
    ) values (
      v_recipient,
      'message',
      'chat_message',
      'New CareConnect message',
      'Open Messages to view your private message.',
      v_conv.appointment_id,
      true
    );
  end if;

  return v_msg;
end;
$$;

-- 9. Call Lifecycle RPCs (authorized, rate-limited, no recording by default)
create or replace function public.start_call_session(
  p_conversation_id uuid,
  p_call_type text,
  p_appointment_id uuid default null
)
returns public.call_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_conv public.conversations;
  v_recipient uuid;
  v_session public.call_sessions;
  v_recent_calls integer;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if p_call_type not in ('audio', 'video') then
    raise exception 'Invalid call type';
  end if;

  if not public.is_conversation_member(p_conversation_id, v_actor) then
    raise exception 'Not authorized to call in this conversation';
  end if;

  select * into v_conv from public.conversations where id = p_conversation_id;
  v_recipient := case when v_conv.patient_id = v_actor then v_conv.doctor_id else v_conv.patient_id end;

  -- Rate limit: 10 call attempts per minute
  select count(*) into v_recent_calls
  from public.call_sessions
  where initiated_by = v_actor
    and created_at >= (now() - interval '60 seconds');
  if v_recent_calls >= 10 then
    raise exception 'Too many call attempts. Please wait a moment.';
  end if;

  insert into public.call_sessions (
    conversation_id,
    appointment_id,
    initiated_by,
    recipient_id,
    call_type,
    status,
    recording_enabled
  ) values (
    p_conversation_id,
    coalesce(p_appointment_id, v_conv.appointment_id),
    v_actor,
    v_recipient,
    p_call_type,
    'ringing',
    false
  )
  returning * into v_session;

  insert into public.call_participants (call_session_id, user_id, participant_role, joined_at)
  values
    (
      v_session.id,
      v_conv.patient_id,
      'patient',
      case when v_actor = v_conv.patient_id then now() else null end
    ),
    (
      v_session.id,
      v_conv.doctor_id,
      'doctor',
      case when v_actor = v_conv.doctor_id then now() else null end
    )
  on conflict (call_session_id, user_id) do nothing;

  if v_session.appointment_id is not null then
    update public.appointments
    set last_call_session_id = v_session.id
    where id = v_session.appointment_id;
  end if;

  -- Privacy-redacted incoming call notification
  insert into public.user_notifications (
    user_id,
    category,
    event_type,
    title,
    body,
    related_appointment_id,
    privacy_preview_redacted
  ) values (
    v_recipient,
    'call',
    'incoming_' || p_call_type || '_call',
    case when p_call_type = 'video' then 'Incoming video call' else 'Incoming audio call' end,
    'Open CareConnect to answer or decline.',
    v_session.appointment_id,
    true
  );

  return v_session;
end;
$$;

create or replace function public.update_call_session_status(
  p_call_session_id uuid,
  p_new_status text,
  p_connection_quality text default null,
  p_end_reason text default null
)
returns public.call_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_session public.call_sessions;
  v_now timestamptz := now();
  v_duration integer;
  v_other_user uuid;
  v_event_label text;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_call_participant(p_call_session_id, v_actor) then
    raise exception 'Not authorized to update this call';
  end if;

  select * into v_session from public.call_sessions where id = p_call_session_id for update;

  v_duration := case
    when p_new_status in ('ended', 'failed') and v_session.connected_at is not null
      then greatest(0, floor(extract(epoch from (v_now - v_session.connected_at)))::integer)
    else v_session.duration_seconds
  end;

  update public.call_sessions
  set status = p_new_status,
      connected_at = case
        when p_new_status = 'connected' and connected_at is null then v_now
        else connected_at
      end,
      ended_at = case
        when p_new_status in ('declined', 'missed', 'ended', 'failed') then coalesce(ended_at, v_now)
        else ended_at
      end,
      duration_seconds = v_duration,
      connection_quality = coalesce(p_connection_quality, connection_quality),
      end_reason = coalesce(p_end_reason, end_reason)
  where id = p_call_session_id
  returning * into v_session;

  if p_new_status = 'accepted' then
    update public.call_participants set joined_at = coalesce(joined_at, v_now)
    where call_session_id = p_call_session_id and user_id = v_actor;
  end if;

  if p_new_status = 'connected' and v_session.appointment_id is not null then
    update public.appointments
    set consultation_started_at = coalesce(consultation_started_at, v_now)
    where id = v_session.appointment_id;
  end if;

  if p_new_status in ('declined', 'missed', 'ended', 'failed') then
    update public.call_participants set left_at = coalesce(left_at, v_now)
    where call_session_id = p_call_session_id and left_at is null;

    if p_new_status = 'ended' and v_session.appointment_id is not null then
      update public.appointments
      set consultation_ended_at = v_now
      where id = v_session.appointment_id;
    end if;

    v_event_label := case p_new_status
      when 'declined' then 'Call declined'
      when 'missed' then 'Missed call'
      when 'failed' then 'Call connection failed'
      else 'Call ended'
    end;

    insert into public.messages (conversation_id, sender_id, message_type, body, delivery_status)
    values (v_session.conversation_id, v_actor, 'call_event', v_event_label, 'delivered');

    v_other_user := case when v_session.initiated_by = v_actor then v_session.recipient_id else v_session.initiated_by end;

    insert into public.user_notifications (
      user_id, category, event_type, title, body, related_appointment_id, privacy_preview_redacted
    ) values (
      v_other_user, 'call', 'call_' || p_new_status, v_event_label,
      'Open CareConnect to view call history.', v_session.appointment_id, true
    );
  end if;

  return v_session;
end;
$$;

-- 10. Enable Row Level Security & Strict Policies
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.call_sessions enable row level security;
alter table public.call_participants enable row level security;
alter table public.call_signals enable row level security;

create policy "conversations_select_member"
  on public.conversations for select
  using (public.is_conversation_member(id, auth.uid()));

create policy "conversation_members_select_member"
  on public.conversation_members for select
  using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "conversation_members_update_self"
  on public.conversation_members for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "messages_select_member"
  on public.messages for select
  using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "messages_update_receipt_member"
  on public.messages for update
  using (public.is_conversation_member(conversation_id, auth.uid()) and sender_id <> auth.uid())
  with check (public.is_conversation_member(conversation_id, auth.uid()) and sender_id <> auth.uid());

create policy "call_sessions_select_participant"
  on public.call_sessions for select
  using (auth.uid() = initiated_by or auth.uid() = recipient_id);

create policy "call_participants_select_participant"
  on public.call_participants for select
  using (public.is_call_participant(call_session_id, auth.uid()));

create policy "call_participants_update_self"
  on public.call_participants for update
  using (auth.uid() = user_id and public.is_call_participant(call_session_id, auth.uid()))
  with check (auth.uid() = user_id and public.is_call_participant(call_session_id, auth.uid()));

create policy "call_signals_select_participant"
  on public.call_signals for select
  using (
    public.is_call_participant(call_session_id, auth.uid())
    and (auth.uid() = sender_id or auth.uid() = recipient_id)
  );

create policy "call_signals_insert_participant"
  on public.call_signals for insert
  with check (
    auth.uid() = sender_id
    and public.is_call_participant(call_session_id, auth.uid())
    and public.is_call_participant(call_session_id, recipient_id)
  );

-- 11. Least-Privilege Grants (ZERO anon grants)
grant select on public.conversations to authenticated;
grant select, update on public.conversation_members to authenticated;
grant select, update on public.messages to authenticated;
grant select on public.call_sessions to authenticated;
grant select, update on public.call_participants to authenticated;
grant select, insert on public.call_signals to authenticated;

grant execute on function public.ensure_patient_doctor_conversation(uuid, uuid, uuid) to authenticated;
grant execute on function public.send_chat_message(uuid, text, text, text, text, text, integer, integer, text) to authenticated;
grant execute on function public.start_call_session(uuid, text, uuid) to authenticated;
grant execute on function public.update_call_session_status(uuid, text, text, text) to authenticated;

-- 12. Private Storage Bucket for Voice Notes & Authorized Chat Documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-media',
  'chat-media',
  false,
  15728640,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/mpeg',
    'audio/wav'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "chat_media_select_member" on storage.objects;
create policy "chat_media_select_member"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    and public.is_conversation_member(split_part(name, '/', 1)::uuid, auth.uid())
  );

drop policy if exists "chat_media_insert_member" on storage.objects;
create policy "chat_media_insert_member"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    and public.is_conversation_member(split_part(name, '/', 1)::uuid, auth.uid())
  );

-- 13. Add tables to Supabase Realtime publication safely
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.messages;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.call_sessions;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.call_signals;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.conversation_members;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
