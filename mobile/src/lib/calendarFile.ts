import { File, Paths } from "expo-file-system";
import type { CalendarChoice } from "./says";

// Which calendars and which words were chosen. It never leaves the phone.
const file = () => new File(Paths.document, "calendar-choice.json");
export function readChoice(): CalendarChoice | null {
  try { return file().exists ? (JSON.parse(file().textSync()) as CalendarChoice) : null; } catch { return null; }
}
export const keepChoice = (choice: CalendarChoice) => file().write(JSON.stringify(choice));
export function forgetChoice() { try { if (file().exists) file().delete(); } catch { /* It is useless without the account. */ } }
