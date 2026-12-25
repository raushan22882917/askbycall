import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { getCalls, loadLogin, onLoggedOut, type Person } from "./api";

type Session = { state: "loading" | "out" | "in"; me: Person | null; setMe: (me: Person | null) => void; note: string; leave: (note?: string) => void };
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Session["state"]>("loading");
  const [me, setPerson] = useState<Person | null>(null);
  const [note, setNote] = useState("");

  const setMe = (person: Person | null) => {
    setPerson(person);
    if (person) {
      setNote("");
      setState("in");
    }
  };
  const leave = (why = "") => {
    setPerson(null);
    setNote(why);
    setState("out");
  };

  useEffect(() => {
    onLoggedOut(() => leave("Please log in again."));
    loadLogin().then(async (known) => {
      if (!known) return setState("out");
      setState("in");
      await getCalls().then(({ user }) => setPerson(user)).catch(() => {});
    });
  }, []);

  return <Context value={{ state, me, setMe, note, leave }}>{children}</Context>;
}

export function useSession() {
  const session = use(Context);
  if (!session) throw new Error("SessionProvider is missing");
  return session;
}
