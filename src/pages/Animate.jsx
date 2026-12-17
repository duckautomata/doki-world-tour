import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import Pause from "@mui/icons-material/Pause";
import PlayArrow from "@mui/icons-material/PlayArrow";
import RestartAlt from "@mui/icons-material/RestartAlt";
import AnimateMap from "../components/AnimateMap";
import DetailsTable from "../components/DetailsTable";
import ImageModal from "../components/ImageModal";
import { Loading } from "../components/Page";
import Thumb from "../components/Thumb";
import { imageButton } from "../theme";
import { formatEventDate, headingMediaItem } from "../utils/dataLoader";

/**
 * @typedef {import("../store/types").EventData} EventData
 */

// How long each event stays on screen at 1× speed.
const BASE_MS = 2000;
const SPEEDS = [1, 2, 4];

const ImageButton = styled("button")(imageButton);

/**
 * The timelapse page: plays through every event in date order on a world
 * map, with the active event's details and image beside it.
 *
 * @param {Object} props
 * @param {EventData[]} props.data all events, sorted by date ascending
 */
export default function Animate({ data }) {
    const [index, setIndex] = useState(0);
    // Starts paused; the visitor presses play when they're ready.
    const [playing, setPlaying] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [modalOpen, setModalOpen] = useState(false);

    const events = data;
    const active = events[index];
    const activeHeading = useMemo(() => headingMediaItem(active), [active]);

    // Advance while playing; linger on the final event, then stop.
    useEffect(() => {
        if (!playing || events.length === 0) return undefined;
        const timer = setTimeout(() => {
            if (index >= events.length - 1) setPlaying(false);
            else setIndex((i) => i + 1);
        }, BASE_MS / speed);
        return () => clearTimeout(timer);
    }, [playing, index, speed, events.length]);

    if (!events.length) return <Loading>No events to play yet.</Loading>;

    const togglePlay = () => {
        // Play at the end restarts the show.
        if (!playing && index >= events.length - 1) setIndex(0);
        setPlaying(!playing);
    };

    const restart = () => {
        setIndex(0);
        setPlaying(true);
    };

    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 340px" },
                columnGap: 4,
                rowGap: 3,
                alignItems: "start",
            }}
        >
            <section>
                <AnimateMap events={events} activeIndex={index} />
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 1.5 }}>
                    <IconButton onClick={togglePlay} color="primary" aria-label={playing ? "Pause" : "Play"}>
                        {playing ? <Pause /> : <PlayArrow />}
                    </IconButton>
                    <IconButton onClick={restart} aria-label="Restart" title="Restart">
                        <RestartAlt />
                    </IconButton>
                    <Box
                        component="input"
                        type="range"
                        min={0}
                        max={events.length - 1}
                        value={index}
                        onChange={(e) => setIndex(Number(e.target.value))}
                        aria-label="Timeline position"
                        aria-valuetext={`${active.event_name}, ${formatEventDate(active.dateValue)}`}
                        sx={{
                            flex: 1,
                            minWidth: 120,
                            mx: 0.5,
                            accentColor: (theme) => theme.palette.primary.main,
                            cursor: "pointer",
                        }}
                    />
                    <Typography
                        variant="body2"
                        sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums", minWidth: 48 }}
                    >
                        {index + 1} / {events.length}
                    </Typography>
                    <ToggleButtonGroup
                        exclusive
                        size="small"
                        color="primary"
                        value={speed}
                        onChange={(_event, next) => next && setSpeed(next)}
                        aria-label="Speed"
                    >
                        {SPEEDS.map((s) => (
                            <ToggleButton key={s} value={s} sx={{ px: 1.5, py: 0.5 }}>
                                {s}×
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                </Box>
            </section>

            <section key={active.event_id}>
                {active.urlWebp ? (
                    <ImageButton
                        type="button"
                        onClick={() => setModalOpen(true)}
                        aria-label={`View image for ${active.event_name}`}
                    >
                        <Thumb src={active.urlWebp} name={active.event_name} />
                    </ImageButton>
                ) : (
                    <Thumb name={active.event_name} />
                )}
                <Typography variant="h5" component="h2" sx={{ mt: 2, mb: 1.5, overflowWrap: "anywhere" }}>
                    {active.event_name}
                </Typography>
                <DetailsTable
                    rows={[
                        ["Date", formatEventDate(active.dateValue)],
                        ["Type", active.eventTypes.join(", ")],
                        ["Venue", active.place],
                        ["Location", `${active.city}, ${active.country}`],
                    ]}
                />
            </section>

            {modalOpen && activeHeading && (
                <ImageModal items={[activeHeading]} selectedIndex={0} onClose={() => setModalOpen(false)} />
            )}
        </Box>
    );
}
