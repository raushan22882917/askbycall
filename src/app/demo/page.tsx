import type { Metadata } from "next";
import { Demo } from "@/components/Demo";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Legal";
import { LANGUAGES, type Language } from "@/lib/agents/language";
import { DEMO_NAME } from "@/lib/guest";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Try it now",
  description: "Talk to the two AskByCall assistants in your browser, in 11 languages. No account needed.",
};

export default async function Page() {
  const user = await currentUser();
  return (
    <>
      <Header user={user} />
      <main className="wrap practice demo">
        <h1>Try both assistants now</h1>
        <p className="lead">You play the other person on the phone. No account needed, and no real phone rings.</p>
        <Demo name={DEMO_NAME} languages={(Object.keys(LANGUAGES) as Language[]).map((key) => [key, LANGUAGES[key].name.split(",")[0]])} />
      </main>
      <Footer />
    </>
  );
}
