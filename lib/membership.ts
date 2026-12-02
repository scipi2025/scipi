// SCIPI membership status of a platform user (set manually by an admin)

export const MEMBER_TYPES = [
  { value: 'membru_activ', ro: 'Membru activ', en: 'Active member' },
  { value: 'membru_asociat', ro: 'Membru asociat', en: 'Associate member' },
] as const;

export type MemberType = (typeof MEMBER_TYPES)[number]['value'];
export const memberTypeValues = MEMBER_TYPES.map((t) => t.value) as [MemberType, ...MemberType[]];

export function memberTypeLabel(value: string | null | undefined, language: 'ro' | 'en') {
  const type = MEMBER_TYPES.find((t) => t.value === value);
  return type ? type[language] : language === 'en' ? 'Member' : 'Membru';
}

export type MembershipState = 'active' | 'expired' | 'none';

/** "active" until the end of the memberUntil day; no date means no expiry. */
export function membershipState(
  user: { isMember: boolean; memberUntil: Date | string | null },
  now = new Date()
): MembershipState {
  if (!user.isMember) return 'none';
  if (!user.memberUntil) return 'active';
  const until = new Date(user.memberUntil);
  until.setHours(23, 59, 59, 999);
  return until >= now ? 'active' : 'expired';
}
