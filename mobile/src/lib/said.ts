/** Puts numbers into a sentence such as "Question {n} / {all}". */
export const put = (text: string, values: Record<string, number>) => text.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));

/** Said instead of an answer, these only mean "go on". */
const PASS = [
  "skip", "next", "pass", "skip it", "skip this", "i don't know", "i dont know", "i don’t know", "no idea", "next question",
  "agla", "agla sawal", "chhodo", "pata nahi", "nahi pata", "mujhe nahi pata", "अगला", "अगला सवाल", "छोड़ो", "छोड़ दो", "छोड़ दीजिए", "पता नहीं", "नहीं पता", "मुझे नहीं पता", "मालूम नहीं", "स्किप",
  "पुढचा", "पुढे", "माहीत नाही", "मला माहीत नाही", "माहित नाही", "জানি না", "আমি জানি না", "পরের প্রশ্ন", "બીજો પ્રશ્ન", "ખબર નથી", "મને ખબર નથી", "ਅਗਲਾ", "ਪਤਾ ਨਹੀਂ", "ਮੈਨੂੰ ਨਹੀਂ ਪਤਾ", "ଜାଣିନାହିଁ", "ମୁଁ ଜାଣିନାହିଁ",
  "தெரியாது", "எனக்கு தெரியாது", "அடுத்தது", "தெரியவில்லை", "తెలియదు", "నాకు తెలియదు", "తర్వాత", "ಗೊತ್ತಿಲ್ಲ", "ನನಗೆ ಗೊತ್ತಿಲ್ಲ", "ಮುಂದೆ", "അറിയില്ല", "എനിക്കറിയില്ല", "എനിക്ക് അറിയില്ല", "അടുത്തത്",
];
export const isPass = (said: string) => PASS.includes(said.normalize("NFC").toLowerCase().replace(/[.!।?,]/g, "").replace(/\s+/g, " ").trim());
