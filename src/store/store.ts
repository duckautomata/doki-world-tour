import { create } from "zustand";

import { AppStore } from "./types";
import { createFilterSlice } from "./filterSlice";

// Nothing here is kept between visits: the map filters start empty every time.
export const useAppStore = create<AppStore>()((set, get, api) => ({
    ...createFilterSlice(set, get, api),
}));
