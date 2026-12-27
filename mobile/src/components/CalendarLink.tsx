import { useState } from "react";
import { Linking, View } from "react-native";
import { explain } from "@/lib/api";
import { recently } from "@/lib/assistant";
import { askCalendar, canReadCalendar, readBusy, type Times } from "@/lib/calendar";
import { connectCalendar, disconnectCalendar, type Knowledge } from "@/lib/knowledge";
import { Choice } from "./Assistant";
import { Button, colors, Notice, Quiet, T } from "./ui";

const WHO = [["trusted", "Trusted contacts"], ["public", "Everyone"]] as const;
const SHOWN = 4;
const show = ([from, to]: Times[number]) => {
  const start = new Date(from), end = new Date(to);
  const day = (date: Date) => date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const time = (date: Date) => date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  const whole = [start, end].every((date) => !date.getHours() && !date.getMinutes());
  return whole ? `${day(start)}, all day` : `${day(start)}, ${time(start)} to ${day(start) === day(end) ? "" : `${day(end)}, `}${time(end)}`;
};

/** Connects the phone's calendar. The person sees the times and chooses who may hear them before anything is sent. */
export function CalendarLink({ link, busy, run }: { link: Knowledge["calendar"]; busy: boolean; run: (what: string, work: () => Promise<Knowledge>) => Promise<boolean> }) {
  const [times, setTimes] = useState<Times | null>(null);
  const [who, setWho] = useState<(typeof WHO)[number][0]>(link?.permission ?? "trusted");
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [reading, setReading] = useState(false);
  if (!canReadCalendar) return null;

  async function look() {
    setNote("");
    setReading(true);
    try {
      const answer = await askCalendar();
      setBlocked(answer === "blocked");
      if (answer === "yes") {
        setWho(link?.permission ?? "trusted");
        setTimes(await readBusy());
      } else setNote(answer === "blocked" ? "Calendar is off for AskByCall. Open settings, then Permissions, then Calendar." : "Your calendar is not connected. You can still write your free hours as a note.");
    } catch (error) {
      setNote(explain(error).message);
    }
    setReading(false);
  }
  const left = { alignItems: "flex-start", paddingHorizontal: 0 } as const;

  if (times)
    return (
      <View style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <T size="strong">{times.length ? "Busy in the next 7 days" : "Nothing planned in the next 7 days"}</T>
          {times.slice(0, SHOWN).map((one, i) => <T key={i}>{show(one)}</T>)}
          {times.length > SHOWN && <T color={colors.text2}>{`and ${times.length - SHOWN} more`}</T>}
        </View>
        <T size="small" color={colors.text2}>Only these times are sent. Event names, places and guests stay on your phone.</T>
        <Choice fit label="Who may hear it" value={who} options={WHO} onChange={setWho} />
        <Button text={link ? "Save" : "Use these times"} disabled={busy} onPress={() => void run("Saving", () => connectCalendar(times, who)).then((done) => done && setTimes(null))} />
        <Quiet text="Cancel" disabled={busy} onPress={() => setTimes(null)} />
      </View>
    );
  return (
    <View style={{ gap: 4 }}>
      {link ? (
        <>
          <T>Calendar connected</T>
          <T size="small" color={colors.text2}>{`${WHO.find(([name]) => name === link.permission)?.[1]}. Updated ${recently(link.synced_at)}. It updates when you open the app.`}</T>
          <View style={{ flexDirection: "row", gap: 24 }}>
            <Quiet text={reading ? "Reading" : "Change"} label="Change calendar" disabled={busy || reading} onPress={() => void look()} style={left} />
            <Quiet text="Disconnect" label="Disconnect calendar" color={colors.errorText} disabled={busy || reading} onPress={() => void run("Deleting", disconnectCalendar)} style={left} />
          </View>
        </>
      ) : (
        <>
          <Quiet text={reading ? "Reading your calendar" : "Connect my calendar"} disabled={busy || reading} onPress={() => void look()} style={left} />
          <T size="small" color={colors.text2}>Your AI can then say when you are busy or free.</T>
        </>
      )}
      <Notice text={note} />
      {blocked && <Quiet text="Open settings" onPress={() => void Linking.openSettings()} style={left} />}
    </View>
  );
}
