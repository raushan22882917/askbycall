import { Ban, BellRing, BookOpen, CirclePlay, Clock, Download as DownloadIcon, Headset, IndianRupee, Mic, PhoneOutgoing } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CallStage } from "@/components/CallStage";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Legal";
import { BentoGrid, BentoGridItem } from "@/components/ui/bento-grid";
import { Button } from "@/components/ui/button";
import { apkSize } from "@/lib/apk";
import answer from "./screens/answer.webp";

export const dynamic = "force-dynamic"; // The size of the app is read from the server's disk.

const LANGUAGES = [["हिन्दी", "hi"], ["English", "en"], ["বাংলা", "bn"], ["ગુજરાતી", "gu"], ["ಕನ್ನಡ", "kn"], ["മലയാളം", "ml"], ["मराठी", "mr"], ["ଓଡ଼ିଆ", "or"], ["ਪੰਜਾਬੀ", "pa"], ["தமிழ்", "ta"], ["తెలుగు", "te"]];

const Line = ({ label, text, side }: { label?: string; text: string; side?: string }) => (
  <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border py-3 first:border-t-0">
    <span>{label && <span className="block text-sm text-muted-foreground">{label}</span>}<span className="font-medium">{text}</span></span>
    {side && <span className="shrink-0 text-sm text-muted-foreground">{side}</span>}
  </p>
);

// Tells search engines and Google's login check the exact name of the app.
const ABOUT = { "@context": "https://schema.org", "@type": "WebSite", name: "AskByCall", url: "https://askbycall.autobot360.com/" };

function Download({ bytes }: { bytes: number | null }) {
  if (!bytes) return <p className="hint">The Android app is being updated. Please come back in a few minutes.</p>;
  return (
    <Button size="lg" asChild>
      <a href="/download/askbycall.apk" download><DownloadIcon strokeWidth={1.5} aria-hidden />Download for Android<span className="sr">, {Math.round(bytes / 1_000_000)} MB</span></a>
    </Button>
  );
}

export default async function Home() {
  const apk = await apkSize();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <Header />
      <main>
        <section className="top">
          <div className="wrap top-in">
            <div className="top-copy">
              <h1><span className="app-name">AskByCall</span> Finish the calls you keep avoiding</h1>
              <p className="lead">Tell the app who to call and what to ask. The AI does the talking in a test call and brings back the answer.</p>
              <div className="get-app">
                <Download bytes={apk} />
                <Button size="lg" variant="outline" asChild><Link href="/demo"><CirclePlay strokeWidth={1.5} aria-hidden />Watch a test call</Link></Button>
              </div>
              <p className="hint">Free test version for Android 7 or newer. No real phone rings yet.</p>
            </div>
          </div>
          <div className="top-scene">
            <CallStage scene="app"><Image className="flat-app" src={answer} alt="The app shows that 6 PM is free and that the fee is 500 rupees" sizes="280px" priority /></CallStage>
          </div>
        </section>

        <section className="languages" aria-labelledby="languages">
          <h2 id="languages">Speaks 11 languages</h2>
          <ul>{LANGUAGES.map(([name, code]) => <li key={code} lang={code}>{name}</li>)}</ul>
        </section>

        <section className="wrap section">
          <div className="center">
            <h2>Help before, during and after the call</h2>
            <p className="lead">You decide what is said, and the AI does the talking</p>
          </div>
          <BentoGrid className="mt-12">
            <BentoGridItem className="md:col-span-4" icon={PhoneOutgoing} title="AI Caller" description="Asks your questions in a test call and brings back each answer, with the words the other person used">
              <Line label="Which check-up times are free after 5 PM?" text="6 PM is free" side="“6 baje aa sakte hain”" />
              <Line label="What is the fee?" text="500 rupees" side="“500 rupaye lagenge”" />
            </BentoGridItem>
            <BentoGridItem icon={Headset} title="AI Receptionist" description="Asks who is calling and why, and takes the message">
              <Line label="Caller" text="Parcel delivery" />
              <Line label="Message" text="Will come at 6 PM" />
            </BentoGridItem>
            <BentoGridItem icon={Mic} title="Practice call" description="Try the hard call with an AI voice before the real one">
              <Line label="AI as the clinic" text="Rao Clinic, boliye" />
              <Line label="You" text="Kal ka slot chahiye" />
            </BentoGridItem>
            <BentoGridItem icon={BookOpen} title="Knowledge Base" description="Teach your AI, and choose who may hear each note">
              <Line text="Shop hours" side="Everyone" />
              <Line text="Home address" side="Trusted contacts" />
              <Line text="Family birthdays" side="Private" />
            </BentoGridItem>
            <BentoGridItem icon={BellRing} title="Ring me when done" description="Do something else, and your phone rings with the result">
              <Line label="Your AI is calling" text="Rao Clinic answered" side="6:04 PM" />
            </BentoGridItem>
          </BentoGrid>
        </section>

        <section className="wrap features">
          <div className="feature">
            <div className="tile" aria-hidden="true">
              <div className="mini">
                <p className="mini-head">Its limits</p>
                <p className="limit"><Clock size={18} strokeWidth={1.5} />Only after 5 PM</p>
                <p className="limit"><IndianRupee size={18} strokeWidth={1.5} />Not more than 600 rupees</p>
                <p className="limit"><Ban size={18} strokeWidth={1.5} />No advance payment</p>
              </div>
            </div>
            <div>
              <h2>You set the limits first</h2>
              <p>The AI writes a short plan. You change any line, and choose what it may do. It never pays, and never gives out an OTP or card number.</p>
            </div>
          </div>
          <div className="feature">
            <div className="tile" aria-hidden="true">
              <div className="mini chat">
                <p>Namaste, main ek AI assistant hoon.</p>
                <p className="them">Haan, boliye.</p>
                <p>Kal shaam 5 baje ke baad slot milega?</p>
                <p className="them">6 baje aa sakte hain.</p>
              </div>
            </div>
            <div>
              <h2>It talks the way they do</h2>
              <p>Hindi, English or nine more languages. If the other person changes language, the AI follows. You read every line in your own language too.</p>
            </div>
          </div>
          <div className="feature wide">
            <figure className="tile sample">
              <CallStage scene="desk">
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
            <div>
              <h2>“Done” needs proof</h2>
              <p>The <span lang="hi">हो गया</span> (“done”) stamp appears only when the other person’s own words confirm it. You always see that exact line, underlined.</p>
            </div>
          </div>
        </section>

        <section className="wrap section">
          <h2 className="center">Three rules it never breaks</h2>
          <dl className="facts-row">
            <div><dt>Calls before you tap Call</dt><dd>0</dd><dd>Nothing starts without you</dd></div>
            <div><dt>Says that it is an AI</dt><dd>1st sentence</dd><dd>It never pretends to be human</dd></div>
            <div><dt>Payments it can make</dt><dd>0</dd><dd>It never pays and never shares an OTP</dd></div>
          </dl>
        </section>

        <section className="install" id="app">
          <div className="install-copy">
            <h2>Get the test app</h2>
            <ol>
              <li>Open this page on your Android phone and tap Download.</li>
              <li>Open the downloaded file. If your phone asks, allow your browser to install apps.</li>
              <li>Make an account and start your first test call. You play the other person.</li>
            </ol>
            <Download bytes={apk} />
            <p className="hint">{apk ? `${Math.round(apk / 1_000_000)} MB. ` : ""}It is not in the public Play Store yet, so your phone may show a warning.</p>
          </div>
          <div className="install-view"><Image src={answer} alt="The Call Summary page of the app, with each answer and the clinic’s own words" sizes="360px" /></div>
        </section>

        <p className="wrap hint google-note">If you log in with Google in the app, AskByCall uses your name and email only for your account. Read the <Link href="/privacy">Privacy Policy</Link>.</p>
      </main>
      <Footer>
        <p>Made for the Sarvam Year-End Hackathon</p>
      </Footer>
    </>
  );
}
