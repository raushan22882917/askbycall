import "server-only";
import { after } from "next/server";
import type { User } from "../session";
import { isUuid } from "../validate";
import { about, forFree } from "../wallet/meter";
import { featureOf, goesOn } from "../wallet/prices";
import { EMPTY, hasCredit, metered } from "../wallet/wallet";
import { askRealCall, callingState, dialDue, getRealCall, stopRealCall } from "../realcalls";
import { callbackTurn, closeCallback, finishCallback, getCallback, newRingKey, startCallback } from "./callbacks";
import { addContact, addKnowledge, deleteCalendar, deleteContact, deleteFact, fillForm, getKnowledge, saveCalendar, saveFact, saveForm } from "./knowledge";
import { deleteLead, getLead, listLeads, listMinutes, setStage } from "./leads";
import { addReminder, addTask, approveTask, cancelTask, deleteSession, finishSession, getSession, getTask, hearRequest, overview, runTask, saveSettings, setReminder, startSession, startWatch, takeTurn, watchTask, watchTurn, writeMinutes } from "./sessions";

// What the two assistants can be asked to do. The phone app and the demo page use the same list.

const MOST = 1_400_000; // 30 seconds of sound
export const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The same for a person with a wallet. Visitors of the demo page have none. */
export async function answerPaid(request: Request, user: User, path: string[]) {
  const feature = featureOf(request.method, path);
  if (!feature) return answer(request, user, path);
  if (!goesOn(path) && !(await hasCredit(user))) return reply(EMPTY);
  return metered(user, feature, (path[0] === "sessions" || path[0] === "callbacks") && isUuid(path[1]) ? path[1] : null, async () => {
    const response = await answer(request, user, path);
    if (!response.ok) forFree();
    return response;
  });
}

/** Who gets nothing pays nothing. A new call is remembered by its id, so all its parts become one line in the wallet. */
function said(body: object, call = false) {
  if ("problem" in body || "wrong" in body || "errors" in body || "missed" in body) forFree();
  else if (call && "id" in body) about(String(body.id));
  return reply(body);
}

export async function answer(request: Request, user: User, path: string[]) {
  const [area, id, action, ...more] = path;
  let body: Record<string, unknown> = {};
  if (request.method === "POST") {
    const size = Number(request.headers.get("content-length") ?? NaN);
    if (!(size <= MOST)) return reply({ message: "This is too long." }, 413);
    const sent = await request.json().catch(() => null);
    if (!sent || typeof sent !== "object" || Array.isArray(sent)) return reply({ message: "This could not be read. Please try again." }, 400);
    body = sent;
  }

  const found = (item: object | null) => (item ? reply(item) : reply({ message: "This is no longer here." }, 404));
  switch (`${request.method} ${[area, id && (isUuid(id) ? ":id" : id), action, ...more].filter(Boolean).join("/")}`) {
    case "GET overview": return reply(await overview(user));
    case "POST settings": return said(await saveSettings(user, body));
    case "GET knowledge": return reply(await getKnowledge(user));
    case "POST knowledge": return said(await addKnowledge(user, { text: body.text, source: body.source, category: body.category }));
    case "POST knowledge/:id": return reply(await saveFact(user, id, body));
    case "DELETE knowledge/:id": return reply(await deleteFact(user, id));
    case "POST form-fill": return said(await fillForm(user, { text: body.text, who: body.who, asked: body.asked, box: body.box }));
    case "POST form": return said(await saveForm(user, body.answers));
    case "POST contacts": return reply(await addContact(user, { name: body.name, phone: body.phone }));
    case "DELETE contacts/:id": return reply(await deleteContact(user, id));
    case "POST calendar": return reply(await saveCalendar(user, { busy: body.busy, permission: body.permission, named: body.named, names: body.names, days: body.days, choice: body.choice }));
    case "DELETE calendar": return reply(await deleteCalendar(user));
    case "POST voice-note": return said(await hearRequest(user, body.audio));
    case "POST tasks": return said(await addTask(user, body.request, body));
    case "GET tasks/:id": return found(await getTask(user, id));
    case "POST tasks/:id/approve": return reply(await approveTask(user, id, body.plan));
    case "POST tasks/:id/watch": return said(await watchTask(user, id, body.plan), true);
    case "POST tasks/:id/run": {
      const run = await runTask(user, id, body.plan);
      if (!("work" in run)) return said(run);
      about(run.id);
      after(() => metered(user, "talk", run.id, run.work));
      return reply({ id: run.id });
    }
    case "GET calling": return reply(callingState());
    case "GET tasks/:id/real": return reply(await getRealCall(user, id));
    case "POST tasks/:id/real": {
      const asked = await askRealCall(user, id, body);
      if ("call" in asked) after(dialDue);
      return reply(asked);
    }
    case "POST tasks/:id/stop": return reply(await stopRealCall(user, id));
    case "POST ring-key": return reply(await newRingKey(user));
    case "GET callbacks/:id": return found(await getCallback(user, id));
    case "POST callbacks/:id/start": return said(await startCallback(user, id));
    case "POST callbacks/:id/turn": return said(await callbackTurn(user, id, body));
    case "POST callbacks/:id/finish": return said(await finishCallback(user, id));
    case "POST callbacks/:id/close": return reply(await closeCallback(user, id));
    case "POST tasks/:id/cancel": return reply(await cancelTask(user, id));
    case "POST sessions": return said(await startSession(user, body.kind === "outgoing" ? "outgoing" : "incoming", body.task), true);
    case "POST watch": return said(await startWatch(user, body.scene), true);
    case "POST sessions/:id/watch": return said(await watchTurn(user, id, body));
    case "GET sessions/:id": return found(await getSession(user, id));
    case "POST sessions/:id/turn": return said(await takeTurn(user, id, body));
    case "POST sessions/:id/finish": return said(await finishSession(user, id, body.reason));
    case "POST sessions/:id/reminders": return reply(await addReminder(user, id, body));
    case "DELETE sessions/:id": return reply(await deleteSession(user, id));
    case "POST sessions/:id/minutes": return said(await writeMinutes(user, id));
    case "GET minutes": return reply({ minutes: await listMinutes(user) });
    case "GET leads": return reply({ leads: await listLeads(user) });
    case "GET leads/:id": return found(await getLead(user, id));
    case "POST leads/:id": return reply(await setStage(user, id, body.stage));
    case "DELETE leads/:id": return reply(await deleteLead(user, id));
    case "POST reminders/:id": return reply(await setReminder(user, id, body.done !== false));
    default: return reply({ message: "Not found" }, 404);
  }
}
