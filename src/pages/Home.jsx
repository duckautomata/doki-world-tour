import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MuiLink from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { useAppStore } from "../store/store";
import { groupByCity, EVENT_TYPES } from "../utils/dataLoader";
import WorldMap from "../components/WorldMap";
import DateRangeSlider from "../components/DateRangeSlider";
import CitySheet from "../components/CitySheet";
import EventCard from "../components/EventCard";
import SearchInput from "../components/SearchInput";
import SelectInput from "../components/SelectInput";

/**
 * @typedef {import("../store/types").EventData} EventData
 */

/**
 * The map home page: search, date range, country and event-type filters, the
 * Equal Earth world map with one marker per city, and a collapsible card
 * list of the filtered events.
 *
 * @param {Object} props
 * @param {EventData[]} props.data all events, sorted by date ascending
 */
export default function Home({ data }) {
    const searchText = useAppStore((state) => state.searchText);
    const setSearchText = useAppStore((state) => state.setSearchText);
    const dateRange = useAppStore((state) => state.dateRange);
    const setDateRange = useAppStore((state) => state.setDateRange);
    const filterCountry = useAppStore((state) => state.filterCountry);
    const setFilterCountry = useAppStore((state) => state.setFilterCountry);
    const filterEventType = useAppStore((state) => state.filterEventType);
    const setFilterEventType = useAppStore((state) => state.setFilterEventType);
    const selectedCityKey = useAppStore((state) => state.selectedCityKey);
    const setSelectedCityKey = useAppStore((state) => state.setSelectedCityKey);
    const showList = useAppStore((state) => state.showList);
    const setShowList = useAppStore((state) => state.setShowList);

    const mapSectionRef = useRef(null);

    // data is sorted by date ascending, so the timeline bounds are the ends.
    const [minDate, maxDate] = useMemo(() => {
        if (!data.length) return [0, 0];
        return [data[0].dateValue, data[data.length - 1].dateValue];
    }, [data]);

    const [rangeStart, rangeEnd] = dateRange ?? [minDate, maxDate];

    const countries = useMemo(() => {
        const set = new Set();
        data.forEach((e) => {
            if (e.country) set.add(e.country);
        });
        return Array.from(set).sort();
    }, [data]);

    const filtered = useMemo(() => {
        const query = searchText.trim().toLowerCase();
        return data.filter((e) => {
            if (e.dateValue < rangeStart || e.dateValue > rangeEnd) return false;
            if (filterCountry && e.country !== filterCountry) return false;
            if (filterEventType && !e.eventTypes.includes(filterEventType)) return false;
            if (!query) return true;
            return [e.event_name, e.place, e.city, e.country, e.eventTypes.join(" ")].some(
                (field) => field && field.toLowerCase().includes(query),
            );
        });
    }, [data, searchText, filterCountry, filterEventType, rangeStart, rangeEnd]);

    const groups = useMemo(() => groupByCity(filtered), [filtered]);
    const selectedGroup = groups.find((g) => g.key === selectedCityKey) ?? null;

    // Drop a stale selection when filtering removes that city's marker.
    useEffect(() => {
        if (selectedCityKey && !groups.some((g) => g.key === selectedCityKey)) {
            setSelectedCityKey(null);
        }
    }, [groups, selectedCityKey, setSelectedCityKey]);

    const hasActiveFilters =
        searchText.trim().length > 0 || dateRange !== null || filterCountry !== "" || filterEventType !== "";

    const resetFilters = () => {
        setSearchText("");
        setDateRange(null);
        setFilterCountry("");
        setFilterEventType("");
    };

    const showOnMap = (event) => {
        setSelectedCityKey(`${event.city}|${event.country}`);
        mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
        <>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "minmax(0, 1fr) 200px 200px" },
                    gap: 2,
                    mb: 2,
                }}
            >
                <SearchInput
                    placeholder="Search events, venues, cities..."
                    value={searchText}
                    onChange={setSearchText}
                    sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}
                />
                <SelectInput
                    id="filter-type"
                    label="Event type"
                    size="small"
                    value={filterEventType}
                    onChange={(e) => setFilterEventType(e.target.value)}
                >
                    <option value="">All types</option>
                    {EVENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                            {type}
                        </option>
                    ))}
                </SelectInput>
                <SelectInput
                    id="filter-country"
                    label="Country"
                    size="small"
                    value={filterCountry}
                    onChange={(e) => setFilterCountry(e.target.value)}
                >
                    <option value="">All countries</option>
                    {countries.map((country) => (
                        <option key={country} value={country}>
                            {country}
                        </option>
                    ))}
                </SelectInput>
            </Box>

            {minDate < maxDate && (
                <DateRangeSlider
                    min={minDate}
                    max={maxDate}
                    value={[rangeStart, rangeEnd]}
                    onChange={(range) => setDateRange(range[0] === minDate && range[1] === maxDate ? null : range)}
                />
            )}

            {/* As tall as the button, so the map doesn't move when it comes and goes. */}
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 31, mb: 1 }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Showing {filtered.length} of {data.length} events
                </Typography>
                {hasActiveFilters && (
                    <Button size="small" onClick={resetFilters}>
                        Reset filters
                    </Button>
                )}
            </Box>

            <Box
                component="section"
                ref={mapSectionRef}
                sx={{
                    position: "relative",
                    height: { xs: "clamp(320px, 55vh, 520px)", sm: "clamp(340px, 62vh, 640px)" },
                    overflow: "hidden",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    // Below the sticky header when "Show on map" scrolls here.
                    scrollMarginTop: 96,
                }}
            >
                <WorldMap groups={groups} selectedKey={selectedCityKey} onSelect={setSelectedCityKey} />
                {selectedGroup && <CitySheet group={selectedGroup} onClose={() => setSelectedCityKey(null)} />}
            </Box>

            <Box component="section" sx={{ mt: 3 }}>
                <Button
                    variant="outlined"
                    onClick={() => setShowList(!showList)}
                    aria-expanded={showList}
                    endIcon={showList ? <ExpandLess /> : <ExpandMore />}
                >
                    {showList ? "Hide event list" : `Show event list (${filtered.length})`}
                </Button>
                {showList &&
                    (filtered.length === 0 ? (
                        <Typography sx={{ mt: 3 }}>
                            No events match the current filters. Know one that&apos;s missing?{" "}
                            <MuiLink component={Link} to="/add">
                                Suggest it!
                            </MuiLink>
                        </Typography>
                    ) : (
                        <Box
                            sx={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))",
                                columnGap: 3,
                                rowGap: 4,
                                mt: 3,
                            }}
                        >
                            {filtered.map((e) => (
                                <EventCard key={e.event_id} event={e} onShowOnMap={() => showOnMap(e)} />
                            ))}
                        </Box>
                    ))}
            </Box>
        </>
    );
}
