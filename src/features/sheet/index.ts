export { LibraryPage as SheetLibrary } from "./library/LibraryPage";
/** The player brings in the score renderer, so it loads only when a piece is opened. */
export const loadSheetPlayer = () => import("./player/PlayerPage").then((m) => ({ Component: m.PlayerPage }));
