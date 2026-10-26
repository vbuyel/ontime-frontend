// React 18 types predate the HTML popover attributes; React passes lowercase unknown attributes through.
import "react";

declare module "react" {
  interface HTMLAttributes<T> {
    popover?: "auto" | "manual";
    popovertarget?: string;
  }
}
