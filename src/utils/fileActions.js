import { LOG_ERROR } from "./debug";

const clickDownloadLink = (href, fileName) => {
    const link = document.createElement("a");
    link.href = href;
    link.download = fileName;
    link.click();
};

/**
 * Saves a file from the CDN. The file is fetched first, because a plain download link never tells the page when
 * it's done. If that fails, the browser gets the link to download by itself.
 *
 * @param {string} url
 * @param {string} fileName
 */
export const downloadFile = async (url, fileName) => {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blobUrl = URL.createObjectURL(await response.blob());
        clickDownloadLink(blobUrl, fileName);
        // The browser still reads from it after the click.
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    } catch (err) {
        LOG_ERROR("Failed to fetch the file to download:", err);
        clickDownloadLink(`${url}?download=true&name=${encodeURIComponent(fileName)}`, fileName);
    }
};

/** Draws an image file onto a canvas to turn it into a PNG. */
const convertToPng = (blob) =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(img.src);
            const canvas = document.createElement("canvas");
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext("2d").drawImage(img, 0, 0);
            canvas.toBlob((png) => (png ? resolve(png) : reject(new Error("Canvas toBlob failed"))), "image/png");
        };
        img.onerror = () => {
            URL.revokeObjectURL(img.src);
            reject(new Error("Image failed to load for conversion"));
        };
        img.src = URL.createObjectURL(blob);
    });

export const canCopyImages = () => !!navigator.clipboard && !!window.ClipboardItem;

/**
 * Copies an image to the clipboard, as a PNG since that's the one format every browser accepts.
 * @param {string} url
 */
export const copyImage = async (url) => {
    const response = await fetch(url);
    const blob = await response.blob();
    const png = blob.type === "image/png" ? blob : await convertToPng(blob);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
};
