import { useState } from 'react';
import ActionBar from './ActionBar';

const TYPE_BADGES = {
    PYQ: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    NOTES: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    SYLLABUS: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
};

export default function ResourceCard({ doc, onDelete }) {
    const [showMenu, setShowMenu] = useState(false);
    const [showViewer, setShowViewer] = useState(false);
    const [liked, setLiked] = useState(() => {
        const ids = JSON.parse(localStorage.getItem('likedResources') || '[]');
        return ids.includes(doc.id);
    });
    const [bookmarked, setBookmarked] = useState(() => {
        const ids = JSON.parse(localStorage.getItem('bookmarkedResources') || '[]');
        return ids.includes(doc.id);
    });

    const toggleLike = () => {
        const ids = JSON.parse(localStorage.getItem('likedResources') || '[]');
        const next = liked ? ids.filter((x) => x !== doc.id) : [...ids, doc.id];
        localStorage.setItem('likedResources', JSON.stringify(next));
        setLiked(!liked);
    };

    const toggleBookmark = () => {
        const ids = JSON.parse(localStorage.getItem('bookmarkedResources') || '[]');
        const next = bookmarked ? ids.filter((x) => x !== doc.id) : [...ids, doc.id];
        localStorage.setItem('bookmarkedResources', JSON.stringify(next));
        setBookmarked(!bookmarked);
    };

    const fileUrl = (doc.fileUrl || '').replace(/^https?:\/\/localhost:8080/, '');
    const isImage = /\.(png|jpe?g|webp|gif)$/i.test(fileUrl);

    return (
        <>
            <div
                onClick={() => setShowViewer(true)}
                className="py-4 px-2 space-y-1.5 rounded-xl hover:bg-slate-100/70 dark:hover:bg-slate-900/70 cursor-pointer transition"
            >
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${TYPE_BADGES[doc.type] || 'bg-slate-100 text-slate-700'}`}>
                            {doc.type}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {doc.department} • Sem {doc.semester}{doc.academicYear ? ` • ${doc.academicYear}` : ''}
                        </span>
                    </div>

                    {doc.isUploader && (
                        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                                type="button"
                                onClick={() => setShowMenu((v) => !v)}
                                aria-label="Resource actions"
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            >
                                ⋮
                            </button>
                            {showMenu && (
                                <div className="absolute right-0 mt-1 w-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowMenu(false);
                                            onDelete();
                                        }}
                                        className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                        Delete
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate">
                    {doc.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {doc.subjectName}
                </p>

                <ActionBar
                    liked={liked}
                    likeCount={(doc.likeCount || 0) + (liked ? 1 : 0)}
                    commentCount={doc.commentCount || 0}
                    bookmarked={bookmarked}
                    bookmarkCount={(doc.bookmarkCount || 0) + (bookmarked ? 1 : 0)}
                    shareTitle={doc.title}
                    shareText={doc.subjectName}
                    shareUrl={`${window.location.origin}/resources`}
                    onToggleLike={toggleLike}
                    onComment={() => setShowViewer(true)}
                    onToggleBookmark={toggleBookmark}
                />
            </div>

            {/* In-app Document Viewer Modal */}
            {showViewer && (
                <div
                    className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm"
                    onClick={() => setShowViewer(false)}
                >
                    <header
                        className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 text-white"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="min-w-0 pr-3">
                            <h3 className="text-sm font-semibold truncate">{doc.title}</h3>
                            <p className="text-xs text-slate-400 truncate">
                                {doc.subjectName} • Sem {doc.semester}{doc.academicYear ? ` • ${doc.academicYear}` : ''}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <a
                                href={fileUrl}
                                download
                                target="_blank"
                                rel="noreferrer"
                                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-full transition"
                            >
                                Download
                            </a>
                            <button
                                type="button"
                                onClick={() => setShowViewer(false)}
                                aria-label="Close viewer"
                                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
                            >
                                ✕
                            </button>
                        </div>
                    </header>

                    <div
                        className="flex-1 p-2 sm:p-4 overflow-auto flex flex-col items-center justify-center gap-3"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {isImage ? (
                            <img
                                src={fileUrl}
                                alt={doc.title}
                                className="max-w-full max-h-full rounded-xl object-contain"
                            />
                        ) : (
                            <>
                                <iframe
                                    src={fileUrl}
                                    title={doc.title}
                                    className="w-full flex-1 rounded-xl bg-white"
                                />
                                <p className="text-xs text-slate-400 text-center sm:hidden">
                                    If the PDF preview doesn&apos;t load on your mobile browser, tap{' '}
                                    <a href={fileUrl} target="_blank" rel="noreferrer" className="text-indigo-400 underline">
                                        Open PDF
                                    </a>{' '}
                                    or Download above.
                                </p>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
