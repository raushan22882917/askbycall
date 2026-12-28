/** The person chooses this once. It decides the voice of the AI, and the words it uses for itself. */
export type AiVoice = "female" | "male";

type Fixed = {
  answer: (name: string) => string;
  call: (name: string) => string;
  still: string; silent: string; unclear: string; unsure: string; over: string;
};
type Words = Fixed & {
  /** For the prompts, with the script to write in. */
  name: string;
  /** Sarvam's code, the same for ears, voice and Translate. */
  speech: string;
  /** The letters it is written in. */
  letters: RegExp;
  /** A voice made for this language. Without one, the assistant keeps its own. All are women, like the words below. */
  voice?: string;
  /** A man's voice, and the sentences a man says differently. */
  man: { voice: string } & Partial<Fixed>;
};

const DEVANAGARI = /[\u0900-\u097f]/g;

/** To add a language: add it here, with its fixed sentences, and to the list in the app. Speech and prompts read the rest from this list. */
export const LANGUAGES = {
  hi: {
    name: "Hindi, in Devanagari", speech: "hi-IN", letters: DEVANAGARI,
    answer: (name) => `नमस्ते! मैं ${name} की AI असिस्टेंट हूँ। ${name} अभी उपलब्ध नहीं हैं, इसलिए मैं आपका संदेश लिखकर उन तक पहुँचा दूँगी। आप कौन बोल रहे हैं, और किस बारे में बात करनी है?`,
    call: (name) => `नमस्ते! मैं एक AI असिस्टेंट हूँ और ${name} की तरफ़ से बात कर रही हूँ। मैं आपके जवाब उनके लिए लिख लूँगी। क्या अभी दो मिनट बात कर सकते हैं?`,
    still: "हेलो, क्या आप मुझे सुन पा रहे हैं?",
    silent: "मुझे आपकी आवाज़ नहीं आ रही है। मैं कॉल रखती हूँ। धन्यवाद।",
    unclear: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। क्या आप दोबारा कहेंगे?",
    unsure: "माफ़ कीजिए, मैं ठीक से समझ नहीं पाई। क्या आप एक बार फिर बता देंगे?",
    over: "अब मुझे कॉल रखनी होगी। समय देने के लिए धन्यवाद।",
    man: { voice: "shubh_hi_customer",
      answer: (name) => `नमस्ते! मैं ${name} का AI असिस्टेंट हूँ। ${name} अभी उपलब्ध नहीं हैं, इसलिए मैं आपका संदेश लिखकर उन तक पहुँचा दूँगा। आप कौन बोल रहे हैं, और किस बारे में बात करनी है?`,
      call: (name) => `नमस्ते! मैं एक AI असिस्टेंट हूँ और ${name} की तरफ़ से बात कर रहा हूँ। मैं आपके जवाब उनके लिए लिख लूँगा। क्या अभी दो मिनट बात कर सकते हैं?`,
      silent: "मुझे आपकी आवाज़ नहीं आ रही है। मैं कॉल रखता हूँ। धन्यवाद।",
      unsure: "माफ़ कीजिए, मैं ठीक से समझ नहीं पाया। क्या आप एक बार फिर बता देंगे?",
    },
  },
  en: {
    name: "English", speech: "en-IN", letters: /[a-z]/gi,
    answer: (name) => `Hello! I'm the AI assistant for ${name}. ${name} is not available right now, so I will write down your message and pass it on. May I know who is calling, and what this is about?`,
    call: (name) => `Hello! I'm an AI assistant calling for ${name}, and I will note your answers for them. Is this a good time for a two minute call?`,
    still: "Hello, can you hear me?",
    silent: "I cannot hear you, so I will end the call now. Thank you.",
    unclear: "Sorry, that was not clear. Could you say it again?",
    unsure: "Sorry, I did not quite get that. Could you tell me once more?",
    over: "I have to end the call now. Thank you for your time.",
    man: { voice: "shubh_hi_customer" },
  },
  bn: {
    name: "Bengali, in Bengali script", speech: "bn-IN", letters: /[\u0980-\u09ff]/g, voice: "roopa_bn_conversational",
    answer: (name) => `নমস্কার! আমি ${name}-এর AI অ্যাসিস্ট্যান্ট। ${name} এখন কথা বলতে পারছেন না, তাই আমি আপনার বার্তা লিখে জানিয়ে দেব। আপনি কে বলছেন, আর কী বিষয়ে কথা বলতে চান?`,
    call: (name) => `নমস্কার! আমি একটি AI অ্যাসিস্ট্যান্ট, ${name}-এর হয়ে কথা বলছি। আপনার উত্তরগুলো আমি ${name}-এর জন্য লিখে রাখব। এখন কি দুই মিনিট কথা বলা যাবে?`,
    still: "হ্যালো, আপনি কি আমার কথা শুনতে পাচ্ছেন?",
    silent: "আমি আপনার কথা শুনতে পাচ্ছি না, তাই এখন কলটি রাখছি। ধন্যবাদ।",
    unclear: "দুঃখিত, কথাটা পরিষ্কার শোনা যায়নি। আরেকবার বলবেন?",
    unsure: "দুঃখিত, আমি ঠিক বুঝতে পারিনি। আরেকবার বলবেন?",
    over: "এখন আমাকে কলটি রাখতে হবে। সময় দেওয়ার জন্য ধন্যবাদ।",
    man: { voice: "arnab_bn_conversation" },
  },
  gu: {
    name: "Gujarati, in Gujarati script", speech: "gu-IN", letters: /[\u0a80-\u0aff]/g, voice: "pooja_gu_customer",
    answer: (name) => `નમસ્તે! હું ${name}ની AI આસિસ્ટન્ટ છું. ${name} અત્યારે વાત કરી શકે તેમ નથી, એટલે હું તમારો સંદેશ લખીને પહોંચાડીશ. તમે કોણ બોલો છો, અને શેના વિશે વાત કરવી છે?`,
    call: (name) => `નમસ્તે! હું એક AI આસિસ્ટન્ટ છું અને ${name} તરફથી વાત કરું છું. તમારા જવાબ હું ${name} માટે લખી લઈશ. અત્યારે બે મિનિટ વાત થઈ શકશે?`,
    still: "હેલો, શું તમને મારો અવાજ સંભળાય છે?",
    silent: "મને તમારો અવાજ સંભળાતો નથી, એટલે હું હવે કૉલ પૂરો કરું છું. આભાર.",
    unclear: "માફ કરશો, અવાજ સ્પષ્ટ ન આવ્યો. ફરીથી કહેશો?",
    unsure: "માફ કરશો, મને બરાબર સમજાયું નહીં. ફરી એક વાર કહેશો?",
    over: "હવે મારે કૉલ પૂરો કરવો પડશે. સમય આપવા બદલ આભાર.",
    man: { voice: "bhavik_gu_conversation", answer: (name) => `નમસ્તે! હું ${name}નો AI આસિસ્ટન્ટ છું. ${name} અત્યારે વાત કરી શકે તેમ નથી, એટલે હું તમારો સંદેશ લખીને પહોંચાડીશ. તમે કોણ બોલો છો, અને શેના વિશે વાત કરવી છે?` },
  },
  kn: {
    name: "Kannada, in Kannada script", speech: "kn-IN", letters: /[\u0c80-\u0cff]/g, voice: "spoorthi_kn_customer",
    answer: (name) => `ನಮಸ್ಕಾರ! ನಾನು ${name} ಅವರ AI ಅಸಿಸ್ಟೆಂಟ್. ${name} ಅವರಿಗೆ ಈಗ ಮಾತನಾಡಲು ಆಗುತ್ತಿಲ್ಲ, ಹಾಗಾಗಿ ನಿಮ್ಮ ಸಂದೇಶವನ್ನು ಬರೆದು ಅವರಿಗೆ ತಲುಪಿಸುತ್ತೇನೆ. ಯಾರು ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ, ಮತ್ತು ಯಾವ ವಿಷಯವಾಗಿ?`,
    call: (name) => `ನಮಸ್ಕಾರ! ನಾನು AI ಅಸಿಸ್ಟೆಂಟ್, ${name} ಅವರ ಪರವಾಗಿ ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ. ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ಅವರಿಗಾಗಿ ಬರೆದುಕೊಳ್ಳುತ್ತೇನೆ. ಈಗ ಎರಡು ನಿಮಿಷ ಮಾತನಾಡಬಹುದೇ?`,
    still: "ಹಲೋ, ನನ್ನ ಧ್ವನಿ ಕೇಳಿಸುತ್ತಿದೆಯೇ?",
    silent: "ನಿಮ್ಮ ಧ್ವನಿ ಕೇಳಿಸುತ್ತಿಲ್ಲ, ಹಾಗಾಗಿ ಈಗ ಕರೆ ಮುಗಿಸುತ್ತೇನೆ. ಧನ್ಯವಾದಗಳು.",
    unclear: "ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?",
    unsure: "ಕ್ಷಮಿಸಿ, ನನಗೆ ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?",
    over: "ಈಗ ನಾನು ಕರೆ ಮುಗಿಸಬೇಕು. ಸಮಯ ಕೊಟ್ಟಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು.",
    man: { voice: "darshan_kn_customer" },
  },
  ml: {
    name: "Malayalam, in Malayalam script", speech: "ml-IN", letters: /[\u0d00-\u0d7f]/g, voice: "anagha_ml_companion",
    answer: (name) => `നമസ്കാരം! ഞാൻ ${name}-ന്റെ AI അസിസ്റ്റന്റ് ആണ്. ${name}-ന് ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല, അതുകൊണ്ട് നിങ്ങളുടെ സന്ദേശം ഞാൻ എഴുതി അറിയിക്കാം. ആരാണ് സംസാരിക്കുന്നത്, എന്ത് കാര്യത്തിനാണ് വിളിച്ചത്?`,
    call: (name) => `നമസ്കാരം! ഞാൻ ഒരു AI അസിസ്റ്റന്റ് ആണ്, ${name}-ന് വേണ്ടിയാണ് വിളിക്കുന്നത്. നിങ്ങളുടെ മറുപടികൾ ഞാൻ എഴുതിയെടുക്കും. ഇപ്പോൾ രണ്ട് മിനിറ്റ് സംസാരിക്കാമോ?`,
    still: "ഹലോ, ഞാൻ പറയുന്നത് കേൾക്കാമോ?",
    silent: "നിങ്ങളുടെ ശബ്ദം കേൾക്കുന്നില്ല, അതുകൊണ്ട് ഞാൻ കോൾ അവസാനിപ്പിക്കുന്നു. നന്ദി.",
    unclear: "ക്ഷമിക്കണം, വ്യക്തമായി കേട്ടില്ല. ഒന്നുകൂടി പറയാമോ?",
    unsure: "ക്ഷമിക്കണം, എനിക്ക് ശരിക്ക് മനസ്സിലായില്ല. ഒന്നുകൂടി പറയാമോ?",
    over: "എനിക്ക് ഇപ്പോൾ കോൾ അവസാനിപ്പിക്കണം. സമയം തന്നതിന് നന്ദി.",
    man: { voice: "sreejith_ml_customer" },
  },
  mr: {
    name: "Marathi, in Devanagari", speech: "mr-IN", letters: DEVANAGARI, voice: "ishita_mr_conversational",
    answer: (name) => `नमस्कार! मी ${name} यांची AI असिस्टंट आहे. ${name} आत्ता बोलू शकत नाहीत, म्हणून मी तुमचा निरोप लिहून त्यांना कळवते. तुम्ही कोण बोलताय, आणि कशाबद्दल बोलायचं आहे?`,
    call: (name) => `नमस्कार! मी एक AI असिस्टंट आहे आणि ${name} यांच्या वतीने बोलते आहे. तुमची उत्तरं मी त्यांच्यासाठी लिहून घेईन. आत्ता दोन मिनिटं बोलता येईल का?`,
    still: "हॅलो, तुम्हाला माझा आवाज येतोय का?",
    silent: "मला तुमचा आवाज येत नाही, म्हणून मी आता कॉल ठेवते. धन्यवाद.",
    unclear: "माफ करा, आवाज स्पष्ट आला नाही. पुन्हा सांगाल का?",
    unsure: "माफ करा, मला नीट समजलं नाही. पुन्हा एकदा सांगाल का?",
    over: "आता मला कॉल ठेवावा लागेल. वेळ दिल्याबद्दल धन्यवाद.",
    man: { voice: "nilesh_mr_conversation",
      answer: (name) => `नमस्कार! मी ${name} यांचा AI असिस्टंट आहे. ${name} आत्ता बोलू शकत नाहीत, म्हणून मी तुमचा निरोप लिहून त्यांना कळवतो. तुम्ही कोण बोलताय, आणि कशाबद्दल बोलायचं आहे?`,
      call: (name) => `नमस्कार! मी एक AI असिस्टंट आहे आणि ${name} यांच्या वतीने बोलतो आहे. तुमची उत्तरं मी त्यांच्यासाठी लिहून घेईन. आत्ता दोन मिनिटं बोलता येईल का?`,
      silent: "मला तुमचा आवाज येत नाही, म्हणून मी आता कॉल ठेवतो. धन्यवाद.",
    },
  },
  od: {
    name: "Odia, in Odia script", speech: "od-IN", letters: /[\u0b00-\u0b7f]/g, voice: "subhashree_or_customer",
    answer: (name) => `ନମସ୍କାର! ମୁଁ ${name}ଙ୍କ AI ଆସିଷ୍ଟାଣ୍ଟ। ${name} ଏବେ କଥା ହୋଇପାରିବେ ନାହିଁ, ତେଣୁ ମୁଁ ଆପଣଙ୍କ ବାର୍ତ୍ତା ଲେଖି ତାଙ୍କୁ ଜଣାଇଦେବି। ଆପଣ କିଏ କହୁଛନ୍ତି, ଏବଂ କେଉଁ ବିଷୟରେ କଥା ହେବାକୁ ଚାହୁଁଛନ୍ତି?`,
    call: (name) => `ନମସ୍କାର! ମୁଁ ଜଣେ AI ଆସିଷ୍ଟାଣ୍ଟ, ${name}ଙ୍କ ପାଇଁ କଥା ହେଉଛି। ଆପଣଙ୍କ ଉତ୍ତର ମୁଁ ତାଙ୍କ ପାଇଁ ଲେଖି ରଖିବି। ଏବେ ଦୁଇ ମିନିଟ୍ କଥା ହୋଇପାରିବ କି?`,
    still: "ହେଲୋ, ଆପଣ ମୋ କଥା ଶୁଣିପାରୁଛନ୍ତି କି?",
    silent: "ମୁଁ ଆପଣଙ୍କ କଥା ଶୁଣିପାରୁ ନାହିଁ, ତେଣୁ ଏବେ କଲ୍ ରଖୁଛି। ଧନ୍ୟବାଦ।",
    unclear: "କ୍ଷମା କରିବେ, କଥା ସ୍ପଷ୍ଟ ଶୁଭିଲା ନାହିଁ। ଆଉ ଥରେ କହିବେ କି?",
    unsure: "କ୍ଷମା କରିବେ, ମୁଁ ଠିକ୍ ଭାବେ ବୁଝିପାରିଲି ନାହିଁ। ଆଉ ଥରେ କହିବେ କି?",
    over: "ଏବେ ମୋତେ କଲ୍ ରଖିବାକୁ ପଡ଼ିବ। ସମୟ ଦେଇଥିବାରୁ ଧନ୍ୟବାଦ।",
    man: { voice: "ashis_or_customer" },
  },
  pa: {
    name: "Punjabi, in Gurmukhi", speech: "pa-IN", letters: /[\u0a00-\u0a7f]/g,
    answer: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ${name} ਦੀ AI ਅਸਿਸਟੈਂਟ ਹਾਂ। ${name} ਹੁਣ ਗੱਲ ਨਹੀਂ ਕਰ ਸਕਦੇ, ਇਸ ਲਈ ਮੈਂ ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਲਿਖ ਕੇ ਉਨ੍ਹਾਂ ਤੱਕ ਪਹੁੰਚਾ ਦਿਆਂਗੀ। ਤੁਸੀਂ ਕੌਣ ਬੋਲ ਰਹੇ ਹੋ, ਅਤੇ ਕਿਸ ਬਾਰੇ ਗੱਲ ਕਰਨੀ ਹੈ?`,
    call: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਇੱਕ AI ਅਸਿਸਟੈਂਟ ਹਾਂ ਅਤੇ ${name} ਵੱਲੋਂ ਗੱਲ ਕਰ ਰਹੀ ਹਾਂ। ਤੁਹਾਡੇ ਜਵਾਬ ਮੈਂ ਉਨ੍ਹਾਂ ਲਈ ਲਿਖ ਲਵਾਂਗੀ। ਕੀ ਹੁਣ ਦੋ ਮਿੰਟ ਗੱਲ ਹੋ ਸਕਦੀ ਹੈ?`,
    still: "ਹੈਲੋ, ਕੀ ਤੁਹਾਨੂੰ ਮੇਰੀ ਆਵਾਜ਼ ਆ ਰਹੀ ਹੈ?",
    silent: "ਮੈਨੂੰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਨਹੀਂ ਆ ਰਹੀ, ਇਸ ਲਈ ਮੈਂ ਹੁਣ ਕਾਲ ਰੱਖਦੀ ਹਾਂ। ਧੰਨਵਾਦ।",
    unclear: "ਮਾਫ਼ ਕਰਨਾ, ਆਵਾਜ਼ ਸਾਫ਼ ਨਹੀਂ ਆਈ। ਕੀ ਤੁਸੀਂ ਦੁਬਾਰਾ ਕਹੋਗੇ?",
    unsure: "ਮਾਫ਼ ਕਰਨਾ, ਮੈਨੂੰ ਠੀਕ ਤਰ੍ਹਾਂ ਸਮਝ ਨਹੀਂ ਆਇਆ। ਕੀ ਤੁਸੀਂ ਇੱਕ ਵਾਰ ਫਿਰ ਦੱਸੋਗੇ?",
    over: "ਹੁਣ ਮੈਨੂੰ ਕਾਲ ਰੱਖਣੀ ਪਵੇਗੀ। ਸਮਾਂ ਦੇਣ ਲਈ ਧੰਨਵਾਦ।",
    man: { voice: "anand_pa_customer",
      answer: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ${name} ਦਾ AI ਅਸਿਸਟੈਂਟ ਹਾਂ। ${name} ਹੁਣ ਗੱਲ ਨਹੀਂ ਕਰ ਸਕਦੇ, ਇਸ ਲਈ ਮੈਂ ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਲਿਖ ਕੇ ਉਨ੍ਹਾਂ ਤੱਕ ਪਹੁੰਚਾ ਦਿਆਂਗਾ। ਤੁਸੀਂ ਕੌਣ ਬੋਲ ਰਹੇ ਹੋ, ਅਤੇ ਕਿਸ ਬਾਰੇ ਗੱਲ ਕਰਨੀ ਹੈ?`,
      call: (name) => `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਇੱਕ AI ਅਸਿਸਟੈਂਟ ਹਾਂ ਅਤੇ ${name} ਵੱਲੋਂ ਗੱਲ ਕਰ ਰਿਹਾ ਹਾਂ। ਤੁਹਾਡੇ ਜਵਾਬ ਮੈਂ ਉਨ੍ਹਾਂ ਲਈ ਲਿਖ ਲਵਾਂਗਾ। ਕੀ ਹੁਣ ਦੋ ਮਿੰਟ ਗੱਲ ਹੋ ਸਕਦੀ ਹੈ?`,
      silent: "ਮੈਨੂੰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਨਹੀਂ ਆ ਰਹੀ, ਇਸ ਲਈ ਮੈਂ ਹੁਣ ਕਾਲ ਰੱਖਦਾ ਹਾਂ। ਧੰਨਵਾਦ।",
    },
  },
  ta: {
    name: "Tamil, in Tamil script", speech: "ta-IN", letters: /[\u0b80-\u0bff]/g, voice: "nila_ta_customer",
    answer: (name) => `வணக்கம்! நான் ${name} அவர்களின் AI உதவியாளர். ${name} இப்போது பேச முடியாது, அதனால் உங்கள் செய்தியை எழுதி அவர்களிடம் சேர்த்துவிடுகிறேன். நீங்கள் யார் பேசுகிறீர்கள், என்ன விஷயமாகப் பேச வேண்டும்?`,
    call: (name) => `வணக்கம்! நான் ஒரு AI உதவியாளர், ${name} சார்பாகப் பேசுகிறேன். உங்கள் பதில்களை அவர்களுக்காக எழுதிக்கொள்கிறேன். இப்போது இரண்டு நிமிடம் பேசலாமா?`,
    still: "ஹலோ, நான் பேசுவது கேட்கிறதா?",
    silent: "உங்கள் குரல் கேட்கவில்லை, அதனால் இப்போது அழைப்பை முடிக்கிறேன். நன்றி.",
    unclear: "மன்னிக்கவும், சரியாகக் கேட்கவில்லை. மறுபடியும் சொல்ல முடியுமா?",
    unsure: "மன்னிக்கவும், எனக்குச் சரியாகப் புரியவில்லை. இன்னொரு முறை சொல்ல முடியுமா?",
    over: "இப்போது நான் அழைப்பை முடிக்க வேண்டும். நேரம் கொடுத்ததற்கு நன்றி.",
    man: { voice: "arun_ta_customer" },
  },
  te: {
    name: "Telugu, in Telugu script", speech: "te-IN", letters: /[\u0c00-\u0c7f]/g, voice: "bindu_te_customer",
    answer: (name) => `నమస్కారం! నేను ${name} గారి AI అసిస్టెంట్‌ని. ${name} గారు ఇప్పుడు మాట్లాడలేరు, అందుకే మీ సందేశం రాసుకుని వారికి చేరవేస్తాను. ఎవరు మాట్లాడుతున్నారు, ఏ విషయం గురించి?`,
    call: (name) => `నమస్కారం! నేను AI అసిస్టెంట్‌ని, ${name} గారి తరఫున మాట్లాడుతున్నాను. మీ సమాధానాలు వారి కోసం రాసుకుంటాను. ఇప్పుడు రెండు నిమిషాలు మాట్లాడవచ్చా?`,
    still: "హలో, నా మాట వినిపిస్తోందా?",
    silent: "మీ మాట వినిపించడం లేదు, అందుకే ఇప్పుడు కాల్ ముగిస్తున్నాను. ధన్యవాదాలు.",
    unclear: "క్షమించండి, సరిగ్గా వినిపించలేదు. మళ్ళీ చెప్తారా?",
    unsure: "క్షమించండి, నాకు సరిగ్గా అర్థం కాలేదు. ఇంకోసారి చెప్తారా?",
    over: "ఇప్పుడు నేను కాల్ ముగించాలి. సమయం ఇచ్చినందుకు ధన్యవాదాలు.",
    man: { voice: "srinath_te_customer" },
  },
} satisfies Record<string, Words>;

export type Language = keyof typeof LANGUAGES;
export const isLanguage = (value: unknown): value is Language => typeof value === "string" && Object.hasOwn(LANGUAGES, value);
export const languages = Object.keys(LANGUAGES) as Language[];
export const words = (language: Language, voice: AiVoice = "female"): Words => {
  const all: Words = LANGUAGES[language];
  return voice === "male" ? { ...all, ...all.man } : all;
};
/** For the prompts, so "कर रहा हूँ" and "कर रही हूँ" fit the voice. */
export const speaksAs = (voice?: AiVoice) =>
  voice === "male" ? 'You speak with a male voice. For yourself always use the forms a man uses, such as "कर रहा हूँ" and "बता दूँगा", never "कर रही हूँ" or "बता दूँगी".' : "You are female.";

/** The checks of the words know these two. Other languages are checked through their English translation. */
export const checkedAsIs = (language: Language) => language === "hi" || language === "en";

// Hindi and Marathi share their letters, so small everyday words tell them apart.
const has = (list: string) => new RegExp(`(^|[^\\p{L}\\p{M}])(${list})(?![\\p{L}\\p{M}])`, "u");
const MARATHI = has("आहे|आहेत|आहात|नाही|नाहीत|मला|मी|तुम्ही|तुम्हाला|तुमचा|तुमची|होय|पाहिजे|आणि|उद्या|झाले|झालं");
const HINDI = has("है|हैं|हूँ|हूं|नहीं|मुझे|मैं|आप|आपका|आपकी|और|क्या|हाँ|हां|कल|की|के");

/** The language a text is written in, so it is spoken with the right sounds. Indian languages often have English words in them. */
export function writtenIn(text: string, now?: Language): Language {
  const count = (language: Language) => text.match(words(language).letters)?.length ?? 0;
  const most = languages.filter((language) => language !== "en" && language !== "mr").reduce((best, language) => (count(language) > count(best) ? language : best), "hi" as Language);
  if (count(most) <= count("en") * 0.3) return "en";
  if (most !== "hi") return most;
  const [marathi, hindi] = [MARATHI.test(text), HINDI.test(text)];
  return marathi === hindi ? (now === "mr" ? "mr" : "hi") : marathi ? "mr" : "hi";
}

const SENTENCE = 6;
const NEAR_HINDI: Language[] = ["hi", "pa", "gu", "mr", "bn", "od"];
const count = (text: string) => text.trim().split(/\s+/).length;
/** Short Hindi answers are often heard as Punjabi or another language close to it. Only a whole sentence is sure enough. */
export function maybeMisheard(now: Language, said: string, heard?: string | null) {
  const next = languages.find((key) => LANGUAGES[key].speech === heard);
  return !!next && next !== now && next !== "hi" && [now, next].every((language) => NEAR_HINDI.includes(language)) && count(said) < SENTENCE;
}

/** Follows the other person's language. One short word, like "ok" or "haan", is not enough to change it. */
export function followLanguage(now: Language, said: string, heard?: string | null, sure = 1): Language {
  const next = heard ? languages.find((key) => LANGUAGES[key].speech === heard) : writtenIn(said, now);
  return next && next !== now && sure >= 0.6 && count(said) >= 3 && !maybeMisheard(now, said, heard) ? next : now;
}

/** English text as the voice should read it. Sarvam's voice reads "10-12" as "one zero one two", and spells "opp." letter by letter. Phone and order numbers stay as they are. */
export const spoken = (text: string, speech: string) => speech !== "en-IN" ? text : text
  .replace(/(?<![\w-]|\d[./:,])(\d{1,2}(?:[:.]\d{2})?(?: ?[ap]\.?m\.?)?) ?[-\u2013] ?(\d{1,2}(?:[:.]\d{2})?)(?![\w-]*-|\d|[/:]\d)/gi, "$1 to $2")
  .replace(/\bopp\. /gi, "opposite ");
