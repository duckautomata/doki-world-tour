import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import ArrowUpward from "@mui/icons-material/ArrowUpward";

/** Header button that shows once the page is scrolled down. Its space is kept, so the links beside it don't move. */
export default function ScrollToTop() {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const handleScroll = () => setIsVisible(window.scrollY > 300);
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    return (
        <Box sx={{ width: 34, height: 34, flexShrink: 0 }}>
            {isVisible && (
                <IconButton
                    size="small"
                    aria-label="Scroll to top"
                    title="Scroll to top"
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    sx={{ width: 34, height: 34 }}
                >
                    <ArrowUpward fontSize="small" />
                </IconButton>
            )}
        </Box>
    );
}
