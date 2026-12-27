-- Safe to run more than once.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  first_name text not null check (char_length(first_name) between 1 and 40),
  password_hash text not null,
  language text not null default 'hi' check (language in ('hi', 'en')),
  created_at timestamptz not null default now()
);

-- Only a hash of the cookie is kept, so a copy of this table cannot be used to sign in.
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user on sessions (user_id);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  request text not null check (char_length(request) between 3 and 500),
  status text not null default 'draft'
    check (status in ('draft', 'needs_answer', 'ready', 'calling', 'done', 'not_sure', 'not_done', 'no_answer', 'failed')),
  waiting_since date not null default (now() at time zone 'Asia/Kolkata')::date,
  created_at timestamptz not null default now()
);
create index if not exists tasks_user on tasks (user_id, waiting_since);

-- Counts sign-in and sign-up attempts. Keys are keyed hashes, never a plain email or IP address.
create table if not exists auth_attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists auth_attempts_key on auth_attempts (key, at);

-- The call plan: who to call, the goal, the questions, the limits and what may be shared.
alter table tasks add column if not exists card jsonb;

-- One row per practice call. The card is copied, so later edits cannot change what the result is checked against.
create table if not exists practice_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  task_id uuid not null references tasks (id) on delete cascade,
  card jsonb not null,
  started_at timestamptz not null default now(),
  connected_at timestamptz,
  ended_at timestamptz,
  interaction_id text unique,
  transcript jsonb,
  result jsonb
);
create index if not exists practice_calls_user on practice_calls (user_id, started_at);
create index if not exists practice_calls_started on practice_calls (started_at);

-- People who log in with Google have Google's id for them and no password.
alter table users add column if not exists google_id text unique;
alter table users alter column password_hash drop not null;
-- People who log in with their mobile number have no email. The number is saved only after they typed the code we sent to it.
alter table users add column if not exists phone text unique check (phone ~ '^\+91[6-9][0-9]{9}$');
alter table users alter column email drop not null;
-- The voice of the AI. Empty until the person chooses.
alter table users add column if not exists ai_voice text check (ai_voice in ('female', 'male'));
-- A guest is a visitor of the demo page. Guests cannot log in, and are deleted after one day with everything they did.
alter table users add column if not exists guest boolean not null default false;
alter table users drop constraint if exists users_can_login;
alter table users add constraint users_can_login check (guest or password_hash is not null or google_id is not null or phone is not null);
create index if not exists users_guest on users (created_at) where guest;

-- The two AI assistants: "incoming" answers for the person, "outgoing" calls for them. Both use the tables below.
create table if not exists ai_agent_settings (
  user_id uuid primary key references users (id) on delete cascade,
  language text not null default 'hi',
  caller_note text not null default '' check (char_length(caller_note) <= 400),
  updated_at timestamptz not null default now()
);
-- When and how to answer, from the setup in the app. Empty until the person finishes it.
alter table ai_agent_settings add column if not exists handling jsonb;

create table if not exists outgoing_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  request text not null check (char_length(request) between 3 and 500),
  plan jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'cancelled')),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists outgoing_tasks_user on outgoing_tasks (user_id, created_at);

create table if not exists call_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  kind text not null check (kind in ('incoming', 'outgoing')),
  task_id uuid references outgoing_tasks (id) on delete cascade,
  -- What the assistant was given, copied so later edits cannot change what the report is checked against.
  context jsonb not null,
  language text not null,
  turn int not null default 0,
  quiet int not null default 0,
  end_reason text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  check ((kind = 'outgoing') = (task_id is not null))
);
create index if not exists call_sessions_user on call_sessions (user_id, kind, started_at);
create index if not exists call_sessions_started on call_sessions (started_at);

create table if not exists call_transcripts (
  session_id uuid not null references call_sessions (id) on delete cascade,
  no int not null,
  speaker text not null check (speaker in ('ai', 'person')),
  content text not null,
  language text not null,
  cut boolean not null default false,
  at timestamptz not null default now(),
  primary key (session_id, no)
);
-- The line in the language of the person who reads the call, when it was said in another one.
alter table call_transcripts add column if not exists translation text;

create table if not exists extracted_information (
  session_id uuid primary key references call_sessions (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  summary text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists follow_up_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  session_id uuid not null references call_sessions (id) on delete cascade,
  content text not null,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists follow_up_reminders_user on follow_up_reminders (user_id, done_at, due_on);

-- What the person allowed for one task, written down at the moment they approved it.
create table if not exists call_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  task_id uuid not null references outgoing_tasks (id) on delete cascade,
  action text not null,
  decision text not null check (decision in ('allowed', 'ask_first')),
  decided_at timestamptz not null default now(),
  unique (task_id, action)
);

-- What each person's AI receptionist may tell callers, and how it should handle them.
alter table ai_agent_settings add column if not exists knowledge text not null default '' check (char_length(knowledge) <= 6000);
alter table ai_agent_settings add column if not exists wishes text not null default '' check (char_length(wishes) <= 1500);

-- What the person is doing right now, such as {"text": "In a meeting", "until": null}. The AI tells callers.
alter table ai_agent_settings add column if not exists status jsonb;

-- The number that people call this person on, read from their SIM or typed. Nobody checked that it is theirs, so it never decides whose call it is and nobody can log in with it. That is users.phone.
alter table users add column if not exists sim_phone text check (sim_phone ~ '^\+91[6-9][0-9]{9}$');
alter table users add column if not exists sim_name text check (char_length(sim_name) <= 60);

-- Real phone lines. A person asks, the owner of AskByCall gives a line. The numbers themselves are only in the server's settings.
create table if not exists phone_lines (
  user_id uuid primary key references users (id) on delete cascade,
  line text unique,
  asked_at timestamptz not null default now(),
  given_at timestamptz
);
-- The person is adding the AI to a call they are in. The next call to their number then only takes notes.
alter table phone_lines add column if not exists join_until timestamptz;
alter table phone_lines add column if not exists joined_at timestamptz;
-- The same for people who use the shared number.
alter table users add column if not exists join_until timestamptz;
-- Sarvam's id of a real call, so a report that is sent twice is saved once.
alter table call_sessions add column if not exists interaction_id text unique;

-- The minutes of a call, written by the AI after its report. Null means not written yet.
alter table extracted_information add column if not exists minutes jsonb;

-- People who may become customers. The AI finds them in calls. The same phone number is the same lead.
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  phone_key text,
  data jsonb not null,
  stage text not null default 'new' check (stage in ('new', 'contacted', 'won', 'lost')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, phone_key)
);
create index if not exists leads_user on leads (user_id, updated_at);
alter table call_sessions add column if not exists lead_id uuid references leads (id) on delete set null;

-- When a call is finished, the AI rings the person in the app, tells the result and writes down what they want next.
create table if not exists call_backs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  session_id uuid not null unique references call_sessions (id) on delete cascade,
  language text not null,
  lines jsonb not null default '[]',
  turn int not null default 0,
  quiet int not null default 0,
  answer jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  closed_at timestamptz
);
create index if not exists call_backs_user on call_backs (user_id, created_at);
-- One key for each phone. It can only ask whether the AI is waiting to talk, and tell who is ringing. Only its hash is kept.
create table if not exists ring_keys (
  key_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ring_keys_user on ring_keys (user_id, created_at);

-- Who is ringing a person's phone right now. The caller's number is scrambled, and the row is deleted after some minutes.
create table if not exists ringing_calls (
  user_id uuid not null references users (id) on delete cascade,
  caller text not null,
  at timestamptz not null default now()
);
create index if not exists ringing_calls_caller on ringing_calls (caller, at);
-- Whose call to the shared number it was. Written when the call starts, read when its report comes.
create table if not exists shared_calls (
  id uuid primary key default gen_random_uuid(),
  interaction_id text unique,
  caller text,
  user_id uuid not null references users (id) on delete cascade,
  joined boolean not null,
  started_at timestamptz not null default now()
);
create index if not exists shared_calls_caller on shared_calls (caller, started_at);

-- When the person finished the setup in the app.
alter table users add column if not exists setup_at timestamptz;

-- What a person taught their AI, one note in each row. Only verified notes are used in a call.
create table if not exists knowledge_facts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  category text not null check (category in ('profile', 'schedule', 'calls', 'people', 'answers', 'safety')),
  content text not null check (char_length(content) between 1 and 500),
  source text not null check (source in ('voice', 'text', 'document')),
  permission text not null check (permission in ('public', 'trusted', 'private', 'ask')),
  verification text not null default 'pending' check (verification in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The box of the form a note was written in. Empty for all other notes.
alter table knowledge_facts add column if not exists field text;
create unique index if not exists knowledge_facts_field on knowledge_facts (user_id, field);
create index if not exists knowledge_facts_user on knowledge_facts (user_id, created_at);
-- The person's calendar: {"busy": [[start, end]], "permission", "synced_at", "days", "choice"}. What an event is about is in "named": [[start, end, words]], only if they chose so, for the people in "names".
alter table ai_agent_settings add column if not exists calendar jsonb;
-- People who may hear the notes marked "trusted contacts". The last ten digits of their number.
create table if not exists trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  name text not null,
  phone text not null,
  unique (user_id, phone)
);

-- The wallet. Money is counted in millionths of a rupee, because one answer of the AI costs less than one paisa.
create table if not exists wallets (
  user_id uuid primary key references users (id) on delete cascade,
  balance bigint not null default 0,
  updated_at timestamptz not null default now()
);
-- Every change of a balance. One call is one row that grows, so the list stays short. The balance is always the sum of these rows.
create table if not exists wallet_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  -- What it is about, such as "talk:" and the id of the call. The same thing is never counted twice.
  ref text not null,
  kind text not null check (kind in ('gift', 'recharge', 'use', 'refund')),
  feature text,
  amount bigint not null,
  -- What Sarvam charges us for it, and the numbers behind it: [[service, amount, ...]]. No words of the call.
  cost bigint not null default 0,
  used jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists wallet_entries_user on wallet_entries (user_id, updated_at);
-- Payments stay when an account is deleted, because a business must keep its records. They then belong to nobody.
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users (id) on delete set null,
  order_id text not null unique,
  payment_id text unique,
  paise int not null check (paise > 0),
  test boolean not null,
  status text not null default 'created' check (status in ('created', 'paid')),
  refunded int not null default 0,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_user on payments (user_id, created_at);

-- Real calls that the AI makes for a person, now or at a set time. Each one was confirmed in the app.
create table if not exists real_calls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  task_id uuid not null references outgoing_tasks (id) on delete cascade,
  phone text not null,
  due_at timestamptz not null,
  state text not null default 'waiting' check (state in ('waiting', 'calling', 'done', 'failed', 'stopped')),
  attempt_id text,
  dialled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists real_calls_due on real_calls (due_at) where state = 'waiting';
create index if not exists real_calls_task on real_calls (task_id, created_at);
