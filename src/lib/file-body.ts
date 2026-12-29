import type { ReadStream } from "node:fs";

/** A file as a web response body. It reads only as fast as the person downloads,
 *  and closes the file when they stop. On Node 22, Readable.toWeb() keeps sending after a stop and throws. */
export function fileBody(file: ReadStream): ReadableStream<Uint8Array> {
  const chunks = file[Symbol.asyncIterator]();
  let stopped = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await chunks.next();
        if (stopped) return;
        if (done) controller.close();
        else controller.enqueue(new Uint8Array(value));
      } catch (error) {
        if (!stopped) controller.error(error);
      }
    },
    cancel() {
      stopped = true;
      file.destroy();
    },
  });
}
