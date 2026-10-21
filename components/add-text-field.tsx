import type { ComponentProps } from "react";

/** Shared field for the workspace composer and the local landing walkthrough. */
export function AddTextField(props: ComponentProps<"textarea">) {
  return <textarea rows={1} spellCheck={false} data-slot="composer"
    className="field-sizing-content order-first max-h-40 min-h-10 w-full min-w-0 basis-full sm:order-none sm:w-auto sm:flex-1 sm:basis-auto resize-none bg-transparent px-1 py-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground disabled:opacity-60"
    {...props} />;
}
