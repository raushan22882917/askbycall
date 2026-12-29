import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createReadStream } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { fileBody } from "../src/lib/file-body";

const bytes = randomBytes(1_000_000);
let folder = "";
let path = "";
before(async () => {
  folder = await mkdtemp(join(tmpdir(), "file-body-"));
  path = join(folder, "app.bin");
  await writeFile(path, bytes);
});
after(() => rm(folder, { recursive: true }));

test("the whole file arrives unchanged", async () => {
  const got = Buffer.from(await new Response(fileBody(createReadStream(path))).arrayBuffer());
  assert.ok(got.equals(bytes));
});

test("stopping a download closes the file and throws nothing", async () => {
  const file = createReadStream(path);
  const closed = once(file, "close");
  const reader = fileBody(file).getReader();
  await reader.read();
  await setTimeout(5); // a slow phone: the next part already waits
  const pending = reader.read();
  await reader.cancel();
  await pending;
  await closed;
  assert.ok(file.destroyed);
});

test("a file that is not there gives an error, not an empty download", async () => {
  await assert.rejects(new Response(fileBody(createReadStream(join(folder, "missing")))).arrayBuffer());
});
