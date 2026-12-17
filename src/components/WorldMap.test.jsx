import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AppTheme from "./AppTheme";
import WorldMap from "./WorldMap";

const groups = [
    {
        key: "Los Angeles|USA",
        city: "Los Angeles",
        country: "USA",
        latitude: 34.06,
        longitude: -118.28,
        events: [
            // Relative to "now" so the upcoming test stays truthful over time.
            { event_id: "a", dateValue: Date.now() + 30 * 86400000 },
            { event_id: "b", dateValue: Date.now() + 60 * 86400000 },
        ],
    },
    {
        key: "Düsseldorf|Germany",
        city: "Düsseldorf",
        country: "Germany",
        latitude: 51.26,
        longitude: 6.74,
        events: [{ event_id: "c", dateValue: new Date(2020, 4, 30).getTime() }],
    },
];

// The map's colours only exist in the site's own theme.
const renderMap = (props) =>
    render(<WorldMap groups={groups} selectedKey={null} onSelect={() => {}} {...props} />, { wrapper: AppTheme });

describe("WorldMap", () => {
    const { matchMedia } = window;
    afterEach(() => {
        window.matchMedia = matchMedia;
    });

    it("renders a marker per city group with a count badge on multi-event cities", () => {
        const { container } = renderMap();
        expect(container.querySelectorAll(".map-marker")).toHaveLength(2);
        expect(screen.getByText("2")).toBeInTheDocument(); // LA count badge
        expect(screen.getByText(/Los Angeles, USA: 2 events/)).toBeInTheDocument();
    });

    it("selects a marker on click and deselects on background click", () => {
        const onSelect = vi.fn();
        const { container } = renderMap({ onSelect });
        fireEvent.click(container.querySelector(".map-marker"));
        expect(onSelect).toHaveBeenCalledWith("Los Angeles|USA");
        fireEvent.click(container.querySelector(".map-sphere"));
        expect(onSelect).toHaveBeenCalledWith(null);
    });

    it("marks cities with future events as upcoming", () => {
        const { container } = renderMap();
        const markers = container.querySelectorAll(".map-marker");
        expect(markers[0].classList.contains("upcoming")).toBe(true);
        expect(markers[1].classList.contains("upcoming")).toBe(false);
    });

    it("gives fingers a larger area to hit than a mouse, and both more than the dot itself", () => {
        const radius = (container, name) => Number(container.querySelector(name).getAttribute("r"));
        const onPointer = (pointer) => {
            window.matchMedia = vi.fn((query) => ({
                matches: query === `(pointer: ${pointer})`,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            }));
            // Selected, which is when the dot is at its largest.
            const { container, unmount } = renderMap({ selectedKey: groups[0].key });
            const sizes = [radius(container, ".marker-dot"), radius(container, ".marker-hit")];
            unmount();
            return sizes;
        };

        const [dot, mouseArea] = onPointer("fine");
        const [, touchArea] = onPointer("coarse");
        expect(mouseArea).toBeGreaterThan(dot);
        expect(touchArea).toBeGreaterThan(mouseArea);
    });

    it("renders zoom controls", () => {
        renderMap({ groups: [] });
        expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Zoom out" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Reset view" })).toBeInTheDocument();
    });
});
