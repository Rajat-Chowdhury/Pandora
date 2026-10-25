import {expect,test} from "vitest";
import {undoToastOptions} from "./undo-toast";

test("Undo bars use the same lifetime as their toast and mark fixed deletion deadlines",()=>{
  for(const [duration,fixed] of [[10_000,false],[2_000,true]] as const){
    const options=undoToastOptions(duration,fixed);
    expect(options.style).toHaveProperty("--undo-duration",`${options.duration}ms`);
    expect(options.className.includes("undo-toast-fixed")).toBe(fixed);
  }
  expect(undoToastOptions().duration).toBe(10_000);
});
