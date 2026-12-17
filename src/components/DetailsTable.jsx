import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/**
 * Rows of a label and its value, with a line between them.
 * @param {object} props
 * @param {[label: string, value: React.ReactNode][]} props.rows - a row without a value is left out
 */
export default function DetailsTable({ rows }) {
    return (
        <Box component="dl" sx={{ m: 0, borderBottom: 1, borderColor: "divider" }}>
            {rows
                .filter(([, value]) => value)
                .map(([label, value]) => (
                    <Box
                        key={label}
                        sx={{
                            display: "grid",
                            gridTemplateColumns: "116px minmax(0, 1fr)",
                            gap: 2,
                            py: 1.25,
                            borderTop: 1,
                            borderColor: "divider",
                        }}
                    >
                        <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
                            {label}
                        </Typography>
                        <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>
                            {value}
                        </Typography>
                    </Box>
                ))}
        </Box>
    );
}
