import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Add from "@mui/icons-material/Add";
import ImageDropZone from "./ImageDropZone";
import MediaList from "./MediaList";
import TextInput from "./TextInput";

/** What a dropzone should say over itself while its files wait their turn, or null when it has none waiting. */
const overlayFor = (target, uploadQueue, isVerified) => {
    const pending = uploadQueue.filter((job) => job.target === target).length;
    if (pending === 0) return null;
    if (!isVerified) return "Waiting for verification…";
    if (uploadQueue[0]?.target !== target) return `Queued… (${pending})`;
    return pending > 1 ? `Uploading… (${pending} left)` : "Uploading…";
};

const acceptList = (cfg) => (cfg.supported_formats ?? []).map((f) => `.${f}`).join(",");

const SectionTitle = (props) => (
    <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }} {...props} />
);

/** The file formats and sizes the server accepts. */
function UploadLimits({ cfg }) {
    const maxMb = (cfg.max_image_bytes / (1024 * 1024)).toFixed(0);
    // An older server reports a single cap; a newer one gives video its own, larger one.
    const maxVideoMb = ((cfg.max_video_bytes ?? cfg.max_image_bytes) / (1024 * 1024)).toFixed(0);
    return (
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.75 }}>
            {(cfg.supported_formats ?? []).join(", ")}.{" "}
            {maxVideoMb === maxMb ? `Up to ${maxMb} MB.` : `Images up to ${maxMb} MB, videos up to ${maxVideoMb} MB.`}
        </Typography>
    );
}

/**
 * The event's heading image in a suggestion form, and where it came from.
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {object} props.cfg - the public config, for the formats and sizes the server accepts
 * @param {{ target: string }[]} props.uploadQueue - every file waiting in the form, the heading image or not
 * @param {boolean} props.isVerified - whether Turnstile has handed out a token
 * @param {string | null} props.busy - "uploading" or "submitting" while the form is working
 * @param {string | null | undefined} props.previewSrc - the picked image
 * @param {string} props.placeholder
 * @param {(file: File) => void} props.onSelect
 * @param {() => void} props.onClear
 * @param {[string, (value: string) => void]} [props.source] - the image's source and its setter. Leave it out
 *   while there is no image to credit.
 * @param {React.ReactNode} [props.current] - shown above the dropzone
 */
export function HeadingImageInput({
    idPrefix,
    cfg,
    uploadQueue,
    isVerified,
    busy,
    previewSrc,
    placeholder,
    onSelect,
    onClear,
    source,
    current,
}) {
    return (
        <div>
            <SectionTitle>Heading Image</SectionTitle>
            {current}
            <ImageDropZone
                accept={acceptList(cfg)}
                onSelect={onSelect}
                previewSrc={previewSrc}
                overlay={overlayFor("heading", uploadQueue, isVerified)}
                onClear={onClear}
                clearable={!busy}
                placeholder={placeholder}
                disabled={busy === "submitting"}
                sx={{ height: previewSrc ? 240 : 120 }}
            />
            <UploadLimits cfg={cfg} />
            {source && (
                <TextInput
                    id={`${idPrefix}-image-source`}
                    label="Image Source"
                    value={source[0]}
                    onChange={(e) => source[1](e.target.value)}
                    placeholder="Link or @artist"
                    inputProps={{ maxLength: 500 }}
                    sx={{ mt: 2 }}
                />
            )}
        </div>
    );
}

/**
 * The links, photos and videos being added to an event in a suggestion form.
 * @param {object} props
 * @param {string} props.title
 * @param {object} props.cfg - the public config, for the formats and sizes the server accepts
 * @param {import("./MediaList").MediaDraft[]} props.items
 * @param {(uid: string, patch: object) => void} props.onChange
 * @param {(uid: string) => void} props.onRemove
 * @param {() => void} props.onAddLink
 * @param {(file: File) => void} props.onSelect - called once per picked file
 * @param {{ target: string }[]} props.uploadQueue - every file waiting in the form, media or not
 * @param {boolean} props.isVerified - whether Turnstile has handed out a token
 * @param {string | null} props.busy - "uploading" or "submitting" while the form is working
 * @param {boolean} props.isIncomplete - whether a link still misses its URL or platform
 */
export function NewMediaInput({
    title,
    cfg,
    items,
    onChange,
    onRemove,
    onAddLink,
    onSelect,
    uploadQueue,
    isVerified,
    busy,
    isIncomplete,
}) {
    return (
        <div>
            <SectionTitle>{title}</SectionTitle>
            <MediaList items={items} onChange={onChange} onRemove={onRemove} disabled={!!busy} />
            <Button startIcon={<Add />} onClick={onAddLink} disabled={!!busy} sx={{ my: 1, ml: -1 }}>
                Add a link
            </Button>
            <ImageDropZone
                accept={acceptList(cfg)}
                multiple
                onSelect={onSelect}
                overlay={overlayFor("media", uploadQueue, isVerified)}
                placeholder="Drop photos or videos, or click to browse"
                disabled={busy === "submitting"}
                sx={{ height: 120 }}
            />
            <UploadLimits cfg={cfg} />
            {isIncomplete && (
                <Alert severity="info" sx={{ mt: 2 }}>
                    Every link needs a URL and a platform.
                </Alert>
            )}
        </div>
    );
}
