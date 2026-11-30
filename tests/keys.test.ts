import { setTimeout } from 'node:timers/promises';
import { expect, test } from 'vitest';
import { createKeyStream } from '../src/cli/keys';

function collectKeys() {
  const presses: Array<[string | undefined, string | undefined, boolean | undefined]> = [];
  const keys = createKeyStream((str, key) => presses.push([str, key.name, key.ctrl]));
  return { keys, presses };
}

test('emits Escape before a normal key 100 ms later', async () => {
  const { keys, presses } = collectKeys();
  keys.write('\x1b');
  await setTimeout(100);
  keys.write('a');
  keys.destroy();
  expect(presses).toEqual([[undefined, 'escape', false], ['a', 'a', false]]);
});

test('preserves an arrow key split across reads', () => {
  const { keys, presses } = collectKeys();
  keys.write('\x1b');
  keys.write('[D');
  keys.destroy();
  expect(presses).toEqual([[undefined, 'left', false]]);
});

test('preserves ordinary and control keys', () => {
  const { keys, presses } = collectKeys();
  keys.write('a\x1b[A\x03');
  keys.destroy();
  expect(presses).toEqual([['a', 'a', false], [undefined, 'up', false], ['\x03', 'c', true]]);
});
