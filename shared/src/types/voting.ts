/** A nomination and its vote, exactly as every player at the table sees it. */
export interface Nomination {
  id: string;
  /** Day N follows night N. */
  dayNumber: number;
  /** Null when the host didn't record who nominated. */
  nominatorId: string | null;
  nomineeId: string;
  status: 'open' | 'closed';
  /** Everyone with a hand up (or who had one up when the vote closed). */
  voterIds: string[];
  /** The subset of voterIds spending their one dead vote. */
  ghostVoterIds: string[];
  /** Half the living players, rounded up. Live while open, frozen on close. */
  votesNeeded: number;
}
