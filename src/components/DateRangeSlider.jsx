import { useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import { formatEventDate } from "../utils/dataLoader";

const DAY = 86400000;

const Track = styled("div")(({ theme }) => ({
    position: "relative",
    height: 4,
    // Room for the handles, so they line up with what's above and below at both ends.
    margin: "16px 11px",
    borderRadius: 2,
    backgroundColor: theme.palette.action.disabledBackground,
    cursor: "pointer",
    // Vertical page scroll must not hijack a horizontal handle drag.
    touchAction: "none",
    // A thin track is hard to hit, so presses just above and below it count too.
    "&::before": { content: '""', position: "absolute", inset: "-12px 0" },
}));

const Fill = styled("div")(({ theme }) => ({
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: 2,
    backgroundColor: theme.palette.primary.main,
    pointerEvents: "none",
}));

const Handle = styled("button")(({ theme }) => ({
    position: "absolute",
    top: "50%",
    transform: "translate(-50%, -50%)",
    width: 22,
    height: 22,
    padding: 0,
    border: `3px solid ${theme.palette.background.default}`,
    borderRadius: "50%",
    backgroundColor: theme.palette.primary.main,
    cursor: "grab",
    touchAction: "none",
    // Larger than it looks, for fingers.
    "&::before": { content: '""', position: "absolute", inset: -14, borderRadius: "50%" },
    "&:active": { cursor: "grabbing" },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
}));

/**
 * A dual-handle date range slider. Handles are draggable (pointer events, so
 * mouse and touch both work), the track is tappable (moves the nearest
 * handle), and both handles are keyboard-operable sliders:
 * arrows = 1 day, shift+arrows = 7 days, PageUp/Down = 30 days, Home/End = full range.
 *
 * @param {Object} props
 * @param {number} props.min earliest selectable day (epoch ms)
 * @param {number} props.max latest selectable day (epoch ms)
 * @param {[number, number]} props.value current [start, end] (epoch ms)
 * @param {(range: [number, number]) => void} props.onChange
 */
export default function DateRangeSlider({ min, max, value, onChange }) {
    const trackRef = useRef(null);
    const [start, end] = value;

    if (max <= min) return null;

    // Snap to the nearest LOCAL midnight. Rounding to multiples of DAY would
    // snap to UTC midnights, which sit a few hours off the convention
    // dateValues (local midnights), dragging the end handle back to the far
    // right then landed just short of max and read as one day early.
    const snapToDay = (ms) => {
        const floor = new Date(ms).setHours(0, 0, 0, 0);
        if (ms - floor <= DAY / 2) return floor;
        // Aim mid-way into the next day before flooring so DST-shifted days
        // (23h/25h) still resolve to the next local midnight.
        return new Date(floor + DAY * 1.5).setHours(0, 0, 0, 0);
    };
    const clamp = (ms) => Math.min(max, Math.max(min, ms));
    const toPercent = (ms) => ((ms - min) / (max - min)) * 100;

    const positionToValue = (clientX) => {
        const rect = trackRef.current.getBoundingClientRect();
        const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        return min + fraction * (max - min);
    };

    // Every path (drag, track tap, keyboard) funnels through here, so values
    // are always clamped and day-aligned before they reach the filters.
    const moveHandle = (which, ms) => {
        const snapped = clamp(snapToDay(ms));
        if (which === "start") onChange([Math.min(snapped, end), end]);
        else onChange([start, Math.max(snapped, start)]);
    };

    const handlePointerDown = (which) => (event) => {
        event.preventDefault();
        const target = event.currentTarget;
        target.setPointerCapture?.(event.pointerId);
        target.focus();
        const onMove = (moveEvent) => moveHandle(which, positionToValue(moveEvent.clientX));
        const onUp = () => {
            target.removeEventListener("pointermove", onMove);
            target.removeEventListener("pointerup", onUp);
            target.removeEventListener("pointercancel", onUp);
        };
        target.addEventListener("pointermove", onMove);
        target.addEventListener("pointerup", onUp);
        target.addEventListener("pointercancel", onUp);
    };

    // Tapping the track jumps the nearest handle to that spot.
    const handleTrackPointerDown = (event) => {
        if (event.target !== trackRef.current && !event.target.classList.contains("range-fill")) return;
        const tapped = positionToValue(event.clientX);
        const which = Math.abs(tapped - start) <= Math.abs(tapped - end) ? "start" : "end";
        moveHandle(which, tapped);
    };

    const handleKeyDown = (which) => (event) => {
        const current = which === "start" ? start : end;
        const week = event.shiftKey ? 7 * DAY : DAY;
        let next = null;
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = current - week;
        else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = current + week;
        else if (event.key === "PageDown") next = current - 30 * DAY;
        else if (event.key === "PageUp") next = current + 30 * DAY;
        else if (event.key === "Home") next = min;
        else if (event.key === "End") next = max;
        if (next === null) return;
        event.preventDefault();
        moveHandle(which, next);
    };

    const renderHandle = (which, ms, label) => (
        <Handle
            type="button"
            style={{ left: `${toPercent(ms)}%` }}
            role="slider"
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={ms}
            aria-valuetext={formatEventDate(ms)}
            onPointerDown={handlePointerDown(which)}
            onKeyDown={handleKeyDown(which)}
        />
    );

    return (
        <Box sx={{ width: "100%" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                <Typography variant="body2">Dates</Typography>
                <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatEventDate(start)} – {formatEventDate(end)}
                </Typography>
            </Box>
            <Track className="range-track" ref={trackRef} onPointerDown={handleTrackPointerDown}>
                <Fill
                    className="range-fill"
                    style={{ left: `${toPercent(start)}%`, width: `${toPercent(end) - toPercent(start)}%` }}
                />
                {renderHandle("start", start, "Start date")}
                {renderHandle("end", end, "End date")}
            </Track>
        </Box>
    );
}
