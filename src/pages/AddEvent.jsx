import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import EventFields from "../components/EventFields";
import { HeadingImageInput, NewMediaInput } from "../components/EventUploads";
import Page, { Loading } from "../components/Page";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import Thumb from "../components/Thumb";
import TurnstileWidget from "../components/TurnstileWidget";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import { fetchPublicConfig, uploadImage, submitSuggestion, validateImageFile } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { formatEventDate, isoToCsvDate, parseEventDate, EVENT_TYPES } from "../utils/dataLoader";
import { emptyLinkDraft, isMediaComplete, mediaToPayload, uploadToDraft } from "../utils/mediaDrafts";
import { LOG_ERROR } from "../utils/debug";

const BACK = { to: "/", label: "Back to Map" };

/** A date field's YYYY-MM-DD value the way dates read on the rest of the site. */
const formatIsoDate = (iso) => formatEventDate(parseEventDate(isoToCsvDate(iso)));

export default function AddEvent() {
    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [name, setName] = useState("");
    const [types, setTypes] = useState([]);
    const [date, setDate] = useState("");
    const [place, setPlace] = useState("");
    const [city, setCity] = useState("");
    const [country, setCountry] = useState("");
    const [notes, setNotes] = useState("");

    // Entries queued with "Add to list". The whole batch goes out as ONE
    // suggestion (one Turnstile token, one reference id) so people adding a
    // tour's worth of events don't have to submit N separate forms.
    const [batch, setBatch] = useState([]);

    // Events have a single heading image; picking a new file replaces any
    // previously uploaded one.
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    const [uploadedImage, setUploadedImage] = useState(null);
    const [imageSource, setImageSource] = useState("");

    // Links and uploaded files shown on the event's view page.
    const [media, setMedia] = useState([]);

    // One queue for every file the form uploads (the heading image and media
    // alike) so only one Turnstile token is ever in flight.
    const [uploadQueue, setUploadQueue] = useState([]); // [{ target: "heading" | "media", file }]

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
                } else {
                    setMedia((prev) => [...prev, uploadToDraft(result, job.file)]);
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

    // A link row with no URL or platform yet would be dropped silently on
    // submit, so it blocks the entry the same way a half-filled form does.
    const mediaIncomplete = media.some((item) => !isMediaComplete(item));

    // The entry currently in the form fields. "Valid" means submittable on
    // its own; "empty" means untouched (notes are batch-level, so excluded).
    // No coordinates here, admins geocode from the venue on review.
    const currentValid =
        name.trim().length > 0 &&
        types.length > 0 &&
        date.length > 0 &&
        city.trim().length > 0 &&
        country.trim().length > 0 &&
        !mediaIncomplete;
    const currentEmpty =
        name.trim().length === 0 &&
        types.length === 0 &&
        date.length === 0 &&
        place.trim().length === 0 &&
        city.trim().length === 0 &&
        country.trim().length === 0 &&
        uploadQueue.length === 0 &&
        uploadedImage === null &&
        imageSource.trim().length === 0 &&
        media.length === 0;

    // A valid in-progress entry is submitted along with the queue; a
    // half-filled one blocks submission so it can't be lost silently.
    const totalCount = batch.length + (currentValid ? 1 : 0);
    const canSubmit = totalCount > 0 && (currentValid || currentEmpty) && turnstileToken !== null && !busy;
    const canAddToList = currentValid && !busy;

    const isDirty = !success && (batch.length > 0 || notes.trim().length > 0 || !currentEmpty);

    const buildEntry = () => ({
        dateIso: date,
        name: name.trim(),
        // Canonical display order regardless of click order.
        types: EVENT_TYPES.filter((t) => types.includes(t)),
        place: place.trim(),
        city: city.trim(),
        country: country.trim(),
        uploadedImage,
        imageSource: imageSource.trim(),
        media,
    });

    const clearEntryFields = () => {
        setName("");
        setTypes([]);
        setDate("");
        setPlace("");
        setCity("");
        setCountry("");
        setUploadQueue([]);
        setUploadedImage(null);
        setImageSource("");
        setMedia([]);
        setError(null);
    };

    const handleAddToList = () => {
        if (!canAddToList) return;
        setBatch((prev) => [...prev, buildEntry()]);
        clearEntryFields();
    };

    const handleRemoveEntry = (index) => {
        if (busy) return;
        setBatch((prev) => prev.filter((_, i) => i !== index));
    };

    // Loads a queued entry back into the form for corrections.
    const handleEditEntry = (index) => {
        if (busy) return;
        if (!currentEmpty) {
            setError("Add or clear the entry you're working on before editing a queued one.");
            return;
        }
        const entry = batch[index];
        setName(entry.name);
        setTypes(entry.types);
        setDate(entry.dateIso);
        setPlace(entry.place);
        setCity(entry.city);
        setCountry(entry.country);
        setUploadedImage(entry.uploadedImage);
        setImageSource(entry.imageSource);
        setMedia(entry.media);
        setBatch((prev) => prev.filter((_, i) => i !== index));
        setError(null);
    };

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
        setImageSource("");
        setError(null);
    };

    const handleMediaChange = (uid, patch) => {
        setMedia((prev) => prev.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
    };

    const handleMediaRemove = (uid) => {
        if (busy) return;
        setMedia((prev) => prev.filter((item) => item.uid !== uid));
    };

    // Validate and open the confirmation modal; nothing is sent until the
    // user confirms.
    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        setError(null);
        setConfirmOpen(true);
    };

    const entryToPayload = (entry) => ({
        date: isoToCsvDate(entry.dateIso),
        event_name: entry.name,
        event_type: entry.types,
        place: entry.place,
        city: entry.city,
        country: entry.country,
        image_source: entry.imageSource,
        image: entry.uploadedImage
            ? { image_id: entry.uploadedImage.id, file_name: entry.uploadedImage.file_name }
            : null,
        media: entry.media.map(mediaToPayload),
    });

    const performSubmit = async () => {
        setConfirmOpen(false);
        if (!canSubmit) return; // re-check; state may have changed
        setError(null);
        setBusy("submitting");
        try {
            const entries = [...batch, ...(currentValid ? [buildEntry()] : [])];
            // A single entry keeps the original flat payload shape; a batch
            // nests them so admins see one reviewable unit.
            const payload =
                entries.length === 1
                    ? { ...entryToPayload(entries[0]), notes: notes.trim() }
                    : { events: entries.map(entryToPayload), notes: notes.trim() };
            const names = entries.map((entry) => `'${entry.name}'`);
            const result = await submitSuggestion({
                token: turnstileToken,
                kind: "new",
                payload,
                imageIds: entries.flatMap((entry) => [
                    ...(entry.uploadedImage ? [entry.uploadedImage.id] : []),
                    ...entry.media.filter((item) => item.kind === "upload").map((item) => item.media_id),
                ]),
                summary:
                    entries.length === 1
                        ? `Add the event ${names[0]}`
                        : `Add ${entries.length} events: ${names.join(", ")}`,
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
    };

    if (cfgError) {
        return (
            <Page back={BACK}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={BACK} />;

    const headingPreview = localPreviewUrl ?? uploadedImage?.urls?.preview;
    const uploadProps = { cfg, uploadQueue, isVerified: turnstileToken !== null, busy };

    return (
        <Page
            back={BACK}
            title="Suggest a New Event"
            description="A convention, concert, or other event Doki visited or is about to. An admin checks it before it's added to the map."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title="Submit suggestion?"
                message={
                    totalCount > 1 ? (
                        <>
                            Submit <strong>{totalCount} new events</strong> for review
                            {currentValid ? " (including the one still in the form)" : ""}?
                        </>
                    ) : (
                        <>
                            Submit the new event <strong>{currentValid ? name.trim() : batch[0]?.name}</strong> for
                            review?
                        </>
                    )
                }
                confirmLabel="Submit"
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                <EventFields
                    idPrefix="add"
                    fields={{
                        name: [name, setName],
                        date: [date, setDate],
                        place: [place, setPlace],
                        city: [city, setCity],
                        country: [country, setCountry],
                    }}
                    types={types}
                    onToggleType={toggleType}
                    // With events in the list, the form can stay empty.
                    canBeEmpty={batch.length > 0}
                    disabled={!!busy}
                />

                <HeadingImageInput
                    {...uploadProps}
                    idPrefix="add"
                    previewSrc={headingPreview}
                    placeholder="Drop an image, or click to browse"
                    onSelect={(file) => queueUpload(file, "heading")}
                    onClear={handleClearImage}
                    source={headingPreview ? [imageSource, setImageSource] : undefined}
                />

                <NewMediaInput
                    {...uploadProps}
                    title="VODs, Clips, Photos & Videos"
                    items={media}
                    onChange={handleMediaChange}
                    onRemove={handleMediaRemove}
                    onAddLink={() => setMedia((prev) => [...prev, emptyLinkDraft()])}
                    onSelect={(file) => queueUpload(file, "media")}
                    isIncomplete={mediaIncomplete}
                />

                <div>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                        <Button variant="outlined" onClick={handleAddToList} disabled={!canAddToList}>
                            Add to list
                        </Button>
                        {!currentEmpty && (
                            <Button onClick={clearEntryFields} disabled={!!busy}>
                                Clear entry
                            </Button>
                        )}
                    </Box>
                    {batch.length === 0 && (
                        <Typography variant="body2" sx={{ color: "text.secondary", mt: 1 }}>
                            To suggest several events, add each one to the list, then submit them together.
                        </Typography>
                    )}
                </div>

                {batch.length > 0 && (
                    <div>
                        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
                            Events in the list ({batch.length})
                        </Typography>
                        <Stack spacing={1.5} divider={<Divider flexItem />}>
                            {batch.map((entry, index) => (
                                <Box
                                    key={`${entry.name}-${entry.dateIso}-${index}`}
                                    sx={{ display: "flex", alignItems: "center", gap: 1.5 }}
                                >
                                    <Thumb
                                        src={entry.uploadedImage?.urls?.preview}
                                        name={entry.name}
                                        alt=""
                                        sx={{ width: 88, flexShrink: 0, fontSize: "1.25rem" }}
                                    />
                                    <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                                        <Typography sx={{ lineHeight: 1.3 }}>{entry.name}</Typography>
                                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                            {formatIsoDate(entry.dateIso)}, {entry.city}, {entry.country}
                                        </Typography>
                                    </Box>
                                    <Button
                                        size="small"
                                        onClick={() => handleEditEntry(index)}
                                        disabled={!!busy}
                                        aria-label={`Edit ${entry.name}`}
                                    >
                                        Edit
                                    </Button>
                                    <IconButton
                                        size="small"
                                        onClick={() => handleRemoveEntry(index)}
                                        disabled={!!busy}
                                        aria-label={`Remove ${entry.name}`}
                                    >
                                        <Close fontSize="small" />
                                    </IconButton>
                                </Box>
                            ))}
                        </Stack>
                    </div>
                )}

                <TextInput
                    id="add-notes"
                    label="Notes for the reviewer"
                    multiline
                    minRows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    inputProps={{ maxLength: 2000 }}
                />

                {turnstileEnabled && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                {batch.length > 0 && !currentEmpty && !currentValid && (
                    <Alert severity="info">
                        The entry you&apos;re working on is incomplete. Finish it or clear it before submitting.
                    </Alert>
                )}

                <Box>
                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        loading={busy === "submitting"}
                        loadingPosition="start"
                        disabled={!canSubmit}
                    >
                        {busy === "submitting"
                            ? "Submitting…"
                            : totalCount > 1
                              ? `Submit ${totalCount} Events`
                              : "Submit Suggestion"}
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
