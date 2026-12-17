import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AppTheme from "../components/AppTheme";
import View from "./View";
import { useAppStore } from "../store/store";
import { lightTheme } from "../theme";

beforeEach(() => {
    useAppStore.setState({ selectedCityKey: null });
});

const media = [
    {
        index: 1,
        kind: "upload",
        description: "Booth photo",
        source: "",
        platform: "",
        credit: "@someartist",
        media_id: "phOtO1",
        media_ext: ".jpg",
        urlOrig: "https://cdn.example/phOtO1.jpg",
        urlWebp: "https://cdn.example/phOtO1_p.webp",
        urlThumb: "https://cdn.example/phOtO1_t.webp",
    },
    {
        index: 0,
        kind: "link",
        description: "Panel VOD",
        source: "https://www.youtube.com/watch?v=abc",
        platform: "YouTube",
        credit: "",
        media_id: "",
        media_ext: "",
        urlOrig: null,
        urlWebp: null,
        urlThumb: null,
    },
    {
        index: 2,
        kind: "link",
        description: "Clip",
        source: "https://www.twitch.tv/videos/1",
        platform: "Twitch",
        credit: "@clipper",
        media_id: "",
        media_ext: "",
        urlOrig: null,
        urlWebp: null,
        urlThumb: null,
    },
    {
        index: 3,
        kind: "link",
        description: "Thread",
        source: "https://twitter.com/dokibird/status/2",
        platform: "Twitter",
        credit: "https://www.example.com/artists/doki/",
        media_id: "",
        media_ext: "",
        urlOrig: null,
        urlWebp: null,
        urlThumb: null,
    },
];

const event = {
    event_id: "2026-dokomi",
    date: "5/30/2026",
    dateValue: new Date(2026, 4, 30).getTime(),
    event_name: "Dokomi 2026",
    eventTypes: ["Convention", "Meet & Greet"],
    place: "CCD Congress Center",
    city: "Düsseldorf",
    country: "Germany",
    latitude: 51.2559613,
    longitude: 6.7417614,
    image_id: "abc",
    image_ext: ".webp",
    image_source: "https://x.com/dokibird/status/1",
    urlOrig: "https://cdn.example/abc.webp",
    urlWebp: "https://cdn.example/abc_p.webp",
    urlThumb: "https://cdn.example/abc_t.webp",
    media,
};

const bare = { ...event, event_id: "2026-bare", event_name: "Bare Event", media: [], urlOrig: null, urlWebp: null };

const note = {
    ...bare,
    event_id: "2026-note",
    media: [{ ...media[1], description: "Lost VOD", source: "ask the venue", platform: "" }],
};

const renderView = (eventId) =>
    render(
        <MemoryRouter initialEntries={[`/view/${eventId}`]}>
            <Routes>
                <Route path="/view/:event_id" element={<View data={[event, bare, note]} />} />
                <Route path="/" element={<div>map page</div>} />
            </Routes>
        </MemoryRouter>,
        { wrapper: AppTheme },
    );

describe("View", () => {
    it("shows the event's details", () => {
        renderView("2026-dokomi");
        expect(screen.getByRole("heading", { name: "Dokomi 2026" })).toBeInTheDocument();
        const value = (label) => screen.getByText(label).nextSibling;
        expect(value("Date")).toHaveTextContent("May 30, 2026");
        expect(value("Type")).toHaveTextContent("Convention, Meet & Greet");
        expect(value("Venue")).toHaveTextContent("CCD Congress Center");
        expect(value("Location")).toHaveTextContent("Düsseldorf, Germany");
        expect(value("Coordinates")).toHaveTextContent("51.2560, 6.7418");
    });

    it("links to the edit form", () => {
        renderView("2026-dokomi");
        expect(screen.getByRole("link", { name: /Suggest Edit/ })).toHaveAttribute("href", "/edit/2026-dokomi");
    });

    it("lists uploaded media and links separately", () => {
        renderView("2026-dokomi");
        expect(screen.getByRole("button", { name: "View Booth photo" })).toBeInTheDocument();
        const link = screen.getByRole("link", { name: /Panel VOD/ });
        expect(link).toHaveAttribute("href", "https://www.youtube.com/watch?v=abc");
        expect(link).toHaveTextContent("YouTube");
    });

    it("credits a link when it has one, and leaves uncredited links alone", () => {
        renderView("2026-dokomi");
        expect(screen.getByRole("link", { name: /Clip/ })).toHaveTextContent("by @clipper");
        expect(screen.getByRole("link", { name: /Panel VOD/ })).not.toHaveTextContent("by");
    });

    it("strips the scheme off a credit that is a URL, since the card is already a link", () => {
        renderView("2026-dokomi");
        const credit = screen.getByText("by example.com/artists/doki");
        expect(credit).toHaveAttribute("title", "https://www.example.com/artists/doki/");
        expect(credit.querySelector("a")).toBeNull();
    });

    it("colours each link's platform", () => {
        renderView("2026-dokomi");
        const { platform } = lightTheme.palette;
        expect(screen.getByText("YouTube")).toHaveStyle({ color: platform.YouTube });
        expect(screen.getByText("Twitch")).toHaveStyle({ color: platform.Twitch });
        expect(screen.getByText("Twitter")).toHaveStyle({ color: platform.Twitter });
    });

    it("shows a source that isn't a URL as text instead of a dead link", () => {
        renderView("2026-note");
        expect(screen.getByText("ask the venue")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /Lost VOD/ })).not.toBeInTheDocument();
    });

    it("opens the media modal on an uploaded item", async () => {
        renderView("2026-dokomi");
        fireEvent.click(screen.getByRole("button", { name: "View Booth photo" }));
        expect(screen.getByRole("button", { name: /Download Original/ })).toBeInTheDocument();
        // The heading image comes first in the gallery, so this is the second of two.
        expect(screen.getByText("2 / 2")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: /Download Original/ })).not.toBeInTheDocument(),
        );
    });

    it("selects the event's city and returns to the map with Show on map", () => {
        renderView("2026-dokomi");
        fireEvent.click(screen.getByRole("button", { name: "Show on map" }));
        expect(useAppStore.getState().selectedCityKey).toBe("Düsseldorf|Germany");
        expect(screen.getByText("map page")).toBeInTheDocument();
    });

    it("invites a suggestion when the event has no media", () => {
        renderView("2026-bare");
        expect(screen.getByText(/No media has been added/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Suggest them/ })).toHaveAttribute("href", "/edit/2026-bare");
    });

    it("shows a not-found card for an unknown id", () => {
        renderView("nope");
        expect(screen.getByRole("heading", { name: "Event not found" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Back to Map/ })).toHaveAttribute("href", "/");
    });
});
