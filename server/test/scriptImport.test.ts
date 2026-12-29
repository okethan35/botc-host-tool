import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScriptFile } from 'shared';
import { ROLE_CATALOG } from '../src/scripts/role-catalog';

const catalog = ROLE_CATALOG.map((r) => ({ id: `id:${r.name}`, name: r.name, abilityText: r.abilityText }));

test('reads every id style the script tools export', () => {
  const result = parseScriptFile(
    [
      { id: '_meta', name: 'My Script', author: 'Someone' },
      'washerwoman',
      { id: 'fang_gu' },
      'lilmonsta',
      'al-hadikhia',
      'boomdandy',
      'chef',
      'chef',
    ],
    catalog,
  );
  assert.equal(result.name, 'My Script');
  assert.deepEqual(result.catalogRoleIds, [
    'id:Washerwoman',
    'id:Fang Gu',
    'id:Lil’ Monsta',
    'id:Al-Hadikhia',
    'id:Boomdandy',
    'id:Chef',
  ]);
  assert.deepEqual(result.skipped, []);
});

test('keeps homebrew characters and reports what it cannot deal', () => {
  const result = parseScriptFile(
    [
      'imp',
      'angel',
      { id: 'gunslinger', name: 'Gunslinger', team: 'traveller', ability: 'Bang.' },
      {
        id: 'elf',
        name: 'Elf',
        team: 'outsider',
        ability: 'You make toys. [+1 Outsider]',
        image: ['https://example.com/elf.png', 'https://example.com/elf_evil.png'],
        firstNight: 12.4,
        otherNight: 0,
        firstNightReminder: 'Wake the Elf.',
      },
      { id: 'grinch', name: 'Grinch', team: 'demon', ability: 'Steals.', image: 'javascript:alert(1)' },
      null,
    ],
    catalog,
  );
  assert.deepEqual(result.skipped, ['angel', 'Gunslinger', 'unnamed entry']);
  assert.deepEqual(result.homebrew.map((r) => [r.name, r.iconUrl, r.firstNightOrder, r.otherNightOrder]), [
    ['Elf', 'https://example.com/elf.png', 12, null],
    ['Grinch', null, null, null],
  ]);
  assert.equal(result.homebrew[0]?.setupEffect?.type, 'countDelta');
});

test('homebrew that reuses an official name keeps its own ability', () => {
  const chef = catalog.find((r) => r.name === 'Chef')!;
  const result = parseScriptFile(
    [
      { id: 'knight_xmas', name: 'Knight', team: 'townsfolk', ability: 'You ride a reindeer.' },
      { id: 'export_chef', name: 'Chef', team: 'townsfolk', ability: chef.abilityText },
      { id: 'imp', name: 'Imp', team: 'demon', ability: 'Reworded official text.' },
    ],
    catalog,
  );
  assert.deepEqual(result.homebrew.map((r) => [r.name, r.abilityText]), [['Knight', 'You ride a reindeer.']]);
  assert.deepEqual(result.catalogRoleIds, ['id:Chef', 'id:Imp']);
});

test('rejects files that are not scripts', () => {
  assert.throws(() => parseScriptFile({ hello: 'world' }, catalog), /not a script file/);
});
