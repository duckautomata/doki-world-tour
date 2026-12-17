import { geoEqualEarth, geoPath, geoGraticule10 } from "d3-geo";
import { feature, mesh } from "topojson-client";
import world from "world-atlas/countries-110m.json";

/**
 * The Equal Earth world both maps draw, in their SVG coordinate space. The svgs scale to their container
 * through the viewBox, so none of this changes at runtime.
 */
export const MAP_WIDTH = 960;

const sphere = { type: "Sphere" };
export const projection = geoEqualEarth().fitWidth(MAP_WIDTH, sphere);
const path = geoPath(projection);

export const MAP_HEIGHT = Math.ceil(path.bounds(sphere)[1][1]);

export const SPHERE_PATH = path(sphere);
export const GRATICULE_PATH = path(geoGraticule10());
export const LAND_PATH = path(feature(world, world.objects.countries));
export const BORDER_PATH = path(mesh(world, world.objects.countries, (a, b) => a !== b));
