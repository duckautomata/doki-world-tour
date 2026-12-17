import Box from "@mui/material/Box";
import PlayArrow from "@mui/icons-material/PlayArrow";

/**
 * Marks a still preview as a video. Centred over the nearest positioned parent.
 * @param {object} props
 * @param {number} [props.size] - diameter in px
 */
export default function VideoIndicator({ size = 48 }) {
    return (
        <Box
            data-testid="video-indicator"
            sx={{
                position: "absolute",
                inset: 0,
                m: "auto",
                width: size,
                height: size,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "rgba(13, 15, 26, 0.7)",
                color: "#fff",
                pointerEvents: "none",
            }}
        >
            <PlayArrow sx={{ fontSize: size * 0.65 }} />
        </Box>
    );
}
