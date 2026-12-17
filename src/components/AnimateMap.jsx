import useMediaQuery from "@mui/material/useMediaQuery";
import { keyframes, styled } from "@mui/material/styles";
import { MAP_HEIGHT, MAP_WIDTH, projection } from "../utils/worldGeometry";
import BaseMap from "./BaseMap";

/**
 * @typedef {import("../store/types").EventData} EventData
 */

const pulse = keyframes({
    from: { transform: "scale(0.6)", opacity: 0.9 },
    to: { transform: "scale(2.4)", opacity: 0 },
});

const Svg = styled("svg")(({ theme: { palette } }) => ({
    display: "block",
    width: "100%",
    height: "auto",
    "& .animate-trail-dot": { fill: palette.map.trail, stroke: "#fff", strokeWidth: 1, opacity: 0.85 },
    "& .animate-active-dot": { fill: palette.map.active, stroke: palette.map.activeRing, strokeWidth: 1.5 },
    "& .animate-active-pulse": {
        fill: "none",
        stroke: palette.map.active,
        strokeWidth: 2.5,
        transformBox: "fill-box",
        transformOrigin: "center",
        animation: `${pulse} 1.2s ease-out infinite`,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
    },
}));

/**
 * The timelapse map: already-played events remain as a dot trail, the active
 * event pulses. The whole globe stays in view, without zoom, so the journey
 * reads at a glance.
 *
 * @param {Object} props
 * @param {EventData[]} props.events all events in play order
 * @param {number} props.activeIndex index of the event currently showing
 */
export default function AnimateMap({ events, activeIndex }) {
    // The SVG scales down with the viewport, so phone screens get larger dot radii to stay legible.
    const isPhone = useMediaQuery("(max-width: 600px)");

    const active = events[activeIndex];
    const activePoint = active ? projection([active.longitude, active.latitude]) : null;

    return (
        <Svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img" aria-label="Timelapse map of events">
            <BaseMap />
            {events.slice(0, activeIndex).map((e) => {
                const [x, y] = projection([e.longitude, e.latitude]);
                return <circle key={e.event_id} className="animate-trail-dot" cx={x} cy={y} r={isPhone ? 7 : 4.5} />;
            })}
            {activePoint && (
                <g transform={`translate(${activePoint[0]},${activePoint[1]})`}>
                    <circle className="animate-active-pulse" r={isPhone ? 14 : 11} />
                    <circle className="animate-active-dot" r={isPhone ? 10 : 7} />
                </g>
            )}
        </Svg>
    );
}
