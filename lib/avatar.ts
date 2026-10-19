// Profile pictures are DiceBear voxel avatars (D-196), stored as "style/seed" and drawn by /avatar/<style>/<seed>.
export const AVATAR_STYLES = ["voxel-art", "voxel-bot"] as const;
const AVATAR = /^voxel-(art|bot)\/[a-z0-9]{1,24}$/; // same check as the profiles.avatar column

export const isAvatar = (value: unknown): value is string => typeof value === "string" && AVATAR.test(value);
export const avatarSrc = (avatar: string) => `/avatar/${avatar}`;

/** `count` fresh choices, alternating the two styles. */
export function avatarChoices(count: number, random = Math.random) {
  return Array.from({ length: count }, (_, i) => `${AVATAR_STYLES[i % 2]}/${random().toString(36).slice(2, 10) || "pandora"}`);
}
