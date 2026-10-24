"use client";
import { refreshWorkspace } from "@/lib/tab-sync";

import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import {useResourceActions} from "@/components/offline-sync";
import { Button } from "@/components/ui/button";

/** The heart on a saved link's card (D-211): outlined, filled when it's a favourite. Flips at once, reverts if saving fails. */
export function FavoriteButton({ itemId, title, favorite = false }: { itemId: string; title: string; favorite?: boolean }) {
  const {setFavorite}=useResourceActions();
  const router = useRouter();
  const [on, setOn] = useOptimistic(favorite);
  const [,start]=useTransition();
  const toggle = () => start(async () => {
    const next = !on;
    setOn(next);
    const res = await setFavorite(itemId, next).catch(() => ({ error: "Couldn't reach Pandora. Try again." }));
    if ("error" in res) {
      toast.error(res.error);
    } else refreshWorkspace(router); // the Favourites filter and its count follow
  });
  return <FavoriteToggle title={title} on={on} onToggle={toggle} />;
}

/** Local, controlled heart; persistence stays in FavoriteButton. */
export function FavoriteToggle({ title, on, onToggle, disabled = false }: { title: string; on: boolean; onToggle: () => void; disabled?: boolean }) {
  return <Button variant="ghost" size="icon" className="size-8" data-favorite-toggle disabled={disabled} aria-pressed={on} aria-label={on ? `Remove “${title}” from favourites` : `Add “${title}” to favourites`} title={on ? "Remove from favourites" : "Add to favourites"} onClick={onToggle}>
    <Heart aria-hidden className={on ? "size-4 fill-[var(--workspace-pink)] text-[var(--workspace-pink)]" : "size-4"} />
  </Button>;
}
