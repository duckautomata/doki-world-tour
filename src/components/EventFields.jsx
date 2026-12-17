import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import { EVENT_TYPES } from "../utils/dataLoader";
import TextInput from "./TextInput";

/**
 * The fields that describe an event, shared by the add and edit forms.
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {Record<"name" | "date" | "place" | "city" | "country" | "latitude" | "longitude", [string, (value: string) => void]>} props.fields
 *   each field's value and setter. Without `latitude` and `longitude` the form doesn't ask for them.
 * @param {string[]} props.types
 * @param {(type: string) => void} props.onToggleType
 * @param {boolean} [props.canBeEmpty] - lets the form be sent with the required fields empty
 * @param {boolean} [props.disabled] - for the checkboxes, while the form is uploading or sending
 */
export default function EventFields({ idPrefix, fields, types, onToggleType, canBeEmpty = false, disabled }) {
    const bind = (key) => {
        const [value, setValue] = fields[key];
        return { id: `${idPrefix}-${key}`, value, onChange: (e) => setValue(e.target.value) };
    };
    // The label keeps its asterisk either way. This only decides whether the browser holds the form back.
    const required = !canBeEmpty;

    return (
        <>
            <TextInput label="Event Name" required inputProps={{ maxLength: 200, required }} {...bind("name")} />

            <FormControl component="fieldset" required disabled={disabled}>
                <FormLabel component="legend" sx={{ "&.Mui-focused": { color: "text.secondary" } }}>
                    Event Type
                </FormLabel>
                <FormGroup row>
                    {EVENT_TYPES.map((type) => (
                        <FormControlLabel
                            key={type}
                            label={type}
                            // Or every option would get an asterisk of its own.
                            required={false}
                            control={
                                <Checkbox
                                    size="small"
                                    checked={types.includes(type)}
                                    onChange={() => onToggleType(type)}
                                />
                            }
                        />
                    ))}
                </FormGroup>
            </FormControl>

            <TextInput
                label="Date"
                type="date"
                helperText="The day Doki appeared"
                required
                inputProps={{ required }}
                {...bind("date")}
            />
            <TextInput
                label="Venue"
                helperText="Such as Los Angeles Convention Center"
                inputProps={{ maxLength: 200 }}
                {...bind("place")}
            />
            <TextInput label="City" required inputProps={{ maxLength: 100, required }} {...bind("city")} />
            <TextInput label="Country" required inputProps={{ maxLength: 100, required }} {...bind("country")} />

            {fields.latitude && (
                <>
                    <TextInput
                        label="Latitude"
                        helperText="From -90 to 90. Right-click the venue on Google Maps to copy its coordinates."
                        required
                        inputProps={{ maxLength: 32, inputMode: "decimal" }}
                        {...bind("latitude")}
                    />
                    <TextInput
                        label="Longitude"
                        helperText="From -180 to 180"
                        required
                        inputProps={{ maxLength: 32, inputMode: "decimal" }}
                        {...bind("longitude")}
                    />
                </>
            )}
        </>
    );
}
