import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Page from "./Page";

/**
 * Replaces a suggestion form once its suggestion has been sent.
 * @param {object} props
 * @param {string} props.id - the suggestion's reference id
 * @param {{ to: string, label: string }} props.back - where the visitor came from
 */
export default function SuggestionSent({ id, back }) {
    return (
        <Page
            title="Thanks!"
            description={
                <>
                    Your suggestion was sent for review. You can follow it under My Suggestions on this device, or with
                    the reference ID <code>{id}</code> on another one.
                </>
            }
        >
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                <Button component={Link} to="/my-suggestions" variant="contained">
                    View Status
                </Button>
                <Button component={Link} to={back.to} color="inherit">
                    {back.label}
                </Button>
            </Box>
        </Page>
    );
}
