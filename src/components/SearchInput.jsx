import IconButton from "@mui/material/IconButton";
import OutlinedInput from "@mui/material/OutlinedInput";
import Clear from "@mui/icons-material/Clear";
import Search from "@mui/icons-material/Search";

/**
 * The search box above a grid, with a button to empty it.
 * @param {object} props
 * @param {string} props.placeholder - also its name for screen readers
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 */
export default function SearchInput({ placeholder, value, onChange, sx }) {
    return (
        <OutlinedInput
            fullWidth
            size="small"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            inputProps={{ "aria-label": placeholder.replace(/\.+$/, "") }}
            startAdornment={<Search fontSize="small" sx={{ mr: 1, color: "text.secondary" }} />}
            endAdornment={
                value && (
                    <IconButton size="small" edge="end" onClick={() => onChange("")} aria-label="Clear search">
                        <Clear fontSize="small" />
                    </IconButton>
                )
            }
            sx={sx}
        />
    );
}
