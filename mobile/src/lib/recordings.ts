import { Directory, File, Paths } from "expo-file-system";

// Recordings stay on this phone. Our server never gets them.
const all = () => new Directory(Paths.document, "recordings");
const folder = (task: string) => new Directory(all(), task);

export const recordingFor = (task: string, practice: string) => new File(folder(task), `${practice}.wav`);

export function savedRecording(task: string, practice: string | null) {
  const file = practice ? recordingFor(task, practice) : null;
  return file?.exists ? file.uri : null;
}

/** Only the newest recording of each call is kept. */
export function keepOnly(task: string, practice: string) {
  if (folder(task).exists) for (const file of folder(task).list()) if (file.name !== `${practice}.wav`) file.delete();
}

export function deleteRecordings(task?: string) {
  const place = task ? folder(task) : all();
  if (place.exists) place.delete();
}
