import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActionButton from "./ActionButton";

/** A button whose work finishes when the test says so. */
const setup = (props) => {
    let finish;
    const onClick = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    render(
        <ActionButton onClick={onClick} {...props}>
            Copy
        </ActionButton>,
    );
    return { onClick, finish: (succeeded) => act(async () => finish(succeeded)) };
};

describe("ActionButton", () => {
    afterEach(() => vi.useRealTimers());

    it("shows a spinner and ignores clicks until the work is done", async () => {
        const { onClick, finish } = setup();
        const button = screen.getByRole("button", { name: "Copy" });
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

        fireEvent.click(button);
        expect(screen.getByRole("progressbar")).toBeInTheDocument();
        expect(button).toBeDisabled();

        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);

        await finish(true);
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
        expect(button).toBeEnabled();
    });

    it("shows the done label for a moment", async () => {
        vi.useFakeTimers();
        const { finish } = setup({ doneLabel: "Copied!" });

        fireEvent.click(screen.getByRole("button"));
        await finish(true);
        expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();

        act(() => vi.advanceTimersByTime(2000));
        expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    });

    it("goes back to its own label when the work fails", async () => {
        const { finish } = setup({ doneLabel: "Copied!" });

        fireEvent.click(screen.getByRole("button"));
        await finish(false);

        expect(screen.getByRole("button", { name: "Copy" })).toBeEnabled();
    });
});
