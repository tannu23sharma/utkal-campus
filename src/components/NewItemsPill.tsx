import Avatar from './Avatar';

export interface PillAuthorSource {
  id: string | number;
  authorId?: string | number | null;
  authorUsername?: string | null;
  authorName?: string | null;
  uploaderName?: string | null;
  authorAvatarUrl?: string | null;
  uploaderAvatarUrl?: string | null;
}

export interface NewItemsPillProps {
  items?: PillAuthorSource[];
  singular?: string;
  plural?: string;
  onApply: () => void;
}

export default function NewItemsPill({
  items = [],
  singular = 'new post',
  plural = 'new posts',
  onApply,
}: NewItemsPillProps) {
  if (!items || items.length === 0) return null;

  const seen = new Set<string | number>();
  const authors: { key: string | number; src: string; name: string }[] = [];
  for (const item of items) {
    const key: string | number =
      item.authorId ||
      item.authorUsername ||
      item.authorName ||
      item.uploaderName ||
      item.id;
    if (seen.has(key)) continue;
    seen.add(key);
    authors.push({
      key,
      src: item.authorAvatarUrl || item.uploaderAvatarUrl || '',
      name: item.authorName || item.uploaderName || 'Utkal Student',
    });
    if (authors.length >= 4) break;
  }

  const label =
    items.length === 1 ? `1 ${singular}` : `${items.length} ${plural}`;

  return (
    <div className="sticky top-16 z-30 flex justify-center pointer-events-none py-1">
      <button
        type="button"
        onClick={onApply}
        className="pointer-events-auto inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 transition active:scale-[0.98]"
      >
        <span className="flex items-center -space-x-2">
          {authors.map((a) => (
            <Avatar
              key={a.key}
              src={a.src}
              name={a.name}
              sizeClass="w-5 h-5 text-[9px] font-bold ring-2 ring-indigo-600"
            />
          ))}
        </span>
        <span>↑ {label}</span>
      </button>
    </div>
  );
}
