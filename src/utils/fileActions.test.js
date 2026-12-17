import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyImage, downloadFile } from "./fileActions";

describe("downloadFile", () => {
    /** The links the browser was told to follow, as [address, file name]. */
    let downloads;

    beforeEach(() => {
        downloads = [];
        vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
            downloads.push([this.href, this.download]);
        });
        URL.createObjectURL = vi.fn(() => "blob:the-file");
        URL.revokeObjectURL = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("saves the fetched file", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["x"]) }));

        await downloadFile("https://cdn.test/a.png", "My Image.png");

        expect(fetch).toHaveBeenCalledWith("https://cdn.test/a.png");
        expect(downloads).toEqual([["blob:the-file", "My Image.png"]]);
    });

    it.each([
        ["the request fails", () => Promise.reject(new TypeError("Failed to fetch"))],
        ["the file isn't there", () => Promise.resolve({ ok: false, status: 404 })],
    ])("leaves the download to the browser when %s", async (_case, respond) => {
        vi.stubGlobal("fetch", vi.fn(respond));

        await downloadFile("https://cdn.test/a.png", "My Image.png");

        expect(downloads).toEqual([["https://cdn.test/a.png?download=true&name=My%20Image.png", "My Image.png"]]);
    });
});

describe("copyImage", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("puts a PNG on the clipboard as it is", async () => {
        const png = new Blob(["x"], { type: "image/png" });
        const write = vi.fn();
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ blob: async () => png }));
        vi.stubGlobal("navigator", { clipboard: { write } });
        vi.stubGlobal(
            "ClipboardItem",
            class {
                constructor(items) {
                    this.items = items;
                }
            },
        );

        await copyImage("https://cdn.test/a.png");

        expect(write).toHaveBeenCalledTimes(1);
        expect(write.mock.calls[0][0][0].items).toEqual({ "image/png": png });
    });
});
