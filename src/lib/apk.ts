import "server-only";
import { stat } from "node:fs/promises";
import { join } from "node:path";

// The test app for Android. The file is too big for GitHub, so it is copied to the server by deploy/apk.sh.
export const APK = join(process.env.FILES_DIR || join(process.cwd(), "files"), "askbycall.apk");

/** Its size in bytes, or null when no app has been copied. Then the page shows no button. */
export const apkSize = () => stat(/* turbopackIgnore: true */ APK).then((file) => file.size, () => null);
