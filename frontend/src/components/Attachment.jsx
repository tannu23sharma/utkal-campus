export default function Attachment({ url }) {
    if (!url) return null;
    const src = url.replace(/^https?:\/\/localhost:8080/, '');

    return /\.pdf$/i.test(src) ? (
        <a href={src} target="_blank" rel="noreferrer" className="block py-2 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
            📄 Open PDF ↗
        </a>
    ) : (
        <img src={src} alt="Attachment" className="max-h-96 max-w-full rounded-xl" />
    );
}