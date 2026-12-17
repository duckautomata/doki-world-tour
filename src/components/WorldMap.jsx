import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { select } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom";
import "d3-transition";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import useMediaQuery from "@mui/material/useMediaQuery";
import { styled } from "@mui/material/styles";
import Add from "@mui/icons-material/Add";
import Remove from "@mui/icons-material/Remove";
import RestartAlt from "@mui/icons-material/RestartAlt";
import { MAP_HEIGHT, MAP_WIDTH, projection } from "../utils/worldGeometry";
import BaseMap from "./BaseMap";

/**
 * @typedef {import("../store/types").CityGroup} CityGroup
 */

const MIN_ZOOM = 1;
const MAX_ZOOM = 32;

const Svg = styled("svg")(({ theme: { palette } }) => ({
    display: "block",
    width: "100%",
    height: "100%",
    // d3-zoom owns all gestures here: single-finger pan + pinch zoom.
    touchAction: "none",
    cursor: "grab",
    userSelect: "none",
    WebkitTapHighlightColor: "transparent",
    "&:active": { cursor: "grabbing" },
    "& .map-marker": { cursor: "pointer" },
    "& .marker-hit": { fill: "transparent" },
    "& .marker-dot": { fill: palette.primary.main, stroke: palette.background.default },
    "& .upcoming .marker-dot": { fill: palette.map.upcoming },
    "& .selected .marker-dot, & .map-marker:hover .marker-dot": { stroke: palette.text.primary },
    "& .marker-count": {
        fill: palette.primary.contrastText,
        fontWeight: 700,
        textAnchor: "middle",
        pointerEvents: "none",
    },
}));

/** One of the buttons over the map's corner. */
function MapButton({ label, onClick, children }) {
    return (
        <IconButton
            onClick={onClick}
            aria-label={label}
            title={label}
            sx={{
                bgcolor: "background.paper",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                "&:hover": { bgcolor: "background.paper", borderColor: "primary.main" },
            }}
        >
            {children}
        </IconButton>
    );
}

/** A dot in the colour of a kind of marker, and what it stands for. */
function LegendItem({ color, children }) {
    return (
        <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box component="span" sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: color }} />
            {children}
        </Box>
    );
}

/**
 * The interactive Equal Earth world map. Renders one marker per city group;
 * pan/zoom works with mouse, wheel, and touch (drag + pinch) via d3-zoom.
 *
 * The viewBox is sized to the container's aspect ratio so the map never gets
 * letterboxed into a sliver on portrait phones; d3-zoom's constrain keeps the
 * world centered in whatever slack space remains.
 *
 * @param {Object} props
 * @param {CityGroup[]} props.groups markers to draw
 * @param {string | null} props.selectedKey key of the selected city group
 * @param {(key: string | null) => void} props.onSelect marker tap/deselect callback
 */
export default function WorldMap({ groups, selectedKey, onSelect }) {
    const containerRef = useRef(null);
    const svgRef = useRef(null);
    const zoomRef = useRef(null);
    const [transform, setTransform] = useState(zoomIdentity);
    const [aspect, setAspect] = useState(MAP_WIDTH / MAP_HEIGHT);
    const isPhone = useMediaQuery("(max-width: 600px)");
    const isTouch = useMediaQuery("(pointer: coarse)");

    // View box matching the container aspect while always containing the
    // whole world at zoom 1 (slack goes to whichever axis has room).
    const viewW = aspect >= MAP_WIDTH / MAP_HEIGHT ? MAP_HEIGHT * aspect : MAP_WIDTH;
    const viewH = aspect >= MAP_WIDTH / MAP_HEIGHT ? MAP_HEIGHT : MAP_WIDTH / aspect;
    const padX = (viewW - MAP_WIDTH) / 2;
    const padY = (viewH - MAP_HEIGHT) / 2;

    // Measure synchronously on mount so the first paint already has the right
    // aspect; the observer then tracks resizes and rotations.
    useLayoutEffect(() => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect?.width && rect?.height) setAspect(rect.width / rect.height);
    }, []);

    useEffect(() => {
        if (typeof ResizeObserver === "undefined") return undefined;
        const observer = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (rect?.width && rect?.height) setAspect(rect.width / rect.height);
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const svg = select(svgRef.current);
        const behavior = zoom()
            .scaleExtent([MIN_ZOOM, MAX_ZOOM])
            .translateExtent([
                [0, 0],
                [MAP_WIDTH, MAP_HEIGHT],
            ])
            .on("zoom", (event) => setTransform(event.transform));
        svg.call(behavior);
        zoomRef.current = behavior;
        return () => svg.on(".zoom", null);
    }, []);

    // d3-zoom's extent must track the viewBox explicitly: jsdom (tests) has
    // no viewBox.baseVal, and gestures need it to zoom about the pointer.
    useEffect(() => {
        zoomRef.current?.extent([
            [0, 0],
            [viewW, viewH],
        ]);
    }, [viewW, viewH]);

    // Center the world in the viewBox slack while unzoomed (first render and
    // on rotation/resize). Once the user has zoomed in, d3-zoom's constrain
    // keeps things sensible on its own.
    useEffect(() => {
        if (!zoomRef.current) return;
        if (zoomTransform(svgRef.current).k !== 1) return;
        select(svgRef.current).call(zoomRef.current.transform, zoomIdentity.translate(padX, padY));
    }, [padX, padY]);

    // Keeps the desired translation inside the world bounds (mirrors what
    // d3-zoom's constrain would do on the next gesture), centering when the
    // scaled world is smaller than the viewport on that axis.
    const clampTranslate = (desired, viewSize, worldSize, k) => {
        if (k * worldSize <= viewSize) return (viewSize - k * worldSize) / 2;
        return Math.min(0, Math.max(viewSize - k * worldSize, desired));
    };

    // Pan/zoom to the selected city (e.g. picked from the list below the map).
    const lastFollowedKey = useRef(null);
    useEffect(() => {
        if (selectedKey === lastFollowedKey.current) return;
        lastFollowedKey.current = selectedKey;
        if (!selectedKey || !zoomRef.current) return;
        const group = groups.find((g) => g.key === selectedKey);
        if (!group) return;
        const [x, y] = projection([group.longitude, group.latitude]);
        const k = Math.max(zoomTransform(svgRef.current).k, 4);
        const tx = clampTranslate(viewW / 2 - k * x, viewW, MAP_WIDTH, k);
        const ty = clampTranslate(viewH / 2 - k * y, viewH, MAP_HEIGHT, k);
        select(svgRef.current)
            .transition()
            .duration(500)
            .call(zoomRef.current.transform, zoomIdentity.translate(tx, ty).scale(k));
    }, [selectedKey, groups, viewW, viewH]);

    const zoomBy = (factor) => {
        select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy, factor);
    };

    const resetZoom = () => {
        onSelect(null);
        select(svgRef.current)
            .transition()
            .duration(400)
            .call(zoomRef.current.transform, zoomIdentity.translate(padX, padY));
    };

    const todayStart = useMemo(() => new Date().setHours(0, 0, 0, 0), []);
    const k = transform.k;
    // Dividing marker sizes by k would keep them a constant screen size; a
    // sublinear power instead lets them GROW on screen as you zoom in
    // (screen radius = base * k^(1 - exponent)). Phones get a smaller
    // exponent - faster growth - because fingers need bigger targets.
    const markerScale = Math.pow(k, isPhone ? 0.6 : 0.8);

    return (
        <Box ref={containerRef} sx={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
            <Svg ref={svgRef} viewBox={`0 0 ${viewW} ${viewH}`} role="img" aria-label="World map of events">
                <g transform={transform.toString()}>
                    <BaseMap onClick={() => onSelect(null)} />
                    {groups.map((group) => {
                        const [x, y] = projection([group.longitude, group.latitude]);
                        const selected = group.key === selectedKey;
                        const upcoming = group.events.some((e) => e.dateValue >= todayStart);
                        const count = group.events.length;
                        const label = `${group.city}, ${group.country}: ${count} event${count > 1 ? "s" : ""}`;
                        return (
                            <g
                                key={group.key}
                                className={`map-marker${selected ? " selected" : ""}${upcoming ? " upcoming" : ""}`}
                                transform={`translate(${x},${y})`}
                                onClick={() => onSelect(selected ? null : group.key)}
                            >
                                <title>{label}</title>
                                {/* Invisible area that also takes clicks: a bit of slack for a mouse, more for a finger */}
                                <circle className="marker-hit" r={(isTouch ? 22 : 12) / markerScale} />
                                <circle
                                    className="marker-dot"
                                    r={(selected ? 10.5 : 8.5) / markerScale}
                                    strokeWidth={1.6 / markerScale}
                                />
                                {count > 1 && (
                                    <text className="marker-count" fontSize={9.5 / markerScale} dy={3.3 / markerScale}>
                                        {count}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </g>
            </Svg>
            <Box sx={{ position: "absolute", top: 12, right: 12, display: "flex", flexDirection: "column", gap: 0.75 }}>
                <MapButton label="Zoom in" onClick={() => zoomBy(1.7)}>
                    <Add />
                </MapButton>
                <MapButton label="Zoom out" onClick={() => zoomBy(1 / 1.7)}>
                    <Remove />
                </MapButton>
                <MapButton label="Reset view" onClick={resetZoom}>
                    <RestartAlt />
                </MapButton>
            </Box>
            <Box
                sx={{
                    position: "absolute",
                    left: 12,
                    bottom: 12,
                    display: "flex",
                    gap: 2,
                    typography: "body2",
                    pointerEvents: "none",
                }}
            >
                <LegendItem color="primary.main">Visited</LegendItem>
                <LegendItem color="map.upcoming">Upcoming</LegendItem>
            </Box>
        </Box>
    );
}
