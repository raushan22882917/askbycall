import { Availability, EventStatus, getCalendars, listEvents } from "expo-calendar";
import { PermissionsAndroid, Platform } from "react-native";
import { Problem } from "./api";
import { refreshCalendar } from "./knowledge";

// The app reads the calendar only on Android. It takes the times and leaves the names, places and guests on the phone.

const READ = PermissionsAndroid.PERMISSIONS.READ_CALENDAR;
const DAYS = 7, DAY = 86_400_000, AGAIN = 15 * 60_000;
export const canReadCalendar = Platform.OS === "android";
export type Times = [string, string][];

/** "blocked" means that only the phone's settings can allow it now. */
export async function askCalendar(): Promise<"yes" | "no" | "blocked"> {
  const answer = await PermissionsAndroid.request(READ);
  return answer === "granted" ? "yes" : answer === "never_ask_again" ? "blocked" : "no";
}

/** When the person is busy in the next days. Holidays, birthdays and events marked as free do not count. */
export async function readBusy(): Promise<Times> {
  // Calendars that cannot be changed are holidays, birthdays or other people's.
  const own = (await getCalendars()).filter(({ allowsModifications, isVisible }) => allowsModifications && isVisible !== false);
  if (!own.length) throw new Problem("No calendar was found on this phone. Add one in the Calendar app first.");
  const now = Date.now();
  const events = await listEvents(own, new Date(now), new Date(now + DAYS * DAY));
  return events.filter(({ availability, status }) => availability !== Availability.FREE && status !== EventStatus.CANCELED).map(({ startDate, endDate, allDay }) => {
    // Android gives a whole day in UTC. The person means the day where they are.
    const time = (value: string | Date) => { const date = new Date(value); return allDay ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) : date; };
    return [time(startDate).toISOString(), time(endDate).toISOString()] as [string, string];
  }).slice(0, 300);
}

let last = 0;
/** Sends the newest times if this person connected their calendar. Called each time the app comes to the front. */
export async function keepCalendarFresh() {
  if (!canReadCalendar || Date.now() - last < AGAIN || !(await PermissionsAndroid.check(READ))) return;
  last = Date.now();
  await readBusy().then(refreshCalendar).catch(() => { last = 0; });
}
