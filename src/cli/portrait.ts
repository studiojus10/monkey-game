import { hats } from '../game/config';
import type { MonkeyState } from '../game/state';
import { paint } from './screen';
import { dim } from './style';

/** How wide a portrait is, in columns. */
export const portraitWidth = 15;

/** Each hat drawn over the portrait's head: two lines, centred. */
const hatArt: Record<string, string[]> = {
  baseball: ['', '__.=====.-'],
  beanie: ['_o_', '(#####)'],
  party: ['/\\', '/__\\'],
  tophat: ['_____', '___|___|___'],
  cowboy: ['_/~\\_', '~~~(_____)~~~'],
  cap: ['-+-', '(___)'],
  crown: ['_ /\\ /\\ _', '\\_W_W_W_/'],
  halo: [".-----.", "'-----'"],
};

/** The monkey under its hat. */
const body = [
  '.-"""""-.',
  '/  o   o  \\',
  '(|   (_)   |)',
  "\\  '-'  /",
  ".'-----'.",
  '/  |   |  \\',
  '(   |   |   )',
  '\\__|___|__/',
];

/** A line centred in the portrait's width. */
function centred(s: string): string {
  const left = Math.floor((portraitWidth - s.length) / 2);
  return (' '.repeat(Math.max(0, left)) + s).padEnd(portraitWidth);
}

/**
 * A monkey's ASCII portrait (Justin, 2026-12-15: "the monkey who is
 * hovered/selected is displayed in ascii art"), wearing its hat in its dye
 * colour, with the hat's name under it. Every portrait is as tall, hat or not.
 */
export function renderPortrait(m: MonkeyState): string[] {
  const hat = hats.find((h) => h.id === m.hat);
  const art = (hat && hatArt[hat.id]) ?? ['', ''];
  const head = art.map((l) => paint(m.hatColor, centred(l)));
  return [...head, ...body.map(centred), '', dim(centred(hat ? hat.name : 'no hat'))];
}
