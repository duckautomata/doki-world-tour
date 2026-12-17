import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import EventFields from "../components/EventFields";
import { HeadingImageInput, NewMediaInput } from "../components/EventUploads";
import MediaList from "../components/MediaList";
import Page, { Loading } from "../components/Page";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import TurnstileWidget from "../components/TurnstileWidget";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import { fetchPublicConfig, uploadImage, submitSuggestion, validateImageFile } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { isoToCsvDate, msToIsoDate, isValidCoordinate, parseEventDate, EVENT_TYPES } from "../utils/dataLoader";
import {
    deletedMediaPayload,
    editedMediaPayload,
    emptyLinkDraft,
    existingToDraft,
    isMediaComplete,
    isMediaEdited,
    mediaToPayload,
    uploadToDraft,
} from "../utils/mediaDrafts";
import { LOG_ERROR } from "../utils/debug";
import notFoundImage from "../assets/404.png";

/**
 * @typedef {import("../store/types").EventData} EventData
 */

// Field names as they read in the one-line summary sent with an edit.
const FIELD_LABELS = {
    date: "date",
    event_name: "name",
    event_type: "event type",
    image_source: "image source",
    place: "venue",
    city: "city",
    country: "country",
    latitude: "latitude",
    longitude: "longitude",
};

// Normalizes a type list to the canonical EVENT_TYPES order so click order
// (or CSV order) never registers as a change.
const normalizeTypes = (list) => EVENT_TYPES.filter((t) => (list ?? []).includes(t));

/**
 * @param {Object} props
 * @param {EventData[]} props.data
 */
export default function EditEvent({ data }) {
    const { event_id } = useParams();
    const event = useMemo(() => data.find((c) => c.event_id === event_id), [data, event_id]);

    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [mode, setMode] = useState("edit");

    const [name, setName] = useState(event?.event_name ?? "");
    const [types, setTypes] = useState(event?.eventTypes ?? []);
    const [date, setDate] = useState(event ? msToIsoDate(event.dateValue) : "");
    const [place, setPlace] = useState(event?.place ?? "");
    const [city, setCity] = useState(event?.city ?? "");
    const [country, setCountry] = useState(event?.country ?? "");
    const [latitude, setLatitude] = useState(event ? String(event.latitude) : "");
    const [longitude, setLongitude] = useState(event ? String(event.longitude) : "");
    const [notes, setNotes] = useState("");
    const [reason, setReason] = useState("");

    // Events have a single heading image. A newly picked file replaces
    // any previous upload; removeImage suggests dropping the current one.
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    const [uploadedImage, setUploadedImage] = useState(null);
    const [removeImage, setRemoveImage] = useState(false);
    const [imageSource, setImageSource] = useState(event?.image_source ?? "");

    // Per-existing-media local edits. Each row carries the user's proposed
    // values plus a "deleted" flag they toggle to suggest removing it.
    const [existingMedia, setExistingMedia] = useState(() => (event?.media ?? []).map(existingToDraft));
    const [newMedia, setNewMedia] = useState([]);

    // One queue for every file the form uploads (the heading image and media
    // alike) so only one Turnstile token is ever in flight.
    const [uploadQueue, setUploadQueue] = useState([]); // [{ uid, target: "heading" | "media", file }]

    // `null` = waiting on the widget; `""` = Turnstile disabled by the server
    // (submit-ready immediately); any other string = an actual issued token.
    // The page is submittable whenever this is non-null, so `=== null` is the
    // canonical "still waiting" check.
    const [turnstileToken, setTurnstileToken] = useState(null);
    const turnstileResetRef = useRef(null);
    const isUploadingRef = useRef(false);
    const jobUidRef = useRef(0);

    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    useEffect(() => {
        fetchPublicConfig()
            .then(setCfg)
            .catch((err) => {
                LOG_ERROR("Failed to fetch public config", err);
                setCfgError(err.message);
            });
    }, []);

    // Server-controlled toggle. Default to enabled if the field is missing
    // (older backend that doesn't return it yet) so we never accidentally
    // bypass verification when we shouldn't.
    const turnstileEnabled = cfg?.turnstile_enabled ?? true;

    // When the server says Turnstile is off, the widget never mounts so it
    // never emits onToken(""). Sync the token state here so submit gates open
    // as soon as the page is interactive.
    useEffect(() => {
        if (cfg && !turnstileEnabled) {
            setTurnstileToken("");
        }
    }, [cfg, turnstileEnabled]);

    const pendingHeadingFile = uploadQueue.find((job) => job.target === "heading")?.file ?? null;
    useEffect(() => {
        if (!pendingHeadingFile) {
            setLocalPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(pendingHeadingFile);
        setLocalPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [pendingHeadingFile]);

    useEffect(() => {
        if (uploadQueue.length === 0 || turnstileToken === null || busy) return;
        if (isUploadingRef.current) return;
        isUploadingRef.current = true;

        const token = turnstileToken;
        const job = uploadQueue[0];
        setBusy("uploading");
        setError(null);

        (async () => {
            try {
                const result = await uploadImage({ token, file: job.file });
                if (job.target === "heading") {
                    setUploadedImage({ ...result, file_name: job.file.name });
                    setRemoveImage(false);
                } else {
                    setNewMedia((prev) => [...prev, uploadToDraft(result, job.file)]);
                }
            } catch (err) {
                LOG_ERROR("Upload failed", err);
                setError(`Upload failed: ${err.message}`);
            } finally {
                setUploadQueue((prev) => prev.filter((queued) => queued.uid !== job.uid)); // done, failed or not
                isUploadingRef.current = false;
                setBusy(null);
                turnstileResetRef.current?.();
            }
        })();
    }, [uploadQueue, turnstileToken, busy]);

    const toggleType = (type) => {
        setTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
    };

    const editChanges = useMemo(() => {
        if (!event) return {};
        const changes = {};
        if (name.trim() !== event.event_name) changes.event_name = name.trim();
        const newTypes = normalizeTypes(types);
        if (newTypes.join(", ") !== normalizeTypes(event.eventTypes).join(", ")) changes.event_type = newTypes;
        const parsedDate = date ? parseEventDate(isoToCsvDate(date)) : null;
        if (parsedDate && parsedDate.getTime() !== event.dateValue) changes.date = isoToCsvDate(date);
        if (place.trim() !== (event.place ?? "")) changes.place = place.trim();
        if (city.trim() !== event.city) changes.city = city.trim();
        if (country.trim() !== event.country) changes.country = country.trim();
        if (isValidCoordinate(latitude, 90) && Number(latitude.trim()) !== event.latitude) {
            changes.latitude = latitude.trim();
        }
        if (isValidCoordinate(longitude, 180) && Number(longitude.trim()) !== event.longitude) {
            changes.longitude = longitude.trim();
        }
        if (imageSource.trim() !== (event.image_source ?? "")) changes.image_source = imageSource.trim();
        return changes;
    }, [event, name, types, date, place, city, country, latitude, longitude, imageSource]);

    // Diff the media rows against the event's current media: the rows whose
    // details changed, and the ones marked for removal.
    const mediaChanges = useMemo(() => {
        const edits = [];
        const deletes = [];
        (event?.media ?? []).forEach((original) => {
            const draft = existingMedia.find((item) => item.index === original.index);
            if (!draft) return;
            if (draft.deleted) {
                deletes.push(deletedMediaPayload(draft));
            } else if (isMediaEdited(draft, original)) {
                edits.push(editedMediaPayload(draft));
            }
        });
        return { edits, deletes };
    }, [event, existingMedia]);

    // A link row without a URL or platform would be dropped silently on
    // submit, so it blocks submission instead.
    const mediaIncomplete =
        newMedia.some((item) => !isMediaComplete(item)) ||
        existingMedia.some((item) => !item.deleted && !isMediaComplete(item));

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

    const imageAction = uploadedImage ? "replace" : removeImage ? "remove" : "keep";
    const hasMediaChanges = newMedia.length > 0 || mediaChanges.edits.length > 0 || mediaChanges.deletes.length > 0;
    const editHasChanges = Object.keys(editChanges).length > 0 || imageAction !== "keep" || hasMediaChanges;
    const canSubmitEdit =
        editHasChanges &&
        !mediaIncomplete &&
        name.trim().length > 0 &&
        types.length > 0 &&
        date.length > 0 &&
        city.trim().length > 0 &&
        country.trim().length > 0 &&
        isValidCoordinate(latitude, 90) &&
        isValidCoordinate(longitude, 180) &&
        turnstileToken !== null &&
        !busy;
    const canSubmitDelete = reason.trim().length > 0 && turnstileToken !== null && !busy;

    const isDirty =
        !success &&
        (mode === "edit"
            ? editHasChanges || uploadQueue.length > 0 || notes.trim().length > 0
            : reason.trim().length > 0);

    // Queues a file for upload; `target` decides whether the result becomes
    // the heading image or another media row.
    const queueUpload = (file, target) => {
        setError(null);
        setSuccess(null);
        const validationError = validateImageFile(file, cfg);
        if (validationError) {
            setError(validationError);
            return;
        }
        const job = { uid: `job-${(jobUidRef.current += 1)}`, target, file };
        // A second heading pick replaces one still waiting in the queue;
        // media files all queue up behind each other.
        if (target === "heading") {
            setUploadedImage(null);
            setUploadQueue((prev) => [...prev.filter((queued) => queued.target !== "heading"), job]);
            return;
        }
        setUploadQueue((prev) => [...prev, job]);
    };

    const handleClearImage = () => {
        if (busy) return;
        setUploadQueue((prev) => prev.filter((job) => job.target !== "heading"));
        setUploadedImage(null);
        setError(null);
    };

    const handleExistingMediaChange = (uid, patch) => {
        setExistingMedia((prev) => prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
    };

    const handleToggleExistingMediaDelete = (uid) => {
        if (busy) return;
        setExistingMedia((prev) => prev.map((item) => (item.uid === uid ? { ...item, deleted: !item.deleted } : item)));
    };

    const handleNewMediaChange = (uid, patch) => {
        setNewMedia((prev) => prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
    };

    const handleNewMediaRemove = (uid) => {
        if (busy) return;
        setNewMedia((prev) => prev.filter((item) => item.uid !== uid));
    };

    // Validate the active mode and open the confirmation modal; nothing is
    // sent until the user confirms.
    const handleSubmit = (e) => {
        e.preventDefault();
        if (mode === "edit" ? !canSubmitEdit : !canSubmitDelete) return;
        setError(null);
        setConfirmOpen(true);
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        setError(null);

        if (mode === "edit") {
            if (!canSubmitEdit) return; // re-check; state may have changed
            setBusy("submitting");
            try {
                const payload = {
                    target_id: event.event_id,
                    changes: editChanges,
                    image_action: imageAction,
                    notes: notes.trim(),
                };
                if (uploadedImage) {
                    payload.new_image = { image_id: uploadedImage.id, file_name: uploadedImage.file_name };
                }
                if (newMedia.length > 0) {
                    payload.new_media = newMedia.map(mediaToPayload);
                }
                if (mediaChanges.edits.length > 0) {
                    payload.edited_media = mediaChanges.edits;
                }
                if (mediaChanges.deletes.length > 0) {
                    payload.deleted_media = mediaChanges.deletes;
                }
                const changedFields = Object.keys(editChanges).map((field) => FIELD_LABELS[field] ?? field);
                if (imageAction === "replace") changedFields.push("heading image");
                if (imageAction === "remove") changedFields.push("image removal");
                if (payload.new_media) changedFields.push("new media");
                if (payload.edited_media) changedFields.push("media details");
                if (payload.deleted_media) changedFields.push("media removals");
                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "edit",
                    payload,
                    imageIds: [
                        ...(uploadedImage ? [uploadedImage.id] : []),
                        ...newMedia.filter((item) => item.kind === "upload").map((item) => item.media_id),
                    ],
                    summary: changedFields.length
                        ? `Update the ${changedFields.join(", ")} on '${event.event_name}'`
                        : `Edit the event '${event.event_name}'`,
                });
                saveSuggestionId(result.id);
                setSuccess(result);
            } catch (err) {
                LOG_ERROR("Submit failed", err);
                setError(`Submission failed: ${err.message}`);
            } finally {
                setBusy(null);
                turnstileResetRef.current?.();
            }
        } else {
            if (!canSubmitDelete) return; // re-check; state may have changed
            setBusy("submitting");
            try {
                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "delete",
                    payload: {
                        target_id: event.event_id,
                        reason: reason.trim(),
                    },
                    summary: `Remove the event '${event.event_name}'`,
                });
                saveSuggestionId(result.id);
                setSuccess(result);
            } catch (err) {
                LOG_ERROR("Submit failed", err);
                setError(`Submission failed: ${err.message}`);
            } finally {
                setBusy(null);
                turnstileResetRef.current?.();
            }
        }
    };

    const handleModeChange = (newMode) => {
        if (busy || success) return;
        setMode(newMode);
        setError(null);
    };

    const back = { to: `/view/${event.event_id}`, label: "Back to Event" };

    if (cfgError) {
        return (
            <Page back={back}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={back} />;

    const headingPreview = localPreviewUrl ?? uploadedImage?.urls?.preview;
    const uploadProps = { cfg, uploadQueue, isVerified: turnstileToken !== null, busy };

    return (
        <Page
            back={back}
            title={`Suggest a Change to ${event.event_name}`}
            description="An admin reviews every suggestion before anything changes on the site."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title={mode === "edit" ? "Submit edit?" : "Request removal?"}
                message={
                    mode === "edit" ? (
                        <>
                            Submit your edit suggestion for <strong>{event.event_name}</strong>?
                        </>
                    ) : (
                        <>
                            Request removal of <strong>{event.event_name}</strong>? An admin will review the request
                            before anything is removed.
                        </>
                    )
                }
                confirmLabel={mode === "edit" ? "Submit" : "Request Removal"}
                danger={mode === "delete"}
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={mode}
                onChange={(_event, next) => next && handleModeChange(next)}
                aria-label="Kind of change"
                sx={{ mb: 3 }}
            >
                <ToggleButton value="edit" sx={{ px: 2 }}>
                    Edit
                </ToggleButton>
                <ToggleButton value="delete" sx={{ px: 2 }}>
                    Remove
                </ToggleButton>
            </ToggleButtonGroup>

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                {mode === "edit" ? (
                    <>
                        <EventFields
                            idPrefix="edit"
                            fields={{
                                name: [name, setName],
                                date: [date, setDate],
                                place: [place, setPlace],
                                city: [city, setCity],
                                country: [country, setCountry],
                                latitude: [latitude, setLatitude],
                                longitude: [longitude, setLongitude],
                            }}
                            types={types}
                            onToggleType={toggleType}
                            disabled={!!busy}
                        />

                        <HeadingImageInput
                            {...uploadProps}
                            idPrefix="edit"
                            previewSrc={headingPreview}
                            placeholder={
                                event.urlThumb
                                    ? "Drop a replacement image, or click to browse"
                                    : "Drop an image, or click to browse"
                            }
                            onSelect={(file) => queueUpload(file, "heading")}
                            onClear={handleClearImage}
                            source={
                                (event.urlThumb || headingPreview) && !removeImage
                                    ? [imageSource, setImageSource]
                                    : undefined
                            }
                            current={
                                event.urlThumb &&
                                !headingPreview && (
                                    <Box
                                        sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2, mb: 2 }}
                                    >
                                        <Box
                                            component="img"
                                            src={event.urlThumb}
                                            alt="Current heading"
                                            sx={{
                                                display: "block",
                                                maxWidth: 200,
                                                maxHeight: 120,
                                                borderRadius: 1,
                                                opacity: removeImage ? 0.5 : 1,
                                            }}
                                        />
                                        <FormControlLabel
                                            label="Remove this image"
                                            control={
                                                <Checkbox
                                                    size="small"
                                                    checked={removeImage}
                                                    onChange={(e) => setRemoveImage(e.target.checked)}
                                                />
                                            }
                                            disabled={!!busy}
                                        />
                                    </Box>
                                )
                            }
                        />

                        {existingMedia.length > 0 && (
                            <div>
                                <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500, mb: 1.5 }}>
                                    Current Media ({existingMedia.length})
                                </Typography>
                                <MediaList
                                    items={existingMedia}
                                    onChange={handleExistingMediaChange}
                                    onRemove={handleToggleExistingMediaDelete}
                                    mode="existing"
                                    disabled={!!busy}
                                />
                            </div>
                        )}

                        <NewMediaInput
                            {...uploadProps}
                            title="New Media"
                            items={newMedia}
                            onChange={handleNewMediaChange}
                            onRemove={handleNewMediaRemove}
                            onAddLink={() => setNewMedia((prev) => [...prev, emptyLinkDraft()])}
                            onSelect={(file) => queueUpload(file, "media")}
                            isIncomplete={mediaIncomplete}
                        />

                        <TextInput
                            id="edit-notes"
                            label="Notes for the reviewer"
                            multiline
                            minRows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            inputProps={{ maxLength: 2000 }}
                        />
                    </>
                ) : (
                    <TextInput
                        id="delete-reason"
                        label="Reason"
                        required
                        multiline
                        minRows={3}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        inputProps={{ maxLength: 2000 }}
                    />
                )}

                {turnstileEnabled && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                <Box>
                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        color={mode === "edit" ? "primary" : "error"}
                        loading={busy === "submitting"}
                        loadingPosition="start"
                        disabled={mode === "edit" ? !canSubmitEdit : !canSubmitDelete}
                    >
                        {busy === "submitting" ? "Submitting…" : mode === "edit" ? "Submit Edit" : "Request Removal"}
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
