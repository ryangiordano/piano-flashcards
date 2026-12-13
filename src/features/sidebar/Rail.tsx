import { ChevronLeft, Menu } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";
import "./sidebar.css";

/** The left rail the flashcards use, as parts other pages can fill: same look, same expand-for-labels behavior. */
export function Rail({ title, children }: { title: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <nav className={`rail ${open ? "open" : ""}`}>
      <button className="item" onClick={() => setOpen(!open)} aria-label="Toggle menu">
        <span className="ico">{open ? <ChevronLeft size={22} /> : <Menu size={22} />}</span>
        <span className="lbl title">{title}</span>
      </button>
      {children}
    </nav>
  );
}

interface ItemProps {
  icon: ReactNode;
  label: string;
  /** Shown filled, like the flashcards' toggles that are on. */
  active?: boolean;
  /** The one main action on a page, in the accent colour. */
  primary?: boolean;
  /** A small extra drawn over the item, such as a live dot. */
  badge?: ReactNode;
  /** Extra class on the icon slot, for icons that aren't a plain 22px glyph (the clef drawings). */
  iconClassName?: string;
}

/** `ref` and any other button props (a popover trigger needs them) pass straight through. */
export function RailButton({ icon, label, active, primary, badge, iconClassName = "", className = "", ...rest }: ItemProps & Omit<ComponentProps<"button">, "children">) {
  return (
    <button className={`item ${active ? "active" : ""} ${primary ? "go" : ""} ${className}`} aria-label={label} {...rest}>
      <span className={`ico ${iconClassName}`}>{icon}</span>
      <span className="lbl">{label}</span>
      {badge}
    </button>
  );
}

export function RailLink({ icon, label, to }: Pick<ItemProps, "icon" | "label"> & { to: string }) {
  return (
    <Link className="item" to={to} aria-label={label}>
      <span className="ico">{icon}</span>
      <span className="lbl">{label}</span>
    </Link>
  );
}

export const RailDivider = () => <div className="divider" />;
export const RailSpacer = () => <div className="spacer" />;
