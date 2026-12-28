import { Ban, BellRing, BookOpen, Check, Clock, Download as DownloadIcon, Headset, IndianRupee, Mic, PhoneOutgoing, Plus, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { CallStage } from "@/components/CallStage";
import { FriendsLeft, FriendsRight, FriendsTogether, PhoneAtRest } from "@/components/Friends";
import { Logo } from "@/components/Logo";
import { SampleCall } from "@/components/SampleCall";
import { apkSize } from "@/lib/apk";
import { PRICES, RUPEE } from "@/lib/wallet/prices";
import { offer } from "@/lib/wallet/wallet";
import "./landing.css";
import answer from "./screens/answer.webp";
import calendar from "./screens/calendar.webp";
import home from "./screens/home.webp";
import knowledge from "./screens/knowledge.webp";
import plan from "./screens/plan.webp";
import setup from "./screens/setup.webp";
import sharing from "./screens/sharing.webp";
import talk from "./screens/talk.webp";

export const dynamic = "force-dynamic"; // The size of the app is read from the server's disk.
export const metadata: Metadata = { alternates: { canonical: "/" } };
const display = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600"], variable: "--font-display", display: "swap" });

const LANGUAGES = [["हिन्दी", "hi"], ["English", "en"], ["বাংলা", "bn"], ["ગુજરાતી", "gu"], ["ಕನ್ನಡ", "kn"], ["മലയാളം", "ml"], ["मराठी", "mr"], ["ଓଡ଼ିଆ", "or"], ["ਪੰਜਾਬੀ", "pa"], ["தமிழ்", "ta"], ["తెలుగు", "te"]];
const HELPERS = [
  [PhoneOutgoing, "AI Caller", "Asks your questions and brings back the answers"],
  [Headset, "AI Receptionist", "Asks who is calling and why, and takes the message"],
  [Mic, "Practice call", "Try the hard call with an AI voice first"],
  [BellRing, "Ring me when done", "Your phone rings with the result"],
] as const;
const ABILITIES = [
  ["AI Caller", "Say who to call and what to ask. The AI writes a plan, does the talking in a test call, and brings back each answer."],
  ["AI Receptionist", "It asks who is calling and why, follows the questions you chose, and writes the message down for you."],
  ["Knowledge Base", "Teach it your timings, prices and people. It uses a note only after you approve it."],
  ["Calendar", "Connect the calendars on your phone. The AI can say when you are busy, and only what you allow about each event."],
  ["Practice call", "The AI plays the clinic, the shop or the school, so you can try the hard call before the real one."],
  ["11 languages", "If the other person changes language, the AI follows. You read every line in your own language too."],
];
/** Requests a person could type. They are examples, not the words of users. */
const ASKS = [
  ["Clinic", "Ask if a check-up is free tomorrow after 5 PM, and what it costs"], ["Tailor", "मेरा सूट कब तक तैयार होगा, पूछ लो"], ["School", "Ask when the parent meeting is"], ["Electrician", "AC repair ke liye kal kaun aa sakta hai?"],
  ["Courier", "Ask where my parcel is and when it will come"], ["Restaurant", "रविवार रात 8 बजे चार लोगों की जगह है क्या?"], ["Garage", "Is my bike ready, and how much is the bill?"], ["Landlord", "Paani ki problem kab theek hogi, pucho"],
];
const QUESTIONS = [
  ["Does it call real people?", "This is new and in early testing. In the app, the AI can ring a contact of yours, now or at a time you set, but only after you check the plan and say yes. It rings Indian mobile numbers from 9 AM to 9 PM, and the call is paid from your wallet. In a test call no real phone rings."],
  ["Will the other person know it is an AI?", "Yes. It says so in its first sentence, and it never pretends to be human."],
  ["Is the other person told that their words are saved?", "Yes. When the AI calls someone, it says at the start that it will note their answers for you. When it answers a call on its own number, it says that the call may be recorded."],
  ["Can it pay or book for me?", "It never pays. It agrees to a booking only if you allowed that in the plan, and “done” appears only when the other person’s own words confirm it."],
  ["What does it tell people who call me?", "Only what you approved. For each note and each calendar event you choose who may hear it: everyone, trusted contacts, or nobody."],
  ["Which phones does it work on?", "Android 7 or newer. There is no iPhone version yet."],
];
// Tells search engines and Google's login check the exact name of the app.
const ABOUT = { "@context": "https://schema.org", "@type": "WebSite", name: "AskByCall", url: "https://askbycall.autobot360.com/" };

function Download({ bytes }: { bytes: number | null }) {
  if (!bytes) return <p className="hint">The Android app is being updated. Please come back in a few minutes.</p>;
  return <a className="pill" href="/download/askbycall.apk" download><DownloadIcon size={18} strokeWidth={2} aria-hidden />Download for Android<span className="sr">, {Math.round(bytes / 1_000_000)} MB</span></a>;
}
/** What a real call costs, from the same prices the wallet uses. */
function Cost() {
  const { on, gift, times } = offer();
  if (!on) return null;
  const minute = ((PRICES.agent + 2 * PRICES.phone) * times) / RUPEE;
  return <p className="hint">Real calls are in early testing: ₹{minute.toFixed(2)} for each started minute{gift ? `, ₹${gift} free at the start` : ""}. <Link href="/pricing">See prices</Link></p>;
}
const Handset = ({ src, alt }: { src: StaticImageData; alt: string }) => (
  <div className="stand"><div className="handset"><Image src={src} alt={alt} sizes="300px" /></div></div>
);
const Ticks = ({ all }: { all: string[] }) => <ul className="ticks">{all.map((one) => <li key={one}><Check size={18} strokeWidth={2.5} aria-hidden />{one}</li>)}</ul>;
const Asks = ({ from, back }: { from: number; back?: boolean }) => (
  <ul className={back ? "asks back" : "asks"}>{ASKS.slice(from, from + 4).map(([who, text]) => <li key={who}><b>{who}</b><span lang={/[\u0900-\u097f]/.test(text) ? "hi" : undefined}>{text}</span></li>)}</ul>
);

export default async function Home() {
  const apk = await apkSize();
  return (
    <div className={`landing ${display.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <header className="bar">
        <Link href="/" className="wordmark"><Logo /></Link>
        <nav aria-label="Main">
          <span className="wide-only"><a href="#features">Features</a><a href="#safety">Safety</a><a href="#questions">Questions</a></span>
          <a href="#app" className="pill small">Get the app</a>
        </nav>
      </header>
      <main>
        <section className="hero">
          <FriendsLeft />
          <div className="hero-copy">
            <h1>Finish the calls you keep avoiding</h1>
            <p>Tell AskByCall who to call and what to ask. The AI does the talking in a test call and brings back the answer.</p>
            <div className="acts"><Download bytes={apk} /><SampleCall /></div>
            <p className="hint">Free for Android 7 or newer. The sample is made with AI voices.</p>
            <Cost />
          </div>
          <FriendsRight />
        </section>

        <section className="band" id="features">
          <h2 className="mid">Phone calls in a whole new way</h2>
          <div className="cards">
            <div className="card tall">
              <div className="show"><ul className="helpers">{HELPERS.map(([Sign, name, text], i) => <li key={name}><i className={`c${i}`}><Sign size={18} strokeWidth={2} aria-hidden /></i><span><b>{name}</b>{text}</span></li>)}</ul></div>
              <h3>Four helpers</h3><p>Before, during and after a call</p>
            </div>
            <div className="card">
              <div className="show"><p className="says"><Check size={18} strokeWidth={3} aria-hidden />“I am an AI assistant”</p></div>
              <h3>Honest</h3><p>It says so in the first sentence</p>
            </div>
            <div className="card">
              <div className="show"><ol className="steps"><li>Plan approved<span>You</span></li><li>Clinic answered<span>6:02 PM</span></li><li>Answer ready<span>6:04 PM</span></li></ol></div>
              <h3>Easy to follow</h3><p>Watch every line while they talk</p>
            </div>
            <div className="card">
              <div className="show"><p className="fact"><span>What is the fee?</span><b>500 rupees</b><q>500 rupaye lagenge</q></p></div>
              <h3>Exact</h3><p>Each answer with their own words</p>
            </div>
            <div className="card">
              <div className="show"><p className="tongues"><span lang="ta">தமிழ்</span><span lang="hi">हिन्दी</span><span lang="bn">বাংলা</span></p></div>
              <h3>Local</h3><p>Hindi, English and nine more</p>
            </div>
          </div>
        </section>

        <section className="band line">
          <h2>Plan, talk, answer.<br />All in one app</h2>
          <div className="trio">
            <figure><Handset src={plan} alt="The plan of a call: who is called, the limits, and what the AI may do" /><figcaption><PhoneOutgoing size={16} strokeWidth={2.2} aria-hidden />Check the plan</figcaption></figure>
            <figure><Handset src={talk} alt="The live talk between the AI and the clinic, as text" /><figcaption><Mic size={16} strokeWidth={2.2} aria-hidden />Follow the talk</figcaption></figure>
            <figure><Handset src={answer} alt="The call summary: 6 PM is free and the fee is 500 rupees" /><figcaption><Check size={16} strokeWidth={2.6} aria-hidden />Read the answer</figcaption></figure>
          </div>
        </section>

        <section className="grey">
          <dl className="abilities">{ABILITIES.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
        </section>

        <section className="band">
          <h2 className="mid">See one call, from plan to answer</h2>
          <div className="scene"><CallStage scene="app"><Image className="flat" src={answer} alt="The app shows that 6 PM is free and that the fee is 500 rupees" sizes="280px" /></CallStage></div>
          <p className="hint mid">An example, not a real call</p>
        </section>

        <section className="band line split">
          <Handset src={home} alt="The home page of the app, with the AI Receptionist and the AI Caller" />
          <div>
            <p className="tag">For everyone</p>
            <h2>One app for all your calls</h2>
            <p>Use it for yourself, your work, your studies or your shop. The first questions change to fit you, and you can write your own.</p>
            <Ticks all={["Personal", "Business", "Student", "Shop or service", "Your own setup"]} />
          </div>
        </section>

        <section className="band line split turn">
          <div>
            <p className="tag">In your control</p>
            <h2>You decide what it says</h2>
            <p>Connect Google, Outlook, Samsung or any other calendar on your phone. For each event, choose “busy”, its name, or your own words.</p>
            <Ticks all={["Health and bank events start as “busy”", "Choose who may hear it", "Guests and notes never leave your phone"]} />
          </div>
          <Handset src={calendar} alt="A doctor visit in the calendar. The AI says only: Out until 6 PM" />
        </section>

        <section className="band line split proof-part">
          <figure className="sample">
            <CallStage scene="desk">
              <div className="slip">
                <div className="slip-head"><p><strong>Rao Clinic</strong><br />Check-up, tomorrow after 5 PM</p></div>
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
          <div>
            <p className="tag">Checked</p>
            <h2>“Done” needs proof</h2>
            <p>The <span lang="hi">हो गया</span> (“done”) stamp appears only when the other person’s own words confirm it. You always see that exact line.</p>
          </div>
        </section>

        <section className="band line split" id="safety">
          <PhoneAtRest />
          <div>
            <p className="tag">Safe</p>
            <h2>Rules it never breaks</h2>
            <p>The AI works inside the limits you set. If it cannot handle something safely, it stops and leaves the decision to you.</p>
            <Ticks all={["Says that it is an AI", "Says that it notes the answers", "Calls only after you tap Call", "Never pays", "Never shares an OTP", "Never invents an answer"]} />
          </div>
        </section>

        <section className="band line">
          <h2>Easy setup.<br />Full control</h2>
          <div className="trio">
            <figure><Handset src={setup} alt="Step 1 of the setup: what you want to use AskByCall for" /><figcaption><UserRound size={16} strokeWidth={2.2} aria-hidden />Pick your use</figcaption></figure>
            <figure><Handset src={knowledge} alt="The setup page where you answer three questions by talking, and your AI writes it down" /><figcaption><BookOpen size={16} strokeWidth={2.2} aria-hidden />Teach your AI</figcaption></figure>
            <figure><Handset src={sharing} alt="The setup page for who may hear your information" /><figcaption><Ban size={16} strokeWidth={2.2} aria-hidden />Set what is private</figcaption></figure>
          </div>
        </section>

        <section className="band line details">
          <div className="stay"><h2>Details that matter</h2><p>Small things that make a call easy to hand over</p></div>
          <div className="stack">
            <div><div className="box"><ul className="mini"><li><Clock size={18} aria-hidden />Only after 5 PM</li><li><IndianRupee size={18} aria-hidden />Not more than 600 rupees</li><li><Ban size={18} aria-hidden />No advance payment</li></ul></div><h3>Limits first</h3><p>The AI writes a short plan. You change any line and choose what it may do before the call starts.</p></div>
            <div><div className="box"><div className="mini chat"><p>Namaste, main ek AI assistant hoon.</p><p className="them">Can we talk in English?</p><p>Of course. Is 6 PM free tomorrow?</p></div></div><h3>It talks the way they do</h3><p>If the other person changes language, the AI follows at once.</p></div>
            <div><div className="box"><ul className="mini who"><li>Shop hours<span>Everyone</span></li><li>Home address<span>Trusted contacts</span></li><li>Family birthdays<span>Private</span></li></ul></div><h3>Notes with a lock</h3><p>Choose who may hear each note. Nothing is used before you approve it.</p></div>
            <div><div className="box"><p className="ring"><i><BellRing size={20} aria-hidden /></i><span>Your AI is calling<b>Rao Clinic answered</b></span></p></div><h3>Ring me when done</h3><p>Do something else. Your phone rings inside the app with the result.</p></div>
          </div>
        </section>

        <section className="band line wideband">
          <div className="inner"><h2>Things you can ask it</h2><p className="lead">Type it or say it, in the way you talk. These are examples.</p></div>
          <Asks from={0} /><Asks from={4} back />
          <ul className="inner tongue-list" aria-label="11 languages">{LANGUAGES.map(([name, code]) => <li key={code} lang={code}>{name}</li>)}</ul>
        </section>

        <section className="band line faq" id="questions">
          <h2>Frequently asked questions</h2>
          <div>{QUESTIONS.map(([ask, text]) => <details key={ask} name="faq"><summary><Plus size={18} strokeWidth={2.4} aria-hidden />{ask}</summary><p>{text}</p></details>)}</div>
        </section>

        <section className="grey" id="app">
          <div className="get">
            <div>
              <h2>Get AskByCall</h2>
              <ol>
                <li>Open this page on your Android phone and tap Download.</li>
                <li>Open the file. If your phone asks, allow your browser to install apps.</li>
                <li>Make an account and start your first test call. You play the other person.</li>
              </ol>
              <Download bytes={apk} />
              <p className="hint">{apk ? `${Math.round(apk / 1_000_000)} MB. ` : ""}It is not in the public Play Store yet, so your phone may show a warning.</p>
              <Cost />
            </div>
            <FriendsTogether />
          </div>
        </section>
      </main>
      <footer className="foot">
        <Link href="/" className="wordmark"><Logo /></Link>
        <nav aria-label="Product"><b>Product</b><a href="#features">Features</a><a href="#app">Get the app</a></nav>
        <nav aria-label="Help"><b>Help</b><a href="#questions">Questions</a><a href="#safety">Safety</a><Link href="/pricing">Prices</Link><Link href="/contact">Contact</Link><Link href="/delete-account">Delete my account</Link></nav>
        <nav aria-label="Legal"><b>Legal</b><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/refunds">Refund Policy</Link></nav>
        <p>Made for the Sarvam Year-End Hackathon</p>
        <p className="google">If you log in with Google in the app, AskByCall uses your name and email only for your account. Read the <Link href="/privacy">Privacy Policy</Link>.</p>
      </footer>
    </div>
  );
}
