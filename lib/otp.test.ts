import { describe, expect, it } from "vitest";
import { fillDigits } from "./otp";

const empty = () => Array(6).fill("");

describe("fillDigits", () => {
  it("types one digit and moves on", () => expect(fillDigits(empty(), 0, "5")).toEqual({ digits: ["5", "", "", "", "", ""], focus: 1 }));
  it("pastes a full code into any box, in order", () =>
    expect(fillDigits(empty(), 3, "123456")).toEqual({ digits: ["1", "2", "3", "4", "5", "6"], focus: 5 }));
  it("drops spaces and dashes from a pasted code", () => expect(fillDigits(empty(), 0, " 123-456 ").digits.join("")).toBe("123456"));
  it("fills a partial paste from the current box", () =>
    expect(fillDigits(["5", "4", "", "", "", ""], 2, "98")).toEqual({ digits: ["5", "4", "9", "8", "", ""], focus: 4 }));
  it("ignores letters and never writes past the end", () =>
    expect(fillDigits(empty(), 4, "a1b2c3").digits).toEqual(["", "", "", "", "1", "2"]));
});
