import { styled } from "@mui/material/styles";
import { BORDER_PATH, GRATICULE_PATH, LAND_PATH, SPHERE_PATH } from "../utils/worldGeometry";

const Shapes = styled("g")(({ theme: { palette } }) => ({
    "& > path": { vectorEffect: "non-scaling-stroke" },
    "& > .map-sphere": { fill: palette.map.ocean, stroke: palette.divider },
    "& > .map-land": { fill: palette.map.land },
    "& > .map-graticule, & > .map-borders": { fill: "none", pointerEvents: "none" },
    "& > .map-graticule": { stroke: palette.map.graticule },
    "& > .map-borders": { stroke: palette.map.border, strokeWidth: 0.75 },
}));

/**
 * The oceans, land and borders under the markers of both maps. Goes inside an `<svg>`.
 * @param {object} props
 * @param {() => void} [props.onClick]
 */
export default function BaseMap({ onClick }) {
    return (
        <Shapes onClick={onClick}>
            <path className="map-sphere" d={SPHERE_PATH} />
            <path className="map-graticule" d={GRATICULE_PATH} />
            <path className="map-land" d={LAND_PATH} />
            <path className="map-borders" d={BORDER_PATH} />
        </Shapes>
    );
}
