/** The call plan the person checks before a call. */
export type Card = { place: string; goal: string; questions: string; limits: string; details: string };

export const CARD_LIMITS: Record<keyof Card, number> = { place: 80, goal: 300, questions: 400, limits: 300, details: 300 };

/** Returns the cleaned card, or the names of the fields that need fixing. */
export function cleanCard(value: Partial<Record<keyof Card, unknown>>) {
  const card = {} as Card;
  const wrong: (keyof Card)[] = [];
  for (const key of Object.keys(CARD_LIMITS) as (keyof Card)[]) {
    const raw = value[key];
    // Curly brackets mark variables in the agent's instructions, so they are not allowed through.
    card[key] = (typeof raw === "string" ? raw : "").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
    const required = key === "place" || key === "goal";
    if ((required && card[key].length < 2) || card[key].length > CARD_LIMITS[key]) wrong.push(key);
  }
  return wrong.length ? { wrong } : { card };
}

/** What the agent is given. Empty fields are said out loud, so it does not fill the gap itself. */
export function agentVariables(card: Card, name: string) {
  return {
    user_name: name,
    place_name: card.place,
    goal: card.goal,
    questions: card.questions || "None. Only complete the goal.",
    limits: card.limits || "None were given.",
    details_allowed: card.details || `Only the name: ${name}`,
  };
}
