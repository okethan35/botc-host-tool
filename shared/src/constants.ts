/** Excludes 0/O and 1/I so codes are unambiguous read aloud. */
export const JOIN_CODE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 5;

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;

/** Official scripts, seeded as read-only presets. Custom scripts get cuid ids. */
export const TROUBLE_BREWING_SCRIPT_ID = 'trouble-brewing';
export const BAD_MOON_RISING_SCRIPT_ID = 'bad-moon-rising';
export const SECTS_AND_VIOLETS_SCRIPT_ID = 'sects-and-violets';

/** Length of the shareable code issued for a saved custom script. */
export const SCRIPT_CODE_LENGTH = 6;

export const SESSION_TOKEN_LENGTH = 24;

export const MAX_DISPLAY_NAME_LENGTH = 40;
