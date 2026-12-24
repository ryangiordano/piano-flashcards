// @vitest-environment node
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addSheet, deleteSheet, getSheet, listSheets, MAX_BYTES, nameOf, updateSheet, validSettings } from "./store";

const file = (name: string, text = "<score-partwise/>") => Object.assign(new Blob([text]), { name });

beforeEach(async () => {
  for (const s of await listSheets()) await deleteSheet(s.id);
});

describe("sheet library", () => {
  it("saves a file and reads it back", async () => {
    const meta = await addSheet(file("Für Elise.mxl", "abc"));
    expect(meta.name).toBe("Für Elise");
    const got = await getSheet(meta.id);
    expect(new TextDecoder().decode(got!.data)).toBe("abc");
    expect(got!.meta.settings).toEqual({ rate: 1, loop: null, muted: [], countIn: true, guide: false, view: "score", staff: false });
  });

  it("lists the most recently opened first", async () => {
    const a = await addSheet(file("a.xml"), 1);
    const b = await addSheet(file("b.xml"), 2);
    await updateSheet(a.id, { openedAt: 3 });
    expect((await listSheets()).map((s) => s.id)).toEqual([a.id, b.id]);
  });

  it("saves settings", async () => {
    const a = await addSheet(file("a.xml"));
    await updateSheet(a.id, { settings: { rate: 0.5, loop: { from: 2, to: 4 }, muted: [1], countIn: false, guide: true, view: "falling", staff: true } });
    expect((await getSheet(a.id))!.meta.settings).toEqual({ rate: 0.5, loop: { from: 2, to: 4 }, muted: [1], countIn: false, guide: true, view: "falling", staff: true });
  });

  it("deletes the file with its entry", async () => {
    const a = await addSheet(file("a.xml"));
    await deleteSheet(a.id);
    expect(await getSheet(a.id)).toBeNull();
    expect(await listSheets()).toEqual([]);
  });

  it("refuses files that aren't MusicXML", async () => {
    await expect(addSheet(file("song.pdf"))).rejects.toThrow(/MusicXML/);
  });

  it("refuses files over the size limit", async () => {
    const big = Object.assign(new Blob([new Uint8Array(MAX_BYTES + 1)]), { name: "big.mxl" });
    await expect(addSheet(big)).rejects.toThrow(/limit/);
  });
});

describe("validSettings", () => {
  it("keeps good fields and defaults bad ones", () => {
    expect(validSettings({ rate: 9, loop: { from: 5, to: 2 }, muted: [1, -1, "x"], countIn: "yes" })).toEqual({
      rate: 1.5,
      loop: { from: 2, to: 5 },
      muted: [1],
      countIn: true,
      guide: false,
      view: "score",
      staff: false,
    });
    expect(validSettings(null)).toEqual({ rate: 1, loop: null, muted: [], countIn: true, guide: false, view: "score", staff: false });
  });
});

describe("nameOf", () => {
  it("drops the extension", () => {
    expect(nameOf("Song.musicxml")).toBe("Song");
    expect(nameOf(".mxl")).toBe("Untitled");
  });
});
