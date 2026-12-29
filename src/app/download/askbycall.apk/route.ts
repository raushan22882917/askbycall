import { createReadStream } from "node:fs";
import { APK, apkSize } from "@/lib/apk";
import { fileBody } from "@/lib/file-body";

export const dynamic = "force-dynamic";

export async function GET() {
  const size = await apkSize();
  if (!size) return new Response("The test app is not here yet.", { status: 404 });
  return new Response(fileBody(createReadStream(/* turbopackIgnore: true */ APK)), {
    headers: { "Content-Type": "application/vnd.android.package-archive", "Content-Length": String(size), "Content-Disposition": 'attachment; filename="askbycall.apk"', "Cache-Control": "no-cache" },
  });
}
