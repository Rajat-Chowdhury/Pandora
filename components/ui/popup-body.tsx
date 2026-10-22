import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Keep headers and action rows outside this scrolling, softly faded body. */
export function PopupBody({ className, style, ...props }: ComponentProps<"div">) {
  return <div data-popup-body tabIndex={0} className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-6 px-6 py-6 focus-visible:outline focus-visible:outline-offset-[-2px] focus-visible:outline-ring", className)} style={{ maskImage: "linear-gradient(to bottom, transparent, black 20px, black calc(100% - 20px), transparent)", ...style }} {...props} />;
}
