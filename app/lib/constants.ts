/** Core group members that have their own filter/sort entry */
export const CORE_PEOPLE = [
  'Zico',
  'Alexis',
  'Cadence',
  'James',
  'Griffin',
  'Rhys',
  'Thomas',
  'Hali',
  'Inspirobot',
  'Everyone',
] as const;

/** Quick-fill suggestions shown when "Other" is selected */
export const OTHER_SUGGESTIONS = ['Hezekiah', 'Jakob'] as const;

/** Selectable people in quote composer and filter dropdown */
export const PEOPLE = [...CORE_PEOPLE, 'Other'] as const;

/** Real people a user account can be linked to for quote attribution & stats */
export const ACCOUNT_MEMBERS = [
  'Zico',
  'Alexis',
  'Cadence',
  'James',
  'Griffin',
  'Rhys',
  'Thomas',
  'Hali',
  'Hezekiah',
  'Jakob',
  'Other',
] as const;

export const TYPES = ['Sus', 'Non Sus', 'Misheard'] as const;

export const YEARS = [2026, 2027, 2028, 2029] as const;

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const CORE_PEOPLE_BY_LOWER = new Map<string, string>(
  CORE_PEOPLE.map((person) => [person.toLowerCase(), person])
);

/** True if the speaker is one of the core selectable members (not Other/custom). */
export function isCorePerson(name: string): boolean {
  return CORE_PEOPLE_BY_LOWER.has(name.trim().toLowerCase());
}

/** True if the speaker falls under the "Other" category (Hezekiah, Jakob, "Other", or any custom name). */
export function isOtherPerson(name: string): boolean {
  const trimmed = name.trim();
  return trimmed !== '' && !isCorePerson(trimmed);
}

/** Maps a stored speaker name to its filter/sort bucket (core member name or "Other"). */
export function getPersonFilterValue(name: string): string {
  const canonical = CORE_PEOPLE_BY_LOWER.get(name.trim().toLowerCase());
  return canonical ?? 'Other';
}

/** Formats a speaker name for display, using "Unknown" when no specific person is provided. */
export function formatSpeakerName(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'other') {
    return 'Unknown';
  }
  return trimmed;
}
