# AskByCall

Tell it the phone call you keep putting off. You check the plan, the AI has the conversation, and you get a report.

**Live:** https://askbycall.autobot360.com
**Try it without an account:** https://askbycall.autobot360.com/demo
**Android test app:** https://askbycall.autobot360.com/download/askbycall.apk
**Track:** Stop Procrastinating, Sarvam Year-End Hackathon 2026

## What works today

- **AI Caller:** say or type what you need. The AI writes a plan. You change it, choose what the AI may do, and approve it.
- **AI Receptionist:** the AI answers for you, asks who is calling and why, and takes a message.
- **11 languages:** both assistants speak Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. They follow the other person when they change language.
- **Translate Call:** the AI talks to the other person in their language. After the call you read every line in your own language too.
- **Practice call:** the AI makes the call you avoid, and you play the other side. This one is in Hindi or English, and also works on the website.
- **Report:** a short summary, the answers in the other person's own words, and things to do. Details that do not match the words of the call are marked for you to check.

**No real phone rings yet.** You test both assistants by playing the other person.

Both assistants work in the browser on the Try it page, without an account, and in the Android app (`mobile/`). The website also has accounts, the call list and the practice call.

## How it uses Sarvam

| Product | Job | Code |
|---|---|---|
| Saaras (`saaras:v4`) | Turns speech into text and finds the language | `src/lib/agents/speech.ts` |
| Sarvam 105B | Holds the talk (`sarvam-105b-conversations`), writes plans and reports (`sarvam-105b`) | `src/lib/agents`, `src/lib/sarvam.ts` |
| Bulbul (`bulbul:v4-flash`) | The voice of the assistants | `src/lib/agents/speech.ts` |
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
