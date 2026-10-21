import { expect, test } from "vitest";
import { fieldProblem } from "./form-feedback";

const valid = { valueMissing: false, typeMismatch: false, tooShort: false, patternMismatch: false };
test("invalid fields get specific branded messages", () => {
  expect(fieldProblem({ ...valid, valueMissing: true }, "Email")).toBe("Enter your email.");
  expect(fieldProblem({ ...valid, typeMismatch: true }, "Email")).toBe("Enter a valid email.");
  expect(fieldProblem({ ...valid, tooShort: true }, "New password", 8)).toBe("Use at least 8 characters for new password.");
  expect(fieldProblem({ ...valid, patternMismatch: true }, "Code")).toBe("Check your code and try again.");
});
