import { Layers, Library } from "lucide-react";
import type { ReactNode } from "react";
import { Rail, RailDivider, RailLink } from "../sidebar";

/** The page frame the flashcards use: the left rail (with this page's tools after the page links) and a main area. */
export function Shell({ title, tools, children, onPointerDownCapture }: { title: string; tools?: ReactNode; children: ReactNode; onPointerDownCapture?: () => void }) {
  return (
    <div className="app" onPointerDownCapture={onPointerDownCapture}>
      <Rail title={title}>
        <RailDivider />
        <RailLink to="/" icon={<Layers size={22} />} label="Flashcards" />
        <RailLink to="/sheets" icon={<Library size={22} />} label="Library" />
        {tools && (
          <>
            <RailDivider />
            {tools}
          </>
        )}
      </Rail>
      <main>{children}</main>
    </div>
  );
}
