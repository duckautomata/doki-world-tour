import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MuiLink from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import ArrowBack from "@mui/icons-material/ArrowBack";
import EditOutlined from "@mui/icons-material/EditOutlined";
import DetailsTable from "../components/DetailsTable";
import ImageModal from "../components/ImageModal";
import Page from "../components/Page";
import Thumb from "../components/Thumb";
import { imageButton } from "../theme";
import { useAppStore } from "../store/store";
import { formatEventDate, headingMediaItem, PLATFORMS } from "../utils/dataLoader";
import { formatUrlForDisplay, isUrl, toHref } from "../utils/textUtils";
import notFoundImage from "../assets/404.png";

/**
 * @typedef {import("../store/types").EventData} EventData
 * @typedef {import("../store/types").MediaItem} MediaItem
 */

const ImageButton = styled("button")(imageButton);

/**
 * Who to credit for a link. A credit that is a URL stays plain text, without its scheme, because the whole
 * row is already a link.
 *
 * @param {string} credit
 * @returns {string}
 */
const creditLabel = (credit) => `by ${isUrl(credit) ? formatUrlForDisplay(credit).replace(/^www\./, "") : credit}`;

/**
 * One media link. Only clickable when the source really is a URL, so a stray
 * note in the column never becomes a dead link.
 *
 * @param {Object} props
 * @param {MediaItem} props.item
 */
function MediaLink({ item }) {
    const credit = item.credit?.trim();
    const isLink = isUrl(item.source);
    const linkProps = isLink ? { component: "a", href: toHref(item.source), target: "_blank", rel: "noreferrer" } : {};

    return (
        <Box
            {...linkProps}
            sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "88px minmax(0, 1fr)" },
                columnGap: 2,
                py: 1.5,
                color: "text.primary",
                textDecoration: "none",
                overflowWrap: "anywhere",
                "&:hover .media-title": { textDecoration: isLink && "underline" },
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
            }}
        >
            <Typography
                variant="body2"
                sx={{
                    lineHeight: "24px",
                    fontWeight: 500,
                    color: PLATFORMS.includes(item.platform) ? `platform.${item.platform}` : "text.secondary",
                }}
            >
                {item.platform || "Link"}
            </Typography>
            <div>
                <Typography className="media-title">{item.description || formatUrlForDisplay(item.source)}</Typography>
                {!isLink && item.description && <Typography variant="body2">{item.source}</Typography>}
                {credit && (
                    <Typography variant="body2" title={credit} sx={{ color: "text.secondary" }}>
                        {creditLabel(credit)}
                    </Typography>
                )}
            </div>
        </Box>
    );
}

/**
 * The event detail page: the event with its details, then every piece of
 * media attached to it, uploads first and then links.
 *
 * @param {Object} props
 * @param {EventData[]} props.data
 */
export default function View({ data }) {
    const { event_id } = useParams();
    const navigate = useNavigate();
    const setSelectedCityKey = useAppStore((state) => state.setSelectedCityKey);

    const event = useMemo(() => data.find((e) => e.event_id === event_id), [data, event_id]);
    const [selectedIndex, setSelectedIndex] = useState(null);

    const heading = useMemo(() => (event ? headingMediaItem(event) : null), [event]);
    const uploads = useMemo(() => (event?.media ?? []).filter((m) => m.kind === "upload"), [event]);
    const links = useMemo(() => (event?.media ?? []).filter((m) => m.kind === "link"), [event]);

    // The heading image shares the gallery modal with the uploads, and comes
    // first because that is the order they appear on the page.
    const viewable = useMemo(() => (heading ? [heading, ...uploads] : uploads), [heading, uploads]);

    if (!event) {
        return (
            <Page
                image={notFoundImage}
                title="Event not found"
                description={
                    <>
                        No event was found with id <code>{event_id}</code>.
                    </>
                }
            >
                <Button component={Link} to="/" variant="contained">
                    Back to Map
                </Button>
            </Page>
        );
    }

    const isUpcoming = event.dateValue >= new Date().setHours(0, 0, 0, 0);

    const showOnMap = () => {
        setSelectedCityKey(`${event.city}|${event.country}`);
        navigate("/");
    };

    return (
        <Box sx={{ maxWidth: 1080, mx: "auto" }}>
            <Button
                component={Link}
                to="/"
                size="small"
                startIcon={<ArrowBack />}
                sx={{ mb: 2, ml: -0.5, color: "text.secondary" }}
            >
                Back to Map
            </Button>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 380px" },
                    columnGap: 7,
                    rowGap: 4,
                    alignItems: "start",
                }}
            >
                <Box sx={{ textAlign: "center" }}>
                    {heading && (
                        <Box
                            component="button"
                            type="button"
                            onClick={() => setSelectedIndex(0)}
                            aria-label={`View image for ${event.event_name}`}
                            sx={{
                                display: "block",
                                maxWidth: "100%",
                                mx: "auto",
                                mb: 2.5,
                                p: 0,
                                border: 0,
                                background: "none",
                                cursor: "zoom-in",
                                borderRadius: 1,
                                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
                            }}
                        >
                            <Box
                                component="img"
                                src={heading.urlWebp}
                                alt={event.event_name}
                                sx={{ display: "block", maxWidth: "100%", maxHeight: 480, borderRadius: 1 }}
                            />
                        </Box>
                    )}
                    <Typography variant="h3" component="h1" sx={{ overflowWrap: "anywhere" }}>
                        {event.event_name}
                    </Typography>
                    <Button variant="contained" onClick={showOnMap} sx={{ mt: 2 }}>
                        Show on map
                    </Button>
                </Box>

                <section aria-labelledby="event-details">
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                        <Typography id="event-details" variant="h6" component="h2">
                            Details
                        </Typography>
                        <Button
                            component={Link}
                            to={`/edit/${event.event_id}`}
                            size="small"
                            startIcon={<EditOutlined />}
                        >
                            Suggest Edit
                        </Button>
                    </Box>
                    <DetailsTable
                        rows={[
                            ["Date", `${formatEventDate(event.dateValue)}${isUpcoming ? " (upcoming)" : ""}`],
                            ["Type", event.eventTypes.join(", ")],
                            ["Venue", event.place],
                            ["Location", `${event.city}, ${event.country}`],
                            ["Coordinates", `${event.latitude.toFixed(4)}, ${event.longitude.toFixed(4)}`],
                        ]}
                    />
                </section>
            </Box>

            {uploads.length > 0 && (
                <Box component="section" sx={{ mt: 6 }}>
                    <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
                        Photos &amp; Videos
                    </Typography>
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: {
                                xs: "repeat(2, minmax(0, 1fr))",
                                sm: "repeat(auto-fill, minmax(240px, 1fr))",
                            },
                            gap: { xs: 1.5, sm: 2 },
                        }}
                    >
                        {uploads.map((item, index) => (
                            <ImageButton
                                type="button"
                                key={item.index}
                                // The heading image, when present, occupies index 0 of the modal list.
                                onClick={() => setSelectedIndex(index + (heading ? 1 : 0))}
                                aria-label={`View ${item.description || item.media_id}`}
                            >
                                <Thumb
                                    src={item.urlWebp}
                                    name={item.description || item.media_id}
                                    isVideo={item.media_ext === ".mp4"}
                                />
                                {item.description && (
                                    <Typography variant="body2" sx={{ mt: 0.75, overflowWrap: "anywhere" }}>
                                        {item.description}
                                    </Typography>
                                )}
                            </ImageButton>
                        ))}
                    </Box>
                </Box>
            )}

            {links.length > 0 && (
                <Box component="section" sx={{ mt: 6 }}>
                    <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
                        Links
                    </Typography>
                    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
                        {links.map((item) => (
                            <Box
                                component="li"
                                key={item.index}
                                sx={{ borderColor: "divider", "& + &": { borderTop: 1, borderColor: "divider" } }}
                            >
                                <MediaLink item={item} />
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}

            {event.media.length === 0 && (
                <Typography sx={{ mt: 6, color: "text.secondary" }}>
                    No media has been added for this event yet. Got a VOD, a clip, or photos?{" "}
                    <MuiLink component={Link} to={`/edit/${event.event_id}`}>
                        Suggest them!
                    </MuiLink>
                </Typography>
            )}

            {selectedIndex !== null && (
                <ImageModal
                    items={viewable}
                    selectedIndex={selectedIndex}
                    onClose={() => setSelectedIndex(null)}
                    onNavigate={setSelectedIndex}
                />
            )}
        </Box>
    );
}
