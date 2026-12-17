import { Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import { imageButton } from "../theme";
import { formatEventDate, headingMediaItem } from "../utils/dataLoader";
import { lazyPage } from "../utils/lazyPage";
import Thumb from "./Thumb";

// Most visitors only use the map, so the viewer isn't in the first download.
const ImageModal = lazyPage(() => import("./ImageModal"));

/**
 * @typedef {import("../store/types").EventData} EventData
 */

const ImageButton = styled("button")(imageButton);

/**
 * EventCard shows one event in the list under the map. Clicking the image
 * opens it full-size in the image modal.
 *
 * @param {Object} props
 * @param {EventData} props.event
 * @param {() => void} props.onShowOnMap selects this event's city marker
 */
export default function EventCard({ event, onShowOnMap }) {
    const [modalOpen, setModalOpen] = useState(false);
    const isUpcoming = event.dateValue >= new Date().setHours(0, 0, 0, 0);
    const heading = useMemo(() => headingMediaItem(event), [event]);

    return (
        <Box
            component="article"
            id={`event-${event.event_id}`}
            sx={{ display: "flex", flexDirection: "column", minWidth: 0, overflowWrap: "anywhere" }}
        >
            {event.urlWebp ? (
                <ImageButton
                    type="button"
                    onClick={() => setModalOpen(true)}
                    aria-label={`View image for ${event.event_name}`}
                >
                    <Thumb src={event.urlWebp} name={event.event_name} />
                </ImageButton>
            ) : (
                <Thumb name={event.event_name} />
            )}

            <Typography variant="h6" component="h3" sx={{ mt: 1.5, lineHeight: 1.3 }}>
                {event.event_name}
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5, color: isUpcoming ? "warning.main" : "text.primary" }}>
                {isUpcoming && "Upcoming, "}
                {formatEventDate(event.dateValue)}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {event.eventTypes.join(", ")}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {[event.place, event.city, event.country].filter(Boolean).join(", ")}
            </Typography>

            <Box sx={{ display: "flex", gap: 1, mt: "auto", pt: 1, ml: -0.625 }}>
                <Button component={Link} to={`/view/${event.event_id}`} size="small">
                    View details
                </Button>
                <Button onClick={onShowOnMap} size="small">
                    Show on map
                </Button>
            </Box>

            {modalOpen && heading && (
                <Suspense fallback={null}>
                    <ImageModal items={[heading]} selectedIndex={0} onClose={() => setModalOpen(false)} />
                </Suspense>
            )}
        </Box>
    );
}
