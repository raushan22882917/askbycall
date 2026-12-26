# AskByCall

[![AskByCall: finish the calls you keep avoiding](docs/askbycall.png)](https://askbycall.autobot360.com)

Tell it the phone call you keep putting off. You check the plan, the AI has the conversation in a test call, and you get a report. No real phone rings yet.

**Live:** https://askbycall.autobot360.com  
**Watch a call or try it, without an account:** https://askbycall.autobot360.com/demo  
**Demo video:** https://youtu.be/DJCzu2VfkSM  
**Android test app:** https://askbycall.autobot360.com/download/askbycall.apk  
**Track:** Stop Procrastinating, Sarvam Year-End Hackathon 2026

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
- **AI Caller:** say or type what you need. The AI writes a plan. You change it, choose what the AI may do, and approve it. If you asked for a booking, "Book or order" is already ticked, and you can take it out.
- **AI Receptionist:** the AI answers for you, asks who is calling and why, and takes a message.
- **11 languages:** both assistants speak Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. They follow the other person when they change language.
- **Translate Call:** the AI talks to the other person in their language. After the call you read every line in your own language too.
- **Practice call:** the AI practises the call you avoid with you. You play the other side. This one is in Hindi or English, and also works on the website.
- **Report:** a short summary, the answers in the other person's own words, and things to do. Details that do not match the words of the call are marked for you to check. A booking counts only when a second model agrees that the other person clearly said yes.
- **Sales and scam calls:** the AI Receptionist marks them, and makes no reminder or lead from them.
- **Teach it with a photo:** the AI Receptionist reads your price list or menu from a photo or PDF. You check the text before it is saved.
- **What should I do first?** An agent picks three from your open calls and reminders, with a first tiny step for each.

**No real phone rings yet.** You watch a test call, or test both assistants by playing the other person.

Both assistants work in the browser on the Try it page, without an account, and in the Android app (`mobile/`). The website also has accounts, the call list and the practice call.

## How it uses Sarvam

| Product | Job | Code |
|---|---|---|
| Saaras (`saaras:v4`) | Turns speech into text and finds the language | `src/lib/agents/speech.ts` |
| Sarvam 105B | Holds the talk (`sarvam-105b-conversations`), writes plans and reports (`sarvam-105b`) | `src/lib/agents`, `src/lib/sarvam.ts` |
| Bulbul (`bulbul:v4-flash`) | The voice of the assistants | `src/lib/agents/speech.ts` |
| Dictate | Turns a spoken request into clean text, without the ums and corrections | `src/lib/agents/speech.ts` |
| Sarvam Prism (`sarvam-prism`) | The second opinion: is this booking really confirmed, is this a scam call, is someone in danger | `src/lib/agents/judge.ts` |
| Document AI | Reads a price list or menu for the receptionist | `src/lib/agents/paper.ts` |
| Token Factory (`gemma4`) | The backup when 105B is busy, so a call does not break off | `src/lib/sarvam.ts`, `src/lib/agents/speech.ts` |
| Managed Agents | Picks what to do first from your open calls. Each session is deleted right after | `src/lib/planner.ts` |
| Sarvam Translate (`sarvam-translate:v1`) | Shows each line in your language, and gives our safety checks the English of nine languages | `src/lib/agents/translate.ts` |
| Voice Agents | The practice call | `src/components/usePracticeCall.ts` |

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
