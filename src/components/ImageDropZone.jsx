import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import { checkerboard } from "../theme";

/**
 * Dropzone with checkered transparency background. Click to browse,
 * drag-and-drop a file, or display a preview image with an optional clear button.
 *
 * @param {Object} props
 * @param {string} [props.accept] - Native input accept list (e.g. ".png,.jpg").
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.multiple] - Allow picking/dropping multiple files. `onSelect` is called once per file.
 * @param {(file: File) => void} props.onSelect - Called with the picked/dropped file.
 * @param {string | null} [props.previewSrc] - Image URL to render. When null, the empty state is shown.
 * @param {string | null} [props.overlay] - Status text (e.g. "Uploading…"). Hides the clear button while present.
 * @param {() => void} [props.onClear]
 * @param {boolean} [props.clearable] - Whether to show the clear button on the preview.
 * @param {string} [props.placeholder]
 * @param {object} [props.sx] - Extra styles, mainly the dropzone's height or aspect ratio.
 */
export default function ImageDropZone({
    accept,
    disabled = false,
    multiple = false,
    onSelect,
    previewSrc,
    overlay = null,
    onClear,
    clearable = false,
    placeholder = "Drop image or click to browse",
    sx,
}) {
    const inputRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    const acceptFiles = (fileList) => {
        if (disabled || !fileList) return;
        const files = Array.from(fileList);
        if (files.length === 0) return;
        if (multiple) {
            for (const file of files) onSelect?.(file);
        } else {
            onSelect?.(files[0]);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        if (disabled) return;
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        acceptFiles(e.dataTransfer.files);
    };

    const handleInputChange = (e) => {
        acceptFiles(e.target.files);
        e.target.value = "";
    };

    return (
        <Box
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            sx={{ position: "relative", ...sx }}
        >
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                multiple={multiple}
                onChange={handleInputChange}
                disabled={disabled}
                hidden
            />
            <ButtonBase
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                aria-label={placeholder}
                sx={[
                    checkerboard(),
                    {
                        width: "100%",
                        height: "100%",
                        overflow: "hidden",
                        borderRadius: 1,
                        border: 1,
                        borderStyle: previewSrc || isDragging ? "solid" : "dashed",
                        borderColor: isDragging ? "primary.main" : "text.secondary",
                        "&:hover, &.Mui-focusVisible": { borderColor: "primary.main" },
                        "&.Mui-disabled": { opacity: 0.6 },
                    },
                ]}
            >
                {previewSrc ? (
                    <Box
                        component="img"
                        src={previewSrc}
                        alt=""
                        sx={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                ) : (
                    <Typography sx={{ p: 2, color: isDragging ? "primary.main" : "text.primary" }}>
                        {isDragging ? "Drop to upload" : placeholder}
                    </Typography>
                )}
                {overlay && (
                    <Box
                        component="span"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 1.5,
                            p: 2,
                            bgcolor: "rgba(0, 0, 0, 0.6)",
                            color: "#fff",
                        }}
                    >
                        <CircularProgress size={20} color="inherit" aria-hidden />
                        {overlay}
                    </Box>
                )}
            </ButtonBase>
            {clearable && previewSrc && !overlay && (
                <IconButton
                    size="small"
                    onClick={onClear}
                    aria-label="Remove image"
                    sx={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        bgcolor: "background.paper",
                        "&:hover": { bgcolor: "background.paper", color: "error.main" },
                    }}
                >
                    <Close fontSize="small" />
                </IconButton>
            )}
        </Box>
    );
}
