import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TurnstileWidget from "../components/TurnstileWidget";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import Page, { Loading } from "../components/Page";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import { fetchPublicConfig, submitSuggestion } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { LOG_ERROR } from "../utils/debug";

const BACK = { to: "/", label: "Back to Map" };

export default function Suggestion() {
    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");

    const [turnstileToken, setTurnstileToken] = useState(null);
    const turnstileResetRef = useRef(null);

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

    useEffect(() => {
        if (cfg && cfg.turnstile_enabled === false) {
            setTurnstileToken("");
        }
    }, [cfg]);

    const canSubmit = message.trim().length > 0 && turnstileToken !== null && !busy;
    const isDirty = !success && (subject.trim().length > 0 || message.trim().length > 0);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        setError(null);
        setConfirmOpen(true);
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        if (!canSubmit) return;
        setError(null);
        setBusy("submitting");
        try {
            const payload = {
                suggestion_type: "general",
                subject: subject.trim(),
                message: message.trim(),
            };
            const result = await submitSuggestion({
                token: turnstileToken,
                kind: "new",
                payload,
                summary: `General suggestion: ${payload.subject || payload.message}`,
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

    return (
        <Page
            back={BACK}
            title="General Suggestion"
            description="Have feedback or an idea about Doki's World Tour? Send it here."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title="Submit suggestion?"
                message="Send your suggestion to the admins for review?"
                confirmLabel="Submit"
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                <TextInput
                    id="suggestion-subject"
                    label="Subject (optional)"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    inputProps={{ maxLength: 200 }}
                />

                <TextInput
                    id="suggestion-message"
                    label="Message"
                    required
                    multiline
                    minRows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    inputProps={{ maxLength: 5000 }}
                />

                {cfg.turnstile_enabled !== false && (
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
                        loading={busy === "submitting"}
                        loadingPosition="start"
                        disabled={!canSubmit}
                    >
                        {busy === "submitting" ? "Submitting…" : "Submit Suggestion"}
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
