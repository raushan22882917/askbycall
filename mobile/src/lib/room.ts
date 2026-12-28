export const MOST_KNOWLEDGE = 6000, MOST_WISHES = 1500; // The same as on the server.

const letters = (count: number) => `${count.toLocaleString("en-IN")} ${count === 1 ? "letter" : "letters"}`;

/** How much still fits in a box, in words instead of "0 of 6000". */
export function room(text: string, most: number) {
  const left = most - text.length;
  if (left < 0) return `${letters(-left)} too long`;
  return text.length ? `${letters(left)} left` : `Up to ${letters(most)}`;
}
