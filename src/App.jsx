import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Box from "@mui/material/Box";
import { loadEventData } from "./utils/dataLoader";
import { Loading } from "./components/Page";
import TopNav from "./components/TopNav";

// Starts loading as soon as the app renders, so it's already here when a new build replaces its file.
const UpdateAlert = lazy(() => import("./components/UpdateAlert"));

export default function App() {
    const location = useLocation();

    useLayoutEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }, [location.pathname]);

    // null = still loading; an array (possibly empty) = loaded. An empty
    // result still renders the map so a CDN hiccup never blanks the site.
    const [data, setData] = useState(null);

    useEffect(() => {
        loadEventData().then(setData);
    }, []);

    if (!data) return <Loading sx={{ minHeight: "100vh", py: 0 }}>Loading Doki&apos;s World Tour...</Loading>;

    return (
        <>
            <Suspense fallback={null}>
                <UpdateAlert />
            </Suspense>
            <TopNav />
            <Box
                component="main"
                sx={{ maxWidth: 1400, mx: "auto", px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 4 }, boxSizing: "border-box" }}
            >
                <Suspense fallback={<Loading>Loading…</Loading>}>
                    <Outlet context={{ data }} />
                </Suspense>
            </Box>
        </>
    );
}
