import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { CATEGORIES } from "../src/lib/agents/facts";
import { ASK, boxesFor, FIRST, FORM, hears } from "../src/lib/agents/form";
import { LANGUAGES } from "../src/lib/agents/language";
import { isPass, put } from "../mobile/src/lib/said";
import words from "../mobile/src/lib/askWords.json";

const all: Record<string, Record<string, string[]>> = words.ask, keys = FORM.map(({ key }) => key);

test("the setup asks only what fits the person, eight questions for everyone", () => {
  assert.deepEqual(Object.keys(ASK).sort(), [...keys].sort());
  for (const [who, list] of Object.entries(FIRST)) {
    const own = CATEGORIES.flatMap((category) => boxesFor(who as keyof typeof FIRST, category)).map(({ key }) => key);
    assert.equal(new Set(list).size, 8, who);
    for (const key of list) assert.ok(own.includes(key), `${who} is asked about ${key}`);
  }
});

test("the AI has every question, and its recording, in every language", () => {
  assert.deepEqual(["en", ...Object.keys(all)].sort(), Object.keys(LANGUAGES).sort());
  for (const language of Object.keys(LANGUAGES)) {
    if (language !== "en") {
      assert.deepEqual(Object.keys(all[language]).sort(), [...keys].sort());
      const own = LANGUAGES[language as keyof typeof LANGUAGES].letters;
      for (const [key, row] of Object.entries(all[language])) {
        assert.equal(row.length, 4);
        for (const text of row) assert.ok(text.replace(own, "").length < text.length, `${language} ${key}: ${text}`);
      }
    }
    for (const key of keys) for (const who of ["female", "male"]) assert.ok(existsSync(`mobile/assets/ask/${language}-${who}-${key}.m4a`), `${language} ${who} ${key}`);
  }
  const played = readFileSync("mobile/src/lib/askVoices.ts", "utf8");
  assert.equal(new Set(played.match(/ask\/[\w-]+\.m4a/g)).size, Object.keys(LANGUAGES).length * keys.length * 2);
});

test("“I don’t know” goes on, and a real answer never does", () => {
  for (const said of ["Skip.", "I don't know", "पता नहीं।", "அடுத்தது", "తెలియదు.", "ജയ്പൂർ അറിയില്ല".slice(7)]) assert.ok(isPass(said), said);
  for (const said of ["Next week I am free", "Jaipur", "पता नहीं कब, शायद शाम को", "जयपुर"]) assert.ok(!isPass(said), said);
  assert.equal(put("सवाल {n} / {all}", { n: 3, all: 8 }), "सवाल 3 / 8");
});

test("opening hours are for callers, a home address is not", () => {
  const shop = FORM.find(({ key }) => key === "shop")!;
  for (const open of ["silai ki dukan, raat 8 tak khula rehta hai", "रविवार को बंद रहता है"]) assert.equal(hears(shop, open), "public", open);
  for (const home of ["wo yahan rehta hai", "मैं यहाँ रहता हूँ", "dukan khuli rehti hai, main paas me rehta hu"]) assert.equal(hears(shop, home), "private", home);
});
