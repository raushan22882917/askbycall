import { Availability, EventAccessLevel, EventStatus, getCalendars, listEvents } from "expo-calendar";
import { PermissionsAndroid, Platform } from "react-native";
import { Problem } from "./api";
import { readChoice } from "./calendarFile";
import { refreshCalendar } from "./knowledge";
import { DAYS, toSend, type CalendarChoice, type CalendarEvent } from "./says";

// The app reads the calendar only on Android. What leaves the phone is decided in says.ts. Guests and notes are never read out.

const READ = PermissionsAndroid.PERMISSIONS.READ_CALENDAR;
const DAY = 86_400_000, AGAIN = 15 * 60_000;
export const canReadCalendar = Platform.OS === "android";
export type PhoneCalendar = { id: string; title: string; account: string; /** Holidays, birthdays and calendars of other people start switched off. */ own: boolean };

/** "blocked" means that only the phone's settings can allow it now. */
export async function askCalendar(): Promise<"yes" | "no" | "blocked"> {
  const answer = await PermissionsAndroid.request(READ);
  return answer === "granted" ? "yes" : answer === "never_ask_again" ? "blocked" : "no";
}

/** Every account keeps its calendars in the same place on Android, so this works for all of them. */
const KINDS: [RegExp, string][] = [[/google/i, "Google"], [/outlook|office|exchange|eas|hotmail|live/i, "Outlook"], [/samsung|osp/i, "Samsung"], [/xiaomi|miui/i, "Xiaomi"], [/zoho/i, "Zoho"], [/yahoo/i, "Yahoo"], [/caldav|davx/i, "CalDAV"], [/^local$|birthday/i, "On this phone"]];
const accountOf = (type = "", name = "") => { const kind = KINDS.find(([test]) => test.test(type))?.[1]; return kind === "On this phone" ? kind : [kind, name].filter(Boolean).join(", ") || "Other"; };

/** All calendars of all accounts on this phone, and their events of the coming days. */
export async function readCalendars(): Promise<{ calendars: PhoneCalendar[]; events: CalendarEvent[] }> {
  const all = await getCalendars();
  if (!all.length) throw new Problem("No calendar was found on this phone. Add one in the Calendar app first.");
  const now = Date.now();
  const events = await listEvents(all, new Date(now), new Date(now + DAYS * DAY));
  return {
    calendars: all.map(({ id, title, source, allowsModifications, isVisible }) => ({ id, title, account: accountOf(source?.type, source?.name), own: !!allowsModifications && isVisible !== false })),
    events: events.filter(({ status }) => status !== EventStatus.CANCELED).map(({ id, calendarId, title, location, startDate, endDate, allDay, availability, accessLevel }) => {
      // Android gives a whole day in UTC. The person means the day where they are.
      const time = (value: string | Date) => { const date = new Date(value); return (allDay ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) : date).toISOString(); };
      return {
        id, calendar: calendarId, title: title?.trim() ?? "", place: location?.trim() ?? "", from: time(startDate), to: time(endDate), whole: !!allDay, free: availability === Availability.FREE,
        private: accessLevel === EventAccessLevel.PRIVATE || accessLevel === EventAccessLevel.CONFIDENTIAL,
      };
    }),
  };
}

/** The choice at the start: the person's own calendars, and only busy or free. */
export const firstChoice = (calendars: PhoneCalendar[]): CalendarChoice => ({ id: "", calendars: calendars.filter(({ own }) => own).map(({ id }) => id), say: "busy", events: {} });

let last = 0;
/** Sends the newest events if this person connected their calendar. Called each time the app comes to the front. */
export async function keepCalendarFresh() {
  if (!canReadCalendar || Date.now() - last < AGAIN || !(await PermissionsAndroid.check(READ))) return;
  last = Date.now();
  await readCalendars().then(({ calendars, events }) => {
    // Without a choice on this phone, the server takes the times only for people who connected before there was a choice.
    const { choice, ...sent } = toSend(events, readChoice() ?? firstChoice(calendars));
    return refreshCalendar({ ...sent, choice: choice || undefined });
  }).catch(() => { last = 0; });
}
