import { expect, test } from "vitest";
import { avatarChoices, isAvatar } from "./avatar";

test("only stored-format avatars pass", () => {
  expect(isAvatar("voxel-bot/aurora7")).toBe(true);
  expect(isAvatar("voxel-art/a")).toBe(true);
  expect(isAvatar("bottts/x")).toBe(false);
  expect(isAvatar("voxel-bot/../x")).toBe(false);
  expect(isAvatar("voxel-bot/" + "a".repeat(25))).toBe(false);
});

test("choices alternate styles and are valid", () => {
  const choices = avatarChoices(4);
  expect(choices.map((c) => c.split("/")[0])).toEqual(["voxel-art", "voxel-bot", "voxel-art", "voxel-bot"]);
  expect(choices.every(isAvatar)).toBe(true);
});
