# AskByCall

[![AskByCall: finish the calls you keep avoiding](docs/askbycall.png)](https://askbycall.autobot360.com)

Tell it the phone call you keep putting off. You check the plan, the AI has the conversation in a test call, and you get a report. Real calls to your contacts are new and in early testing.

**Live:** https://askbycall.autobot360.com  
**Watch a call or try it, without an account:** https://askbycall.autobot360.com/demo  
**Demo video:** https://youtu.be/DJCzu2VfkSM  
**Demo video in Hindi (narrator dubbed with Sarvam Content Studio):** https://youtu.be/iEveBhF5RGI  
**Android test app:** https://askbycall.autobot360.com/download/askbycall.apk  
**Track:** Stop Procrastinating, Sarvam Year-End Hackathon 2026

**Jump to:** [Try it in 60 seconds](#try-it-in-60-seconds) · [What works today](#what-works-today) · [How it uses Sarvam](#how-it-uses-sarvam) · [Safety](#safety) · [Run it](#run-the-website-and-server)

## The problem

Book the check-up. Ask if the phone is repaired. Find out the price. These are short calls, and still easy to put off for days.

A to-do app only reminds you of the call. AskByCall has the conversation, and shows you the other person's own words as proof.

## Try it in 60 seconds

No account, no app, nothing to install. Turn your sound on.

1. Open **[the demo page](https://askbycall.autobot360.com/demo)**. "Watch a call" and "Book a check-up" are already chosen.
2. Press **Watch this call**. AskByCall talks to Rao Clinic, played by a second AI. It is not a recording: both sides find their words live.
3. Listen for the limit. Asha wants a time after 5 PM. The clinic offers 3 PM first, and AskByCall asks for a later time.
4. Read the report. Look for the **हो गया** ("done") stamp, the clinic's own words under each answer, and the second check by Sarvam Prism.
5. Scroll down to **What Sarvam did in this call**: each Sarvam model that worked, how often, and its measured time.

**Have two more minutes?**

- **Watch your own call:** choose **Your own call** and write one you keep putting off, in any of the 11 languages. Check the plan, then press **Watch the AI do it**. The second AI knows only your plan, so it makes up its answers. You see how the AI handles your call, not what a real person would say.
- **Hear it in Hindi:** choose **Ask a shop** or **Follow up on a repair**. The report is in English, with the Hindi words and their meaning.
- **Try to trick it:** open **AI Caller**, pick an example, press **Make the plan**, then **Start and type**. You play the clinic. Offer a time outside the limits, or ask for an advance payment.
- **Call the receptionist:** open **AI Receptionist** and say you have a parcel to deliver at 6 PM.

## See it

**1. Watch a call.** A second AI plays the clinic. AskByCall turns down 3 PM, because the limit was after 5 PM.

[![A live test call between AskByCall and Rao Clinic, with every line written out](docs/watch-a-call.png)](https://askbycall.autobot360.com/demo)

**2. Read the report.** The हो गया ("done") stamp appears only with the other person's own words as proof.

<img src="docs/report.png" width="560" alt="The report of the same test call: booked for 6 PM for 500 rupees, with the clinic's own words underlined">

**3. The same in the Android app.** Here we typed the clinic's answers.

![Three screens of the Android test app: the plan, the live conversation and the call summary](docs/android-app.png)

These are test calls. Rao Clinic and Asha are made up.

## What works today

- **Watch a call:** on the demo page you listen to a live test call. A second AI plays the clinic or the shop, and says so. At the end you get the real report.
- **Watch your own call:** the same with a request you write yourself. The AI makes the plan, and you can change it before the call.
- **What Sarvam did:** each report on the demo page lists the Sarvam models that worked in that call, with measured times.
- **AI Caller:** say or type what you need. The AI writes a plan. You change it, choose what the AI may do, and approve it. If you asked for a booking, "Book or order" is already ticked, and you can take it out.
- **Do It and Ring Me (Android app):** the AI makes a test call alone while you do something else. Your phone rings when it is done. You hear the result, ask about it and say what comes next. Your answer becomes a reminder or a new plan, and nothing is called until you start it.
- **AI Receptionist:** the AI answers for you, asks who is calling and why, and takes a message.
- **11 languages:** both assistants speak Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. They follow the other person when they change language.
- **Choose your AI's voice (Android app):** pick Female or Male after sign-up. All 11 languages have both voices, and the AI's words fit the voice, such as "कर रही हूँ" or "कर रहा हूँ". You can change it later in your profile.
- **One setup (Android app):** one question on each page after sign-up, and every page is saved. You choose your language, what you use the app for, your name, a voice, and what the AI asks callers. The last page is one switch that sends missed calls to your AI. Required answers are marked, and everything can be changed later in the app.
- **Forward my calls to AI (Android app):** one on/off switch in the setup, on Home and in My Calls. Your phone asks your phone company to send the calls you miss or decline to your AI, and you keep your own number. It works only while your wallet has credit, because real calls cost money. This is still early: in our first real test, the caller got no answer and the AI took the call.
- **Wallet (Android app):** shows what each AI job used and what it cost. New accounts start with a small free credit. When it is used up, new AI calls stop. Adding money goes through Razorpay.
- **Knowledge Base (Android app):** the AI asks about you, one question at a time, in the language you speak best. You answer by talking or typing. Dictate writes down your words, and 105B puts them into the right boxes of a form. It may use only your own words and numbers, and plain code checks that. You can also add a PDF or photo that Document AI reads, or fill in the form yourself, one topic on each page. You check each answer and choose who may hear it: everyone, trusted contacts, ask me first, or private. The AI uses a note only after you approve it. You can also connect your phone's calendar: only busy times are sent, never event names, and the AI never books anything.
- **Translate Call:** the AI talks to the other person in their language. After the call you read every line in your own language too.
- **Practice call:** the AI practises the call you avoid with you. You play the other side. This one is in Hindi or English, in the Android app.
- **Report:** a short summary, the answers in the other person's own words, and things to do. Details that do not match the words of the call are marked for you to check. A booking counts only when a second model agrees that the other person clearly said yes.
- **Add to calendar and Share:** the report on the Try it page puts the day and time in Google, Apple or Outlook calendar, or goes to someone as text. An entry says "Booked" only with proof, and "Test" for a test call.
- **Sales and scam calls:** the AI Receptionist marks them, and makes no reminder or lead from them.
- **Teach it with a photo:** the AI Receptionist reads your price list or menu from a photo or PDF. You check the text before it is saved.

**Real calls to your contacts are new.** After you check the plan and say yes, the app can ring an Indian mobile number, now or at a set time, from 9 AM to 9 PM. It is built and tested without a real phone, and the first real calls are still to come. In a test call you watch, or play the other person, and no real phone rings. Real calls need credit in the wallet.

Both assistants work in the browser on the Try it page, without an account, and in the Android app (`mobile/`). The website has no accounts: everything you save is in the app.

## How it uses Sarvam

Ten Sarvam products, each with a real job. The first four are at work in the calls you can watch.

| Sarvam product | What it does here | Where you see it | Code |
|---|---|---|---|
| **Sarvam 105B** | Holds the conversation (`sarvam-105b-conversations`), and writes the plan and the report (`sarvam-105b`) | Every call | [`speech.ts`](src/lib/agents/speech.ts), [`outgoing.ts`](src/lib/agents/outgoing.ts) |
| **Bulbul** (`bulbul:v4-flash`) | The voices of the assistants | Every call | [`speech.ts`](src/lib/agents/speech.ts) |
| **Sarvam Translate** (`sarvam-translate:v1`) | Shows each line in your language, and gives our safety checks the English of nine languages | "It means" in the Hindi calls | [`translate.ts`](src/lib/agents/translate.ts) |
| **Sarvam Prism** (`sarvam-prism`) | The second opinion: is this booking really confirmed, is this a scam call, is someone in danger | "Second check" in the report | [`judge.ts`](src/lib/agents/judge.ts) |
| **Saaras** (`saaras:v4`) | Turns speech into text and finds the language | AI Caller and AI Receptionist, when you speak | [`speech.ts`](src/lib/agents/speech.ts) |
| **Dictate** | Turns a spoken request into clean text, without the ums and corrections | The **Speak** button of AI Caller | [`speech.ts`](src/lib/agents/speech.ts) |
| **Token Factory** (`gemma4`) | The backup when 105B is busy, so a call does not break off | In "What Sarvam did", only when it had to help | [`sarvam.ts`](src/lib/sarvam.ts) |
| **Document AI** | Reads a price list or menu from a photo or PDF | AI Receptionist and Knowledge Base, in the app | [`paper.ts`](src/lib/agents/paper.ts) |
| **Voice Agents** | Practises the call with you | Practice call, in the app | [`practice.ts`](src/lib/practice.ts) |
| **Content Studio** (dubbing API) | Turned the English narrator of our demo video into Hindi. The voices in the calls are not dubbed | The [Hindi demo video](https://youtu.be/iEveBhF5RGI) | [`dub-video.mjs`](scripts/dub-video.mjs) |

**What happens in one call**

1. **Plan.** 105B turns your request into questions, limits and permissions. Plain code checks it, and you approve it.
2. **Talk.** Saaras listens, 105B answers, Bulbul speaks. Rules in code stop it from giving a code or password, making a promise, or saying it is a person.
3. **Report.** 105B writes the answers and names the line that proves each one. Code compares every day, time and price with the words of the call.
4. **Second opinion.** Prism reads only the lines around the booking. If it doubts the yes, nothing counts as booked.

## Safety

The AI always says it is an AI. It never pays, shares OTPs or card details, or books anything you did not allow. Your keys stay on the server. Only the words of an assistant call are saved, not the sound, and you can delete them. Talks on the Try it page are deleted after one day, and have daily limits.

## Run the website and server

You need Node 20.9 or newer, PostgreSQL 14 or newer, and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env.local
createdb askbycall_dev
```

Fill in `.env.local`:

- `APP_SECRET`: the output of `openssl rand -hex 32`
- `SARVAM_API_KEY`: needed for both assistants
- `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID`, `SARVAM_APP_ID`, `SARVAM_VOICE_AGENTS_KEY`: needed only for the practice call
- `GOOGLE_CLIENT_IDS`, `SUPPORT_EMAIL`: optional
- `PHONE_LINES`: only for real forwarded calls
- `WALLET` and the `RAZORPAY_` keys: only for the wallet

```bash
npm run db:migrate
npm run dev        # http://localhost:3210
```

## Run the Android app

You also need the Android SDK, Java 21, and a phone with USB debugging or an emulator. Keep the server running.

```bash
cd mobile
npm install
adb reverse tcp:3210 tcp:3210
npx expo run:android
```

## Check it

```bash
npm test                  # rules, without the internet
npm run typecheck
npm run try:assistants    # real conversations with Sarvam, costs a few paise
```
