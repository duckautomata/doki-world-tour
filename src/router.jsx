// oxlint-disable react/only-export-components
import { createBrowserRouter, useOutletContext } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { lazyPage } from "./utils/lazyPage";

// Only the map is in the first download. The other pages load when they're visited.
const Animate = lazyPage(() => import("./pages/Animate"));
const View = lazyPage(() => import("./pages/View"));
const AddEvent = lazyPage(() => import("./pages/AddEvent"));
const EditEvent = lazyPage(() => import("./pages/EditEvent"));
const Suggestion = lazyPage(() => import("./pages/Suggestion"));
const SuggestionStatus = lazyPage(() => import("./pages/SuggestionStatus"));

const HomeRoute = () => {
    const { data } = useOutletContext();
    return <Home data={data} />;
};

const AnimateRoute = () => {
    const { data } = useOutletContext();
    return <Animate data={data} />;
};

const ViewRoute = () => {
    const { data } = useOutletContext();
    return <View data={data} />;
};

const EditEventRoute = () => {
    const { data } = useOutletContext();
    return <EditEvent data={data} />;
};

const errorElement = <RouteErrorBoundary />;

export const router = createBrowserRouter(
    [
        {
            path: "/",
            element: <App />,
            errorElement,
            children: [
                { index: true, element: <HomeRoute />, errorElement },
                { path: "animate", element: <AnimateRoute />, errorElement },
                { path: "view/:event_id", element: <ViewRoute />, errorElement },
                { path: "add", element: <AddEvent />, errorElement },
                { path: "edit/:event_id", element: <EditEventRoute />, errorElement },
                { path: "suggestion", element: <Suggestion />, errorElement },
                { path: "my-suggestions", element: <SuggestionStatus />, errorElement },
            ],
        },
    ],
    { basename: "/doki-world-tour/" },
);
