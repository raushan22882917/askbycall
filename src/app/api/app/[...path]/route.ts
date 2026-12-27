import { finishPractice, noteConversation, prepareCard, startPractice } from "@/lib/practice";
import { changeSettings, saveSim, checkLogin, chooseVoice, connectPhone, createAccount, enterWithGoogle, enterWithPhone, removeAccount, saveTask } from "@/lib/accounts";
import { getSettings, saveKnowledge, saveStatus } from "@/lib/agents/sessions";
import { query } from "@/lib/db";
import { askForLine, expectJoin, leaveLine, myLine } from "@/lib/lines";
import { currentUser, endSession, newToken, type User } from "@/lib/session";
import { isUuid, todayInIndia } from "@/lib/validate";
import { EMPTY, getWallet, hasCredit, metered, paymentState, startPayment } from "@/lib/wallet/wallet";

// Everything the Android app needs. The voice address itself comes from /api/practice.

type Body = Record<string, unknown>;
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const person = async (id: string) =>
  (await query<User>("select id, email, phone, first_name, language, ai_voice, google_id is not null as google, setup_at is not null as set_up, case when sim_phone is null then null else json_build_object('phone', sim_phone, 'name', coalesce(sim_name, '')) end as sim from users where id = $1", [id]))[0];

async function enter(account: Awaited<ReturnType<typeof checkLogin>>) {
  return "id" in account ? { token: await newToken(account.id), user: await person(account.id) } : account;
}

async function calls(user: User) {
  return query(
    `select t.id, t.request, greatest(0, $2::date - t.waiting_since) as age, p.result->>'status' as status
       from tasks t
       left join lateral (select result from practice_calls where task_id = t.id and result is not null order by started_at desc limit 1) p on true
      where t.user_id = $1 order by t.waiting_since, t.created_at`,
    [user.id, todayInIndia()],
  );
}

async function oneCall(user: User, id: string) {
  const [task] = await query(
    `select t.id, t.request, t.card, p.id as call, p.result, p.transcript as lines
       from tasks t
       left join lateral (select id, result, transcript from practice_calls where task_id = t.id and result is not null order by started_at desc limit 1) p on true
      where t.id = $1 and t.user_id = $2`,
    [id, user.id],
  );
  return task;
}

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const [area, id, action] = path;
  const route = `${request.method} ${[area, id && isUuid(id) ? ":id" : id, action, ...path.slice(3)].filter(Boolean).join("/")}`;
  let body: Body = {};
  if (request.method === "POST") {
    if (Number(request.headers.get("content-length") ?? 0) > 40_000) return reply({ message: "This is too long." }, 413);
    const sent = await request.json().catch(() => null);
    if (!sent || typeof sent !== "object" || Array.isArray(sent)) return reply({ message: "The app sent something unreadable." }, 400);
    body = sent;
  }

  if (route === "POST signup") return reply(await enter(await createAccount({ name: body.name, email: body.email, password: body.password })));
  if (route === "POST login") return reply(await enter(await checkLogin({ email: body.email, password: body.password })));
  if (route === "POST phone") return reply(await enter(await enterWithPhone(body.proof, body.name)));
  if (route === "POST google") return reply(await enter(await enterWithGoogle(body.proof)));

  const user = await currentUser();
  if (!user) return reply({ message: "Please log in again." }, 401);

  switch (route) {
    case "GET receptionist": {
      const [line, { knowledge, wishes, status }] = await Promise.all([myLine(user), getSettings(user)]);
      return reply({ line, knowledge, wishes, status });
    }
    case "POST receptionist": return reply(await saveKnowledge(user, { knowledge: body.knowledge, wishes: body.wishes }));
    case "POST status": return reply(await saveStatus(user, { text: body.text, minutes: body.minutes }));
    case "POST line": return reply((await askForLine(user)) ?? { line: await myLine(user) });
    case "DELETE line": await leaveLine(user); return reply({ line: await myLine(user) });
    case "POST join": return reply(await expectJoin(user));
    case "GET wallet": return reply(await getWallet(user));
    case "POST wallet": return reply(await startPayment(user, body.rupees));
    case "GET wallet/:id": {
      const payment = await paymentState(user, id);
      return payment ? reply(payment) : reply({ message: "This payment was not found." }, 404);
    }
    case "GET calls":
      return reply({ user, calls: await calls(user) });
    case "POST calls":
      return reply(await saveTask(user.id, { request: body.request, since: body.since }));
    case "GET calls/:id": {
      const call = await oneCall(user, id);
      return call ? reply(call) : reply({ message: "This call is no longer on your list." }, 404);
    }
    case "DELETE calls/:id":
      await query("delete from tasks where id = $1 and user_id = $2", [id, user.id]);
      return reply({});
    case "POST calls/:id/plan":
      return (await hasCredit(user)) ? reply(await metered(user, "plan", null, () => prepareCard(id))) : reply(EMPTY);
    case "POST calls/:id/start":
      return reply(await startPractice(id, body as Parameters<typeof startPractice>[1]));
    case "POST practice/:id/conversation":
      await noteConversation(id, String(body.conversation ?? ""));
      return reply({});
    case "POST practice/:id/finish":
      return reply(await finishPractice(id));
    case "POST settings":
      return reply(await changeSettings(user.id, { name: body.name, language: body.language, voice: body.voice }));
    case "POST setup-done":
      await query("update users set setup_at = coalesce(setup_at, now()) where id = $1", [user.id]);
      return reply({});
    case "POST sim":
      return reply(await saveSim(user.id, body.phone, body.name));
    case "POST voice":
      return reply(await chooseVoice(user.id, body.voice));
    case "POST connect-phone":
      return reply(await connectPhone(user.id, body.proof));
    case "POST logout":
      await endSession();
      return reply({});
    case "POST delete-account":
      return reply(await removeAccount(user, body.password, body.google, body.phone));
    default:
      return reply({ message: "Not found" }, 404);
  }
}

export { handle as GET, handle as POST, handle as DELETE };
