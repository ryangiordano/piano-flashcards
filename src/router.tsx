import { createHashRouter } from "react-router";
import { Flashcards } from "./pages/Flashcards";
import { loadSheetPlayer, SheetLibrary } from "./features/sheet";

/**
 * Hash routes (`#/sheets`) because the app is served as static files from GitHub Pages,
 * which has no server rewrite to send `/sheets` back to index.html.
 */
export const routes = [
  { path: "/", element: <Flashcards /> },
  { path: "/sheets", element: <SheetLibrary /> },
  { path: "/sheets/:id", lazy: loadSheetPlayer },
];

export const router = createHashRouter(routes);
