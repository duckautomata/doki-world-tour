import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import Undo from "@mui/icons-material/Undo";
import { checkerboard } from "../theme";
import { PLATFORMS, detectPlatform } from "../utils/dataLoader";
import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

/**
 * @typedef {Object} MediaDraft a media row being edited in a suggestion form
 * @property {string} uid stable key for the row
 * @property {"link" | "upload"} kind
 * @property {string} description
 * @property {string} source link URL (links only)
 * @property {string} platform where the link is from (links only)
 * @property {string} credit who the upload should be credited to (uploads only)
 * @property {string} [media_id]
 * @property {string} [media_ext]
 * @property {string | null} [previewUrl] thumbnail for upload rows
 * @property {string} [fileName]
 * @property {boolean} [deleted] set on existing rows the user wants removed
 */

/**
 * Editable list of media rows shared by the add and edit suggestion forms.
 * Link rows carry a platform and a URL; upload rows carry a thumbnail and an
 * optional credit. In "existing" mode the remove button marks the row for
 * deletion (and can undo it) instead of dropping it from the list.
 *
 * @param {Object} props
 * @param {MediaDraft[]} props.items
 * @param {(uid: string, patch: Object) => void} props.onChange
 * @param {(uid: string) => void} props.onRemove
 * @param {"new" | "existing"} [props.mode]
 * @param {boolean} [props.disabled]
 */
export default function MediaList({ items, onChange, onRemove, mode = "new", disabled = false }) {
    if (items.length === 0) return null;

    return (
        <Stack spacing={2} divider={<Divider flexItem />}>
            {items.map((item) => {
                const label = item.description || item.fileName || item.source || item.media_id || "media";
                const isDeleted = !!item.deleted;
                const isLink = item.kind === "link";

                /** Everything a field needs apart from its width. */
                const field = (key, name, text, maxLength = 500) => ({
                    id: `${key}-${item.uid}`,
                    label: text,
                    size: "small",
                    value: item[key],
                    disabled,
                    inputProps: { maxLength, "aria-label": `${name} for ${label}` },
                    onChange: (e) => onChange(item.uid, { [key]: e.target.value }),
                });

                let removeLabel = `Remove ${label}`;
                let RemoveIcon = Close;
                if (mode === "existing") {
                    removeLabel = isDeleted ? `Undo deletion of ${label}` : `Mark ${label} for deletion`;
                    RemoveIcon = isDeleted ? Undo : DeleteOutlined;
                }

                return (
                    <Box key={item.uid} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
                        {!isLink && (
                            <Box
                                component="img"
                                src={item.previewUrl ?? undefined}
                                alt=""
                                loading="lazy"
                                sx={[
                                    checkerboard(14),
                                    {
                                        width: 64,
                                        height: 64,
                                        flexShrink: 0,
                                        borderRadius: 1,
                                        objectFit: "contain",
                                        opacity: isDeleted ? 0.5 : 1,
                                    },
                                ]}
                            />
                        )}

                        {isDeleted ? (
                            <Box sx={{ flex: 1, minWidth: 0, py: 0.5 }}>
                                <Typography variant="body2" noWrap sx={{ color: "text.secondary" }}>
                                    {label}
                                </Typography>
                                <Typography variant="body2" sx={{ color: "error.main" }}>
                                    Will request deletion
                                </Typography>
                            </Box>
                        ) : (
                            <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
                                {isLink && (
                                    <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.5 }}>
                                        <TextInput
                                            {...field("source", "Link", "Link")}
                                            // Filling the URL picks the platform for the user, but only
                                            // while they have not chosen one themselves.
                                            onChange={(e) =>
                                                onChange(item.uid, {
                                                    source: e.target.value,
                                                    platform: item.platform || detectPlatform(e.target.value),
                                                })
                                            }
                                        />
                                        <SelectInput
                                            {...field("platform", "Platform", "Platform")}
                                            inputProps={{ "aria-label": `Platform for ${label}` }}
                                            sx={{ width: { sm: 150 }, flexShrink: 0 }}
                                        >
                                            <option value="">-Pick one-</option>
                                            {PLATFORMS.map((platform) => (
                                                <option key={platform} value={platform}>
                                                    {platform}
                                                </option>
                                            ))}
                                        </SelectInput>
                                    </Box>
                                )}
                                <TextInput {...field("description", "Description", "Description")} />
                                {!isLink && (
                                    <TextInput {...field("credit", "Credit", "Credit")} placeholder="Link or @artist" />
                                )}
                            </Stack>
                        )}

                        <IconButton
                            size="small"
                            onClick={() => onRemove(item.uid)}
                            disabled={disabled}
                            aria-label={removeLabel}
                            title={removeLabel}
                            sx={{ mt: 0.5 }}
                        >
                            <RemoveIcon fontSize="small" />
                        </IconButton>
                    </Box>
                );
            })}
        </Stack>
    );
}
