import Link from "next/link";
import { AskBox } from "@/components/AskBox";
import { CallStage } from "@/components/CallStage";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Legal";
import { apkSize } from "@/lib/apk";
import { currentUser } from "@/lib/session";

const CALLS = [
  { kind: "Book an appointment", ask: "Clinic mein kal shaam ka appointment, 5 baje ke baad", back: "A day and time, inside the limits you set" },
  { kind: "Ask a shop", ask: "Pucho 5 kg atta hai kya, aur kitne ka hai", back: "In stock or not, and the price" },
  { kind: "Follow up on a repair", ask: "Mera phone repair hua ya nahi", back: "Ready, or the day it will be" },
];

// Tells search engines and Google's login check the exact name of the app.
const ABOUT = { "@context": "https://schema.org", "@type": "WebSite", name: "AskByCall", url: "https://askbycall.autobot360.com/" };

export default async function Home() {
  const [user, apk] = await Promise.all([currentUser(), apkSize()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <Header user={user} />
      <main>
        <section className="wrap hero">
          <div className="hero-copy">
            <h1><span className="app-name">AskByCall</span> Finish the calls you keep avoiding</h1>
            <p className="lead">Say who to call and what to ask. In a test call the AI does the talking, in 11 languages, and shows you the answer in the other person’s own words.</p>
            <AskBox signedIn={!!user} />
            <p className="hint">No account needed. No real phone rings yet: you <Link href="/demo">watch a test call</Link>, or play the other person.</p>
            {apk && <p className="get-app"><a className="button light" href="/download/askbycall.apk" download>Download the Android test app</a><span className="hint">{Math.round(apk / 1_000_000)} MB, not from Google Play</span></p>}
          </div>
          <figure className="sample">
            <CallStage>
            <div className="slip">
              <div className="slip-head">
                <p><strong>Rao Clinic</strong><br />Check-up, tomorrow after 5 PM</p>
                <p className="age"><b>6</b> days waiting</p>
              </div>
              <dl className="talk">
                <dt>AskByCall</dt><dd>Kal shaam 5 baje ke baad slot milega?</dd>
                <dt>Clinic</dt><dd>5 baje full hai. 6 baje aa sakte hain.</dd>
                <dt>AskByCall</dt><dd>Kal, shaam 6 baje. Sahi hai?</dd>
                <dt>Clinic</dt><dd className="proof">Haan, kal 6 baje pakka.</dd>
              </dl>
              <p className="stamp" lang="hi">हो गया</p>
            </div>
            </CallStage>
            <figcaption>An example, not a real call</figcaption>
          </figure>
        </section>

        <section className="wrap section about" id="about">
          <h2>What AskByCall does</h2>
          <div>
            <p>AskByCall is an app for people who put off phone calls. You say who to call and what to ask. The AI writes a short plan, and you decide what it may do.</p>
            <p>Two AI assistants do the talking. One asks your questions. The other answers for you and takes a message. You can <Link href="/demo">watch a call or try both here</Link>, or use the Android test app. You play the other person, and get every word, a report and reminders. No real phone rings today.</p>
            <p>You need an account only for the app and to save your calls. If you log in with Google, AskByCall uses your name and email only to create your account and log you in. Read our <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Service</Link>.</p>
          </div>
        </section>

        <section className="wrap section">
          <h2>Three calls to try</h2>
          <ul className="calls">
            {CALLS.map(({ kind, ask, back }) => (
              <li key={kind}>
                <h3>{kind}</h3>
                <p><span className="meta">You write</span>{ask}</p>
                <p><span className="meta">You get back</span>{back}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="proof-band">
          <div className="wrap proof-in">
            <div>
              <h2>“Done” needs proof</h2>
              <p>The <span lang="hi">हो गया</span> stamp appears only when the other person’s own words confirm the answer. You always see that exact line, underlined.</p>
            </div>
            <table>
              <caption className="sr">Examples of what the other person says and the result you see</caption>
              <thead><tr><th scope="col">They say</th><th scope="col">You see</th></tr></thead>
              <tbody>
                <tr><td><span className="proof">Haan, kal 6 baje pakka.</span></td><td><span className="stamp small" lang="hi">हो गया</span></td></tr>
                <tr><td>Shayad, abhi pakka nahi.</td><td><span className="state warning">Not sure, please check</span></td></tr>
                <tr><td>Baad mein call kijiye.</td><td><span className="state error-state">Not done</span></td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="wrap section rules">
          <h2>What it will never do</h2>
          <ul>
            <li>Pretend to be human. It says it is an AI in its first sentence.</li>
            <li>Make a payment, or share an OTP or card number.</li>
            <li>Call anyone before you tap Call.</li>
          </ul>
        </section>
      </main>
      <Footer>
        <p>In development for the Sarvam Year-End Hackathon. You can test both assistants now. Real phone calls are not open yet.</p>
      </Footer>
    </>
  );
}
