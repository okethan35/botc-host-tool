import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nominationOnBlock, voteBlockReason, voteCountingOrder, votesNeededFor } from 'shared';
import type { Nomination } from 'shared';
import { lowerHand, raiseHand } from '../src/services/voting';
import type { RuntimePlayer } from '../src/state/types';

const player = (id: string, over: Partial<RuntimePlayer> = {}) =>
  ({ id, alive: true, ghostVoteUsed: false, butlerMasterId: null, ...over }) as RuntimePlayer;

const closed = (id: string, votes: number, votesNeeded = 4): Nomination => ({
  id,
  dayNumber: 1,
  nominatorId: null,
  nomineeId: id,
  status: 'closed',
  voterIds: Array.from({ length: votes }, (_, i) => `v${i}`),
  ghostVoterIds: [],
  votesNeeded,
});

test('threshold is half the living players, rounded up', () => {
  assert.deepEqual([0, 1, 6, 7].map(votesNeededFor), [1, 1, 3, 4]);
});

test('dead players can vote until their one vote is spent', () => {
  assert.equal(voteBlockReason(player('a', { alive: false }), []), null);
  assert.equal(voteBlockReason(player('a', { alive: false, ghostVoteUsed: true }), []), 'ghostVoteUsed');
});

test('a living Butler waits for their master; a dead one does not', () => {
  const butler = player('b', { butlerMasterId: 'm' });
  assert.equal(voteBlockReason(butler, []), 'butlerWaiting');
  assert.equal(voteBlockReason(butler, ['m']), null);
  assert.equal(voteBlockReason({ ...butler, alive: false }, []), null);
});

test("lowering the master's hand lowers the Butler's, down a chain, and nobody else's", () => {
  const roster = [player('m'), player('b', { butlerMasterId: 'm' }), player('c', { butlerMasterId: 'b' }), player('x')];
  let hands = { voterIds: [] as string[], ghostVoterIds: [] as string[] };
  for (const p of roster) hands = raiseHand(hands, p);
  assert.deepEqual(lowerHand(hands, 'm', roster).voterIds, ['x']);
});

test('only votes cast while dead are marked as dead votes', () => {
  const hands = raiseHand({ voterIds: [], ghostVoterIds: [] }, player('d', { alive: false }));
  assert.deepEqual(raiseHand(hands, player('a')), { voterIds: ['d', 'a'], ghostVoterIds: ['d'] });
});

test('highest passing vote is on the block; ties and misses are not', () => {
  assert.equal(nominationOnBlock([closed('a', 3)], 1), null);
  assert.equal(nominationOnBlock([closed('a', 4), closed('b', 5)], 1)?.id, 'b');
  assert.equal(nominationOnBlock([closed('a', 5), closed('b', 5), closed('c', 4)], 1), null);
  assert.equal(nominationOnBlock([closed('a', 5)], 2), null);
});

test('counting runs clockwise and ends on the nominee', () => {
  const seats = ['a', 'b', 'c', 'd'].map((id, seatPosition) => ({ id, seatPosition }));
  assert.deepEqual(voteCountingOrder(seats, 'b').map((p) => p.id), ['c', 'd', 'a', 'b']);
});
