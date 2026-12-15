import { describe, expect, it } from 'vitest';
import { tips } from '../src/game/config';
import { addRoom, noteTips } from '../src/game/logic';
import { deserialize, serialize } from '../src/game/save';
import { createMonkey } from '../src/game/state';
import { renderTip } from '../src/cli/hiring';
import { renderOptions } from '../src/cli/screen';
import { plainText } from '../src/cli/style';
import { startedGame } from './start';

describe('tutorial tips (Justin, 2026-12-15)', () => {
  it('pop up one at a time, once each, when their moment comes', () => {
    const s = startedGame(0);
    s.monkeys.length = 1;
    noteTips(s);
    expect(s.tip).toBe('');
    s.monkeys.push(createMonkey());
    noteTips(s);
    expect(s.tip).toBe('office');
    s.monkeys.push(createMonkey());
    noteTips(s);
    expect(s.tip).toBe('office'); // one at a time: the next waits until this one is closed
    s.tip = '';
    noteTips(s);
    expect(s.tip).toBe('monkeys');
    s.tip = '';
    noteTips(s);
    expect(s.tip).toBe(''); // each shows once
    expect(s.tipsSeen).toEqual(['office', 'monkeys']);
    const back = deserialize(serialize(s));
    expect(back.tipsSeen).toEqual(['office', 'monkeys']);
  });

  it('can be switched off in the options', () => {
    const s = startedGame(0);
    s.settings.tips = false;
    s.monkeys.push(createMonkey(), createMonkey());
    noteTips(s);
    expect(s.tip).toBe('');
    expect(plainText(renderOptions(s))).toContain('[7] Tips');
  });

  it('explain the office map, including moving rooms, doors and hallways', () => {
    const office = tips.find((t) => t.id === 'office')!;
    const box = plainText(renderTip(office.title, office.text, 'Office').join('\n'));
    expect(box).toContain('Your office');
    expect(box).toContain('move a room [m]');
    expect(box).toContain('doors [d]');
    expect(box).toContain('hallways [h]');
    expect(box).toContain('[enter] go to Office');
    for (const row of box.split('\n')) expect(row.length).toBeLessThanOrEqual(76);
  });

  it('tell about a department the first time it can be built', () => {
    const s = startedGame(0);
    s.tipsSeen = ['office', 'monkeys'];
    s.researched.push('dept-hr');
    noteTips(s);
    expect(s.tip).toBe('hr');
    s.tip = '';
    addRoom(s, 'hr', '', 3, 3);
    noteTips(s);
    expect(s.tip).toBe('');
  });
});
