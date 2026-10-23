import { expect, test } from "vitest";
import { avatarChoices, isAvatar } from "./avatar";

test("only stored-format avatars pass", () => {
  expect(isAvatar("voxel-bot/aurora7")).toBe(false);
  expect(isAvatar("voxel-art/a")).toBe(false);
  expect(isAvatar("gaze/sprout")).toBe(true);
  expect(isAvatar("bottts/x")).toBe(false);
  expect(isAvatar("gaze/../x")).toBe(false);
  expect(isAvatar("gaze/" + "a".repeat(25))).toBe(false);
});

test("sixteen stable unique Gaze choices are valid", () => {
  const choices = avatarChoices();
  expect(choices).toHaveLength(16);
  expect(new Set(choices).size).toBe(16);
  expect(avatarChoices()).toEqual(choices);
  expect(choices.every(c => c.startsWith("gaze/"))).toBe(true);
  expect(choices.every(isAvatar)).toBe(true);
});
