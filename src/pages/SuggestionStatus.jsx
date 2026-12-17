import { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import Page, { Loading } from "../components/Page";
import TextInput from "../components/TextInput";
import { fetchSuggestionStatuses } from "../utils/contentApi";
import {
    isValidSuggestionId,
    loadSavedSuggestions,
    removeSuggestionId,
    saveSuggestionId,
} from "../utils/suggestionIds";
import { capitalize } from "../utils/textUtils";
import { siteName } from "../config";
import { LOG_ERROR } from "../utils/debug";

const STATUS_MEANINGS = {
    pending: "Waiting for review.",
    approved: "Accepted! The change is being worked on.",
    completed: "Done, the change is live on the site.",
    rejected: "Not accepted.",
};

const STATUS_COLORS = {
    pending: "warning",
    approved: "info",
    completed: "success",
    rejected: "error",
};

const KIND_LABELS = {
    new: "New",
    edit: "Edit",
    delete: "Deletion",
};

const formatDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/**
 * One suggestion in the list.
 * @param {object} props
 * @param {string} props.id
 * @param {object} [props.suggestion] - what the server returned for the id, once loaded
 * @param {boolean} props.isMissing - the server doesn't know the id
 * @param {boolean} props.loading
 * @param {() => void} props.onRemove
 */
function SuggestionRow({ id, suggestion, isMissing, loading, onRemove }) {
    let meaning = loading ? "Checking…" : "Status unavailable.";
    if (suggestion) {
        meaning = STATUS_MEANINGS[suggestion.status] ?? "";
    } else if (isMissing) {
        meaning = "It may have been removed by an admin, belong to another site, or the id is invalid.";
    }

    return (
        <Box component="li" sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                {(suggestion || isMissing) && (
                    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 1 }}>
                        <Chip
                            size="small"
                            variant="outlined"
                            color={STATUS_COLORS[suggestion?.status] ?? "default"}
                            label={capitalize(suggestion?.status ?? "not found")}
                        />
                        {suggestion && (
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                {KIND_LABELS[suggestion.kind] ?? suggestion.kind}
                            </Typography>
                        )}
                    </Box>
                )}

                {suggestion?.summary && (
                    <Typography sx={{ fontWeight: 500, whiteSpace: "pre-wrap" }}>{suggestion.summary}</Typography>
                )}
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {meaning}
                </Typography>

                {suggestion?.admin_context && (
                    <Box sx={{ my: 1, pl: 1.5, borderLeft: 2, borderColor: "divider" }}>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            Admin feedback
                        </Typography>
                        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                            {suggestion.admin_context}
                        </Typography>
                    </Box>
                )}

                <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
                    {suggestion && (
                        <>
                            Submitted {formatDate(suggestion.submitted_at)}
                            {suggestion.updated_at !== suggestion.submitted_at && (
                                <> · Updated {formatDate(suggestion.updated_at)}</>
                            )}{" "}
                            ·{" "}
                        </>
                    )}
                    <code>{id}</code>
                </Typography>
            </Box>
            <IconButton
                size="small"
                onClick={onRemove}
                aria-label={`Remove ${id} from this list`}
                title="Remove from this list (doesn't delete the suggestion)"
            >
                <Close fontSize="small" />
            </IconButton>
        </Box>
    );
}

export default function SuggestionStatus() {
    const [entries, setEntries] = useState([]);
    const [statuses, setStatuses] = useState({});
    const [notFound, setNotFound] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [manualId, setManualId] = useState("");
    const [manualError, setManualError] = useState(null);
    const [adding, setAdding] = useState(false);

    const refresh = useCallback(async (ids) => {
        if (!ids.length) {
            setStatuses({});
            setNotFound([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const data = await fetchSuggestionStatuses(ids);
            const byId = {};
            for (const suggestion of data.suggestions) {
                byId[suggestion.id] = suggestion;
            }
            setStatuses(byId);
            setNotFound(data.not_found);
        } catch (err) {
            LOG_ERROR("Failed to fetch suggestion statuses", err);
            setError(`Failed to load statuses: ${err.message}`);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const saved = loadSavedSuggestions();
        setEntries(saved);
        refresh(saved.map((entry) => entry.id));
    }, [refresh]);

    const handleManualAdd = async (e) => {
        e.preventDefault();
        const id = manualId.trim();
        if (!id || adding) return;
        if (!isValidSuggestionId(id)) {
            setManualError("That doesn't look like a valid suggestion id (letters, digits, - and _ only).");
            return;
        }
        if (entries.some((entry) => entry.id === id)) {
            setManualError("That suggestion is already in your list.");
            return;
        }
        setManualError(null);
        setAdding(true);
        try {
            // Look the id up before saving it. The lookup is scoped to this
            // site server-side, so ids from another site come back not_found.
            const data = await fetchSuggestionStatuses([id]);
            const suggestion = data.suggestions.find((s) => s.id === id);
            if (!suggestion) {
                setManualError(
                    `No ${siteName} suggestion was found with that id. It may belong to another site, have been removed, or the id is wrong.`,
                );
                return;
            }
            const updated = saveSuggestionId(id);
            setEntries(updated);
            setStatuses((prev) => ({ ...prev, [id]: suggestion }));
            setManualId("");
        } catch (err) {
            LOG_ERROR("Failed to look up suggestion", err);
            setManualError(`Lookup failed: ${err.message}`);
        } finally {
            setAdding(false);
        }
    };

    const handleRemove = (id) => {
        const updated = removeSuggestionId(id);
        setEntries(updated);
        setStatuses((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
        });
        setNotFound((prev) => prev.filter((missingId) => missingId !== id));
    };

    const handleRefresh = () => {
        if (loading) return;
        refresh(entries.map((entry) => entry.id));
    };

    const isFirstLoad = loading && Object.keys(statuses).length === 0;

    return (
        <Page
            back={{ to: "/", label: "Back to Map" }}
            title="My Suggestions"
            description="Suggestions sent from this device. Removing one only clears it from this list; the admins still have it."
            action={
                entries.length > 0 && (
                    <Button onClick={handleRefresh} loading={loading} loadingPosition="start" sx={{ flexShrink: 0 }}>
                        {loading ? "Refreshing…" : "Refresh"}
                    </Button>
                )
            }
        >
            <Stack spacing={3}>
                {error && <Alert severity="error">{error}</Alert>}

                {entries.length === 0 && !loading && <Typography>No saved suggestions yet.</Typography>}

                {entries.length > 0 && isFirstLoad && <Loading>Checking suggestion statuses…</Loading>}

                {entries.length > 0 && !isFirstLoad && (
                    <Stack
                        component="ul"
                        spacing={2}
                        divider={<Divider component="li" aria-hidden />}
                        sx={{ m: 0, p: 0, listStyle: "none" }}
                    >
                        {entries.map(({ id }) => (
                            <SuggestionRow
                                key={id}
                                id={id}
                                suggestion={statuses[id]}
                                isMissing={notFound.includes(id)}
                                loading={loading}
                                onRemove={() => handleRemove(id)}
                            />
                        ))}
                    </Stack>
                )}

                <Box component="form" onSubmit={handleManualAdd} sx={{ display: "flex", gap: 1.5 }}>
                    <TextInput
                        id="status-add-id"
                        label="Track another suggestion"
                        helperText={
                            manualError ??
                            `The reference ID of a ${siteName} suggestion, such as one from another device`
                        }
                        error={!!manualError}
                        value={manualId}
                        onChange={(e) => {
                            setManualId(e.target.value);
                            setManualError(null);
                        }}
                        placeholder="sug_…"
                        inputProps={{ maxLength: 64 }}
                    />
                    <Button
                        type="submit"
                        variant="contained"
                        loading={adding}
                        disabled={manualId.trim().length === 0 || loading}
                        sx={{ height: 56, flexShrink: 0 }}
                    >
                        Add
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
