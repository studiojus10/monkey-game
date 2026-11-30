import { createInterface, emitKeypressEvents } from 'node:readline';
import { PassThrough } from 'node:stream';

/** Decodes keyboard input after terminal replies and mouse events have been removed. */
export function createKeyStream(onKey: (str: string | undefined, key: { name?: string; ctrl?: boolean }) => void): PassThrough {
  const keys = new PassThrough();
  // Keep a short window for split arrow-key sequences instead of waiting 500 ms for Escape.
  const options = createInterface({ input: keys, terminal: false, escapeCodeTimeout: 30 });
  options.close(); // Only use the decoder, not readline's line reader.
  emitKeypressEvents(keys, options);
  keys.on('keypress', onKey);
  keys.resume(); // Closing the interface pauses its input.
  return keys;
}
