import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import ImageModal from "./ImageModal";

/** @type {import("../store/types").MediaItem} */
const baseItem = {
    kind: "upload",
    description: "Booth photo",
    source: "",
    platform: "",
    credit: "",
    media_id: "phOtO1",
    media_ext: ".jpg",
    urlOrig: "https://cdn.example/phOtO1.jpg",
    urlWebp: "https://cdn.example/phOtO1_p.webp",
};

const renderWithCredit = (credit) =>
    render(<ImageModal items={[{ ...baseItem, credit }]} selectedIndex={0} onClose={vi.fn()} />);

describe("ImageModal", () => {
    beforeEach(() => {
        // The modal HEADs the original to show its file size; keep it off the network.
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.resolve({ headers: { get: () => null } })),
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("shows a credit that is a URL as a link to it, labelled with the URL itself", () => {
        renderWithCredit("https://www.example.com/artists/doki/");

        const link = screen.getByRole("link", { name: "www.example.com/artists/doki" });
        expect(link).toHaveAttribute("href", "https://www.example.com/artists/doki/");
        expect(link).toHaveAttribute("target", "_blank");
        expect(screen.getByText("Credit").nextSibling).toContainElement(link);
    });

    it("links a bare www. credit as https", () => {
        renderWithCredit("www.example.com/artists/doki");

        expect(screen.getByRole("link", { name: "www.example.com/artists/doki" })).toHaveAttribute(
            "href",
            "https://www.example.com/artists/doki",
        );
    });

    it("keeps the full credit url in the title", () => {
        const credit = "https://twitter.com/a_very_long_artist_handle/status/1234567890123456789";
        renderWithCredit(credit);

        const link = screen.getByRole("link", {
            name: "twitter.com/a_very_long_artist_handle/status/1234567890123456789",
        });
        expect(link).toHaveAttribute("title", credit);
    });

    it("shows a credit that is not a URL as plain text", () => {
        renderWithCredit("@someartist");

        expect(screen.queryByRole("link")).not.toBeInTheDocument();
        expect(screen.getByText("Credit").nextSibling).toHaveTextContent("@someartist");
    });

    it("shows no counter or arrows for a single image", () => {
        renderWithCredit("");
        expect(screen.queryByText("1 / 1")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /media/ })).not.toBeInTheDocument();
    });

    it("moves through several items with its buttons and the arrow keys, stopping at either end", () => {
        const onNavigate = vi.fn();
        const items = [baseItem, { ...baseItem, media_id: "clip", media_ext: ".mp4", description: "Clip" }];
        render(<ImageModal items={items} selectedIndex={0} onClose={vi.fn()} onNavigate={onNavigate} />);

        expect(screen.getByText("1 / 2")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Previous media" })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Next media" }));
        fireEvent.keyDown(document.body, { key: "ArrowRight" });
        fireEvent.keyDown(document.body, { key: "ArrowLeft" });
        expect(onNavigate.mock.calls).toEqual([[1], [1]]);
    });

    it("closes with Escape, or a click around the image but not on it or its details", () => {
        const onClose = vi.fn();
        render(<ImageModal items={[baseItem]} selectedIndex={0} onClose={onClose} />);

        fireEvent.click(screen.getByRole("img"));
        fireEvent.click(screen.getByRole("heading"));
        expect(onClose).not.toHaveBeenCalled();
        fireEvent.click(screen.getByTestId("image-area"));
        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(2);
    });
});
