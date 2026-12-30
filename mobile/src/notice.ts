import type { Trouble } from "./keeper.ts";

const SAYS: Record<Exclude<Trouble, null>, string> = {
  saving: "Strings couldn’t save that. Your phone may be out of space. Don’t close Strings yet. Make some room, then come back here and it’ll try again.",
  erasing: "Strings couldn’t delete everything. Try again, or delete the app, which removes it all.",
};

/** Losing someone's words quietly would be the worst thing this app could do. */
export function tell(trouble: Trouble): void {
  let box = document.getElementById("phone-notice");
  if (!trouble) return box?.remove();
  if (!box) {
    box = Object.assign(document.createElement("p"), { id: "phone-notice" });
    box.setAttribute("role", "alert");
    document.body.append(box);
  }
  box.textContent = SAYS[trouble];
}
