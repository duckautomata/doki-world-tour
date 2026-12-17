import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import Close from "@mui/icons-material/Close";
import { formatEventDate } from "../utils/dataLoader";
import Thumb from "./Thumb";

/**
 * @typedef {import("../store/types").CityGroup} CityGroup
 */

const EventLink = styled(Link)(({ theme }) => ({
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1.5),
    padding: theme.spacing(1.25, 2),
    borderTop: `1px solid ${theme.palette.divider}`,
    color: theme.palette.text.primary,
    textDecoration: "none",
    "&:hover": { backgroundColor: theme.palette.action.hover },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
}));

/**
 * Overlay listing every event at the selected city marker, each linking to its page.
 * Anchored to the bottom of the map: across it on phones, in its left corner on wider screens.
 *
 * @param {Object} props
 * @param {CityGroup} props.group the selected city group
 * @param {() => void} props.onClose
 */
export default function CitySheet({ group, onClose }) {
    return (
        <Box
            role="dialog"
            aria-label={`Events in ${group.city}`}
            sx={{
                position: "absolute",
                zIndex: 1,
                bottom: { xs: 8, sm: 16 },
                left: { xs: 8, sm: 16 },
                right: { xs: 8, sm: "auto" },
                width: { sm: 360 },
                maxHeight: { xs: "55%", sm: "70%" },
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                bgcolor: "background.paper",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                boxShadow: 8,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", pl: 2, pr: 1, py: 1 }}>
                <Typography variant="h6" component="h2" sx={{ lineHeight: 1.3 }}>
                    {/* Hong Kong and Singapore are both. */}
                    {group.city === group.country ? group.city : `${group.city}, ${group.country}`}
                </Typography>
                <IconButton onClick={onClose} aria-label="Close">
                    <Close />
                </IconButton>
            </Box>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", overflowY: "auto" }}>
                {group.events.map((event) => (
                    <li key={event.event_id}>
                        <EventLink to={`/view/${event.event_id}`}>
                            <Thumb
                                src={event.urlThumb}
                                name={event.event_name}
                                alt=""
                                sx={{ width: 88, flexShrink: 0, fontSize: "1.25rem" }}
                            />
                            <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                                <Typography sx={{ fontWeight: 500, lineHeight: 1.3 }}>{event.event_name}</Typography>
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {formatEventDate(event.dateValue)}
                                    {event.eventTypes.length > 0 && `, ${event.eventTypes.join(", ")}`}
                                </Typography>
                                {event.place && (
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {event.place}
                                    </Typography>
                                )}
                            </Box>
                        </EventLink>
                    </li>
                ))}
            </Box>
        </Box>
    );
}
