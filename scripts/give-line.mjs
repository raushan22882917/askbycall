// Gives a phone line to a person who asked for one. Only the owner of the server can run this.
// Usage: node scripts/give-line.mjs            shows who asked
//        node scripts/give-line.mjs EMAIL LINE gives the line, such as "a"
import pg from "pg";

const [email, line] = process.argv.slice(2);
const names = (process.env.PHONE_LINES ?? "").split(",").map((part) => part.split("=")[0].trim()).filter((name) => name && name !== process.env.SHARED_LINE);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  if (email && line) {
    if (!names.includes(line)) throw new Error(`There is no line "${line}". Lines: ${names.join(", ") || "none"}`);
    const { rowCount } = await client.query("update phone_lines set line = $2, given_at = now() where user_id = (select id from users where email = lower($1))", [email, line]);
    console.log(rowCount ? `Line ${line} is connected.` : "This person has not asked for a number yet.");
  } else {
    const { rows } = await client.query("select u.email, l.line, l.asked_at::date::text as asked from phone_lines l join users u on u.id = l.user_id order by l.asked_at");
    console.table(rows);
    console.log(`Lines: ${names.join(", ") || "none"}`);
  }
} catch (error) {
  console.error(error.code === "23505" ? "This line already belongs to someone." : error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
