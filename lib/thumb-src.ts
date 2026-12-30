/** Public address of a stored thumbnail. */
export const THUMBS_URL = process.env.NEXT_PUBLIC_THUMBS_URL ?? "";
export const thumbSrc = (path: string) => `${THUMBS_URL}/${path}`;
