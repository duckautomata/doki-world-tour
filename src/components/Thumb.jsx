import { useState } from "react";
import { styled } from "@mui/material/styles";
import VideoIndicator from "./VideoIndicator";

const Frame = styled("div")(({ theme }) => ({
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    aspectRatio: "16 / 9",
    overflow: "hidden",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.background.inset,
    color: theme.palette.text.secondary,
    fontSize: "3rem",
    fontWeight: 700,
    "& > img": { width: "100%", height: "100%", objectFit: "cover" },
}));

/**
 * A widescreen image in a grid or list. Shows the first letter of its name when there is no image, or it
 * fails to load.
 * @param {object} props
 * @param {string | null} [props.src]
 * @param {string} props.name
 * @param {string} [props.alt] - defaults to the name. Pass "" when the name is written beside the image.
 * @param {boolean} [props.isVideo] - marks the image as a video's preview
 * @param {object} [props.sx]
 */
export default function Thumb({ src, name, alt = name, isVideo, sx }) {
    const [failed, setFailed] = useState(false);

    return (
        <Frame sx={sx}>
            {src && !failed ? (
                <>
                    <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
                    {isVideo && <VideoIndicator />}
                </>
            ) : (
                <span aria-hidden>{name.charAt(0)}</span>
            )}
        </Frame>
    );
}
