import { useEffect, useId, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Snackbar from "@mui/material/Snackbar";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import Close from "@mui/icons-material/Close";
import ActionButton from "./ActionButton";
import DetailsTable from "./DetailsTable";
import { checkerboard } from "../theme";
import { LOG_ERROR } from "../utils/debug";
import { canCopyImages, copyImage, downloadFile } from "../utils/fileActions";
import { isUrl, formatUrlForDisplay, toHref } from "../utils/textUtils";

/**
 * @typedef {import("../store/types").MediaItem} MediaItem
 */

/** A button that stays readable on top of any image. */
const FloatingButton = styled(IconButton)(({ theme }) => ({
    position: "absolute",
    zIndex: 1,
    border: `1px solid ${theme.palette.divider}`,
    "&, &:hover": { backgroundColor: theme.palette.background.paper },
    "&:hover": { borderColor: theme.palette.primary.main },
}));

/** The button to the item on either side of the one that's open. */
function NavButton({ side, label, onClick, children }) {
    return (
        <FloatingButton
            onClick={onClick}
            aria-label={label}
            sx={{ top: "50%", [side]: 12, transform: "translateY(-50%)" }}
        >
            {children}
        </FloatingButton>
    );
}

/**
 * Shows one uploaded image or video of a list at full size, with its details beside it. The arrow keys move
 * through the list.
 *
 * @param {Object} props
 * @param {MediaItem[]} props.items
 * @param {number} props.selectedIndex
 * @param {function(): void} props.onClose
 * @param {function(number): void} [props.onNavigate] required when items has more than one entry
 */
export default function ImageModal({ items, selectedIndex, onClose, onNavigate }) {
    const [error, setError] = useState({ open: false, message: "" });
    const [lastSelectedIndex, setLastSelectedIndex] = useState(selectedIndex);
    const [fileSize, setFileSize] = useState(null);
    const [dimensions, setDimensions] = useState(null);

    const titleId = useId();

    const item = items[selectedIndex];

    if (selectedIndex !== lastSelectedIndex) {
        setLastSelectedIndex(selectedIndex);
        setError((previous) => ({ ...previous, open: false }));
        setFileSize(null);
        setDimensions(null);
    }

    // Keyed on the URL rather than the item, so a caller that rebuilds the item object every render (an
    // event's heading image, say) doesn't refetch every time.
    const originalUrl = item?.urlOrig;
    useEffect(() => {
        if (!originalUrl) return undefined;

        let isMounted = true;
        const fetchSize = async () => {
            try {
                const response = await fetch(originalUrl, { method: "HEAD" });
                const contentLength = response.headers.get("content-length");
                if (contentLength && isMounted) {
                    const size = parseInt(contentLength, 10);
                    if (size > 1024 * 1024) {
                        setFileSize((size / (1024 * 1024)).toFixed(2) + " MB");
                    } else if (size > 1024) {
                        setFileSize((size / 1024).toFixed(2) + " KB");
                    } else {
                        setFileSize(size + " B");
                    }
                }
            } catch (e) {
                // Silently handle if we can't fetch it, maybe CORS or network issue
                LOG_ERROR("Failed to fetch file size:", e);
            }
        };

        fetchSize();

        return () => {
            isMounted = false;
        };
    }, [originalUrl]);

    // On the document, because focus leaves the dialog when the button that had it goes away at either end.
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "ArrowRight" && selectedIndex < items.length - 1) onNavigate(selectedIndex + 1);
            if (e.key === "ArrowLeft" && selectedIndex > 0) onNavigate(selectedIndex - 1);
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [selectedIndex, items.length, onNavigate]);

    if (!originalUrl) return null;

    const isVideo = item.media_ext === ".mp4";
    const title = item.description || item.media_id;
    const credit = item.credit?.trim();
    const closeError = () => setError((previous) => ({ ...previous, open: false }));

    // Each of these resolves to whether it worked, for ActionButton.
    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(isVideo ? originalUrl : item.urlWebp);
            return true;
        } catch (err) {
            LOG_ERROR("Failed to copy link:", err);
            setError({ open: true, message: "Couldn't copy the link." });
            return false;
        }
    };

    const handleCopyImage = async () => {
        if (!canCopyImages()) {
            setError({ open: true, message: "Copying images is not supported in your browser." });
            return false;
        }
        try {
            await copyImage(originalUrl);
            return true;
        } catch (err) {
            LOG_ERROR("Failed to copy image:", err);
            setError({ open: true, message: "Couldn't copy the image. Try downloading it instead." });
            return false;
        }
    };

    const handleDownload = async () => {
        await downloadFile(originalUrl, `${title}${item.media_ext}`);
        return true;
    };

    const handleImageLoad = (e) => {
        setDimensions(`${e.target.naturalWidth} × ${e.target.naturalHeight}`);
    };

    const handleVideoLoad = (e) => {
        setDimensions(`${e.target.videoWidth} × ${e.target.videoHeight}`);
    };

    const mediaSx = [
        checkerboard(),
        { gridArea: "1 / 1", maxWidth: "100%", maxHeight: "100%", borderRadius: 1, cursor: "default" },
    ];

    return (
        <Dialog
            open
            fullScreen
            onClose={onClose}
            aria-labelledby={titleId}
            // The page stays visible around the image, so it's clear that a click there goes back to it.
            slotProps={{
                paper: { sx: { bgcolor: "transparent", backgroundImage: "none", boxShadow: "none" } },
                backdrop: { sx: { bgcolor: "rgba(0, 0, 0, 0.85)" } },
            }}
        >
            <FloatingButton onClick={onClose} aria-label="Close" sx={{ top: 12, right: 12 }}>
                <Close />
            </FloatingButton>

            <Box
                sx={{
                    display: "grid",
                    flex: 1,
                    minHeight: 0,
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 380px" },
                    gridTemplateRows: { xs: "55vh auto", md: "minmax(0, 1fr)" },
                    overflowY: { xs: "auto", md: "visible" },
                }}
            >
                <Box
                    data-testid="image-area"
                    // Clicking anywhere around the image closes it.
                    onClick={(e) => e.target === e.currentTarget && onClose()}
                    sx={{
                        position: "relative",
                        display: "grid",
                        gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)",
                        placeItems: "center",
                        minHeight: 0,
                        px: { xs: 2, md: 9 },
                        pt: 8,
                        pb: 2,
                        cursor: "zoom-out",
                    }}
                >
                    {items.length > 1 && (
                        <Typography
                            variant="body2"
                            sx={{
                                position: "absolute",
                                top: 20,
                                left: 12,
                                px: 1,
                                borderRadius: 1,
                                bgcolor: "common.black",
                                color: "common.white",
                                pointerEvents: "none",
                            }}
                        >
                            {selectedIndex + 1} / {items.length}
                        </Typography>
                    )}

                    {isVideo ? (
                        <Box
                            component="video"
                            src={originalUrl}
                            controls
                            autoPlay
                            loop
                            onLoadedMetadata={handleVideoLoad}
                            sx={mediaSx}
                        />
                    ) : (
                        <Box component="img" src={item.urlWebp} alt={title} onLoad={handleImageLoad} sx={mediaSx} />
                    )}

                    {selectedIndex > 0 && (
                        <NavButton side="left" label="Previous media" onClick={() => onNavigate(selectedIndex - 1)}>
                            <ChevronLeft />
                        </NavButton>
                    )}
                    {selectedIndex < items.length - 1 && (
                        <NavButton side="right" label="Next media" onClick={() => onNavigate(selectedIndex + 1)}>
                            <ChevronRight />
                        </NavButton>
                    )}
                </Box>

                <Box sx={{ bgcolor: "background.default", px: { xs: 2, md: 3 }, py: 2, overflowY: { md: "auto" } }}>
                    <Typography
                        id={titleId}
                        variant="h5"
                        component="h2"
                        // On a wide screen the close button sits beside it.
                        sx={{ pr: { md: 5 }, mb: 2, overflowWrap: "anywhere" }}
                    >
                        {title}
                    </Typography>

                    {/* Keyed, so a spinner doesn't carry over to the next item. */}
                    <Box key={item.media_id} sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 3 }}>
                        <ActionButton variant="contained" onClick={handleDownload}>
                            Download Original
                        </ActionButton>
                        {item.media_ext !== ".gif" && !isVideo && (
                            <ActionButton variant="outlined" onClick={handleCopyImage} doneLabel="Copied!">
                                Copy Image
                            </ActionButton>
                        )}
                        <ActionButton variant="outlined" onClick={handleCopyLink} doneLabel="Copied!">
                            Copy Link
                        </ActionButton>
                    </Box>

                    <DetailsTable
                        rows={[
                            [
                                "Credit",
                                isUrl(credit) ? (
                                    <Link
                                        href={toHref(credit)}
                                        target="_blank"
                                        rel="noreferrer"
                                        underline="hover"
                                        title={credit}
                                    >
                                        {formatUrlForDisplay(credit)}
                                    </Link>
                                ) : (
                                    credit
                                ),
                            ],
                            ["ID", item.media_id],
                            ["Original format", item.media_ext.replace(".", "").toUpperCase()],
                            // Looked up after the item opens. The dash keeps the rows from jumping.
                            ["Dimensions", dimensions ?? "–"],
                            ["Size", fileSize ?? "–"],
                        ]}
                    />
                </Box>
            </Box>

            <Snackbar
                open={error.open}
                autoHideDuration={4000}
                onClose={closeError}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="error" variant="filled" onClose={closeError}>
                    {error.message}
                </Alert>
            </Snackbar>
        </Dialog>
    );
}
