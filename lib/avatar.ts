// Stored as style/seed; Gaze is the only supported portrait collection.
const AVATAR = /^gaze\/[a-z0-9]{1,24}$/;

export const isAvatar = (value: unknown): value is string => typeof value === "string" && AVATAR.test(value);
export const avatarSrc = (avatar: string) => `/avatar/${avatar}`;

/** A stable collection: revisiting Profile never shuffles away a choice. */
export function avatarChoices() {
  return ["sprout", "comet", "pebble", "clover", "orbit", "petal", "mango", "ripple", "moss", "dune", "cloud", "coral", "poppy", "moon", "fern", "bloom"].map(seed => `gaze/${seed}`);
}
