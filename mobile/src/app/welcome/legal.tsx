import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { colors, Logo, Page, Quiet, T } from "@/components/ui";

// Plain descriptions of what the app does today. Change them whenever the app changes.
const PAGES = {
  terms: {
    title: "Terms of Service",
    parts: [
      ["What AskByCall does", "You tell it about a call you are putting off. It writes a plan, and you can practice that call with an AI voice. Two AI assistants can also take messages for you and ask questions for you. In a test call no real phone rings. The AI can also ring a real phone for you. This is new and in early testing."],
      ["When the AI rings someone for you", "It rings only after you check the plan and say yes, only Indian mobile numbers, and only from 9 AM to 9 PM. It says that it is an AI and who it calls for. Call only people who would expect it. Do not use it for advertising or for people who asked not to be called. You are responsible for who you call and why. The call is paid from your wallet by the minute."],
      ["Your account", "Use your own email and keep your password private. You can delete your account at any time in Profile, Privacy & Security."],
      ["Your AI credit", "AI work uses credit from the wallet in the app. New accounts get some credit as a gift. The wallet shows the price of each use and what was used. You can use the credit only for AI work in AskByCall. It cannot be sent to others. Money you added and did not use can be returned, as our Refund Policy on the website says."],
      ["Use it fairly", "Do not use it to cheat, threaten or trouble anyone, or to pretend to be someone else."],
      ["Check what the AI says", "The AI can make mistakes. Check important things, like prices, dates and medical or legal matters, yourself."],
      ["An early version", "AskByCall is new. It may change or stop working at times, so do not depend on it for anything urgent."],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    parts: [
      ["What we save", "Your first name, email, calls, plans, the text of practice and assistant calls, their results and reminders. Your password is saved only in a scrambled form that we cannot read. If you log in with Google, we get only your name, email and Google account number, never your Google password."],
      ["Your recordings", "The sound of a practice call is saved only on your phone. We do not keep it on our server. The sound of a talk with an assistant is not saved at all, only the words."],
      ["What you teach your AI", "We save the notes you say, type or add from a file, and who may hear each one. Sarvam AI sorts them and receives the ones a caller may hear. Your AI uses a note only after you approve it. For a trusted contact we save the name and number that you choose from your phone. We never read the rest of your contacts. You can delete each note and contact at any time. Do not add passwords, codes, ID numbers or bank details."],
      ["Your calendar", "If you connect your calendar, you choose which calendars on your phone are used. The app sends the start and end times of your busy hours for the next 30 days, and your AI may say that you are busy or free. It sends an event name, a place or your own words about an event only if you choose that, and you choose who may hear it. Guests and notes always stay on your phone. The times are updated when you open the app, and you can disconnect it at any time."],
      ["Your SIM and mobile number", "If you choose a SIM, we save its number and the name of the phone company, so the app knows which number people call you on. We do not check it with a code yet, and we do not show it to callers or give it to the AI."],
      ["If your AI rings someone for you", "We save the name and number you chose, your plan, the time, the words of the call and a short report. Only you see them. Sarvam AI makes the call. For this it receives the number, your first name and your plan, and it keeps its own record of the call. When you delete the task and its calls, all of this is deleted from our database."],
      ["If you switch on Calls on your SIM", "Android tells the app the number and time of each incoming call. The app keeps this list for 30 days on your phone only, and removes it when you log out. It does not answer or record them. It declines them only while you are busy and chose to send them to your AI. If you tap Forward my calls to AI, the app sends a code to your phone company that forwards the calls you do not take. For this it asks for the phone permission. It uses that for nothing else. With the shared AI number, your phone also tells our server the number that is ringing you, so the AI knows the call is yours. We save it only in a scrambled form and delete it after about 10 minutes."],
      ["When your AI rings you", "Your phone asks our server if a call is finished, with a key that can do nothing else. We save the words of that talk and what you decided, not the sound. A locked phone shows no names and no results. You can switch this off in Profile."],
      ["Who helps us", "Sarvam AI writes the plans and results, and runs the voice in practice and assistant calls. It receives your request, your plan and your voice during the call."],
      ["Your wallet", "We save your credit, each use with its price and how much AI it needed, but no words of a call. If you add money, Razorpay takes the payment and receives your payment details. We never see your card number or UPI PIN. We save the amount, the date and Razorpay’s payment number. When you delete your account, your wallet is deleted. The payment record stays without your name, because a business must keep it."],
      ["Who can see your calls", "Other users cannot see your calls. The owner of AskByCall runs the server and can open saved text when it is needed to fix a problem."],
      ["Deleting", "Deleting a call removes its plan, text, result and recording. Deleting your account in Profile, Privacy & Security removes everything we saved about you on our server, and the recordings on this phone. Only payment records stay, without your name."],
    ],
  },
} as const;

export default function Legal() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  const { title, parts } = PAGES[page === "terms" ? "terms" : "privacy"];
  return (
    <Page>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Logo />
        <Quiet text="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))} style={{ paddingHorizontal: 0 }} />
      </View>
      <T size="title">{title}</T>
      {parts.map(([heading, text]) => (
        <View key={heading} style={{ gap: 4 }}>
          <T size="strong" accessibilityRole="header">{heading}</T>
          <T color={colors.text2}>{text}</T>
        </View>
      ))}
    </Page>
  );
}
