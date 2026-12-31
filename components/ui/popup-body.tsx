import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Keep headers and action rows outside this scrolling, softly faded body. The fade lifts on keyboard focus, or it would cut the outline. */
export function PopupBody({ className, ...props }: ComponentProps<"div">) {
  return <div data-popup-body tabIndex={0} className={cn("min-h-0 flex-1 last:rounded-b-[inherit] overflow-y-auto overscroll-contain scroll-py-6 px-6 py-6 [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)] focus-visible:[mask-image:none] focus-visible:outline focus-visible:outline-offset-[-2px] focus-visible:outline-ink", className)} {...props} />;
}
