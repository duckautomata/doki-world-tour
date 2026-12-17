import { useCallback } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import ConfirmSubmitModal from "./ConfirmSubmitModal";

/**
 * Renders a confirmation modal when the user tries to navigate away (in-app or
 * via browser unload) while `when` is true. Pair with form pages that have
 * unsaved input so the user doesn't lose work by misclicking a back link.
 *
 * @param {Object} props
 * @param {boolean} props.when - True while the form has unsaved changes.
 * @param {string} [props.title]
 * @param {string} [props.message]
 */
export default function UnsavedChangesGuard({
    when,
    title = "Discard changes?",
    message = "You've made changes on this page. Leaving now will discard them.",
}) {
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname,
    );

    useBeforeUnload(
        useCallback(
            (e) => {
                if (!when) return;
                e.preventDefault();
                e.returnValue = "";
            },
            [when],
        ),
    );

    return (
        <ConfirmSubmitModal
            open={blocker.state === "blocked"}
            title={title}
            message={message}
            cancelLabel="Stay on page"
            confirmLabel="Discard & leave"
            danger
            onCancel={() => blocker.reset?.()}
            onConfirm={() => blocker.proceed?.()}
        />
    );
}
