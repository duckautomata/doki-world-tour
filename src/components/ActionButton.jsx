import { useEffect, useState } from "react";
import Button from "@mui/material/Button";

/**
 * A button for something that can take a moment. It shows a spinner and can't be clicked again until that's done.
 *
 * @param {object} props - `props` not listed here go to the Button
 * @param {() => Promise<boolean>} props.onClick - does the work, and resolves to whether it succeeded
 * @param {string} [props.doneLabel] - shown for two seconds after it succeeds
 * @param {import("react").ReactNode} props.children
 */
export default function ActionButton({ onClick, doneLabel, children, ...props }) {
    const [status, setStatus] = useState("idle"); // "idle" | "loading" | "done"

    useEffect(() => {
        if (status !== "done") return undefined;
        const timer = setTimeout(() => setStatus("idle"), 2000);
        return () => clearTimeout(timer);
    }, [status]);

    const handleClick = async () => {
        setStatus("loading");
        const succeeded = await onClick();
        setStatus(succeeded ? "done" : "idle");
    };

    return (
        <Button loading={status === "loading"} onClick={handleClick} {...props}>
            {status === "done" && doneLabel ? doneLabel : children}
        </Button>
    );
}
