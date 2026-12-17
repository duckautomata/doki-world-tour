import { useId } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";

/**
 * A yes/no question, asked before a suggestion form actually submits and
 * before leaving one with unsaved input.
 *
 * @param {Object} props
 * @param {boolean} props.open - Whether the modal is visible.
 * @param {string} [props.title]
 * @param {import("react").ReactNode} [props.message]
 * @param {string} [props.confirmLabel]
 * @param {string} [props.cancelLabel]
 * @param {boolean} [props.danger] - Style the confirm button as destructive.
 * @param {() => void} props.onConfirm
 * @param {() => void} props.onCancel
 */
export default function ConfirmSubmitModal({
    open,
    title = "Submit suggestion?",
    message = "Your suggestion will be sent for review.",
    confirmLabel = "Submit",
    cancelLabel = "Cancel",
    danger = false,
    onConfirm,
    onCancel,
}) {
    const titleId = useId();

    return (
        <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth aria-labelledby={titleId}>
            <DialogTitle id={titleId}>{title}</DialogTitle>
            <DialogContent>
                <DialogContentText sx={{ overflowWrap: "anywhere" }}>{message}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button color="inherit" onClick={onCancel}>
                    {cancelLabel}
                </Button>
                <Button variant="contained" color={danger ? "error" : "primary"} onClick={onConfirm} autoFocus>
                    {confirmLabel}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
