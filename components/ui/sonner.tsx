"use client"

import { Toaster as Sonner, useSonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useEffect } from "react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { toasts } = useSonner();
  const timed = toasts.some(toast => toast.toasterId === props.id && toast.className?.split(/\s+/).includes("undo-toast"));
  useEffect(() => {
    const update = () => document.documentElement.toggleAttribute("data-toast-hidden", document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => { document.removeEventListener("visibilitychange", update); document.documentElement.removeAttribute("data-toast-hidden"); };
  }, []);
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--surface-glass)",
          "--normal-text": "var(--foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--notification-radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        style: { backdropFilter: "var(--surface-glass-filter)", WebkitBackdropFilter: "var(--surface-glass-filter)" },
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
      expand={timed || props.expand}
    />
  )
}

export { Toaster }
