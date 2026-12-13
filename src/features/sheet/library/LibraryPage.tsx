import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ACCEPT, addSheet, deleteSheet, listSheets, type SheetMeta } from "./store";
import "./library.css";

function sizeLabel(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function whenLabel(ms: number): string {
  if (!ms) return "";
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function LibraryPage() {
  const [sheets, setSheets] = useState<SheetMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const refresh = () =>
    listSheets().then(setSheets, (e: Error) => {
      setSheets([]);
      setError(e.message);
    });
  useEffect(() => {
    void refresh();
  }, []);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const meta = await addSheet(file);
      navigate(`/sheets/${meta.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async (id: string) => {
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    setConfirming(null);
    await deleteSheet(id).catch((e: Error) => setError(e.message));
    void refresh();
  };

  return (
    <div className="sheet-page">
      <header className="sheet-bar">
        <Link className="back" to="/">
          ‹ Flashcards
        </Link>
        <h1>Sheet music</h1>
        <span />
      </header>

      <main className="library">
        <button className="add" onClick={() => input.current?.click()}>
          <span className="plus">＋</span>
          <span>
            <strong>Add sheet music</strong>
            <small>MusicXML from MuseScore (.mxl or .musicxml). Saved on this device.</small>
          </span>
        </button>
        <input ref={input} type="file" accept={ACCEPT} hidden onChange={onFile} />
        {error && <div className="sheet-error inline">{error}</div>}

        {sheets && sheets.length === 0 && !error && <p className="empty">Nothing here yet. In MuseScore, export a score as MusicXML and add it here.</p>}

        <ul className="sheets">
          {sheets?.map((s) => (
            <li key={s.id}>
              <Link className="open" to={`/sheets/${s.id}`}>
                <strong>{s.name}</strong>
                <small>
                  {sizeLabel(s.bytes)} · opened {whenLabel(s.openedAt)}
                  {s.settings.loop ? " · loop saved" : ""}
                </small>
              </Link>
              <button className={`delete ${confirming === s.id ? "confirm" : ""}`} onClick={() => remove(s.id)} onBlur={() => setConfirming(null)}>
                {confirming === s.id ? "Delete?" : "🗑"}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
