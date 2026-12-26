import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DownloadLinearIcon } from '@solar-icons/react';
import ActionBar from './ActionBar';
import Avatar from './Avatar';
import { readStorageJson } from '../utils/storage';
import { getItemShareUrl } from '../utils/shareUrl';
import { resourcePath } from '../utils/routes';

const TYPE_BADGES = {
    PYQ: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    NOTES: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    SYLLABUS: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
};

export default function ResourceCard({ doc, onDelete, inDetail = false }) {
    const navigate = useNavigate();
    const [showMenu, setShowMenu] = useState(false);
    const [showViewer, setShowViewer] = useState(false);
    const [liked, setLiked] = useState(() => {
        const ids = readStorageJson('likedResources', []);
        return Array.isArray(ids) && ids.includes(doc.id);
    });
    const [bookmarked, setBookmarked] = useState(() => {
        const ids = readStorageJson('bookmarkedResources', []);
        return Array.isArray(ids) && ids.includes(doc.id);
    });

    const toggleLike = () => {
        const ids = readStorageJson('likedResources', []);
        const list = Array.isArray(ids) ? ids : [];
        const next = liked ? list.filter((x) => x !== doc.id) : [...list, doc.id];
        localStorage.setItem('likedResources', JSON.stringify(next));
        setLiked(!liked);
    };

    const toggleBookmark = () => {
        const ids = readStorageJson('bookmarkedResources', []);
        const list = Array.isArray(ids) ? ids : [];
        const next = bookmarked ? list.filter((x) => x !== doc.id) : [...list, doc.id];
        localStorage.setItem('bookmarkedResources', JSON.stringify(next));
        setBookmarked(!bookmarked);
    };

    const fileUrl = (doc.fileUrl || '').replace(/^https?:\/\/localhost:8080/, '');
    const previewUrl = (doc.previewImageUrl || '').replace(/^https?:\/\/localhost:8080/, '');
    const isImage = /\.(png|jpe?g|webp|gif)$/i.test(fileUrl);
    const displayThumb = isImage ? fileUrl : previewUrl;

    return (
        <>
            <div
                onClick={() => {
                    if (isImage) {
                        setShowViewer(true);
                    } else if (!inDetail) {
                        navigate(resourcePath(doc));
                    }
                }}
                className="py-2.5 px-2 flex items-start gap-3 rounded-xl hover:bg-slate-100/70 dark:hover:bg-slate-900/70 cursor-pointer transition"
            >
                <Avatar
                    src={doc.uploaderAvatarUrl}
                    name={doc.uploaderName || doc.courseShortName}
                    sizeClass="w-9 h-9 text-xs font-bold"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate min-w-0">
                            {doc.title}
                        </h4>

                        {doc.isUploader && (
                            <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                    type="button"
                                    onClick={() => setShowMenu((v) => !v)}
                                    aria-label="Resource actions"
                                    className="w-6 h-5 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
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

                    <div className="flex items-center gap-2 min-w-0 text-xs text-slate-500 dark:text-slate-400">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${TYPE_BADGES[doc.type] || 'bg-slate-100 text-slate-700'}`}>
                            {doc.type}
                        </span>
                        <span className="truncate min-w-0">
                            {[doc.subjectName, doc.courseShortName || doc.courseName, `Sem ${doc.semester}`, doc.academicYear].filter(Boolean).join(' · ')}
                        </span>
                    </div>

                    {displayThumb ? (
                        <div className="relative">
                            {isImage ? (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowViewer(true);
                                    }}
                                    className="block w-full text-left"
                                >
                                    <img
                                        src={displayThumb}
                                        alt={doc.title}
                                        loading="lazy"
                                        className="w-full max-h-56 object-cover object-top rounded-xl bg-slate-100 dark:bg-slate-900"
                                    />
                                </button>
                            ) : (
                                <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="block"
                                >
                                    <img
                                        src={displayThumb}
                                        alt={doc.title}
                                        loading="lazy"
                                        className="w-full max-h-56 object-cover object-top rounded-xl bg-slate-100 dark:bg-slate-900"
                                    />
                                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-medium">
                                        PDF
                                    </span>
                                </a>
                            )}
                            <a
                                href={fileUrl}
                                download={doc.originalFileName || true}
                                onClick={(e) => e.stopPropagation()}
                                aria-label="Download resource"
                                title="Download"
                                className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center transition"
                            >
                                <DownloadLinearIcon className="w-4 h-4" />
                            </a>
                        </div>
                    ) : doc.originalFileName ? (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-900/80">
                            <a
                                href={fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-xs text-slate-700 dark:text-slate-200 hover:underline truncate min-w-0"
                            >
                                {doc.originalFileName}
                            </a>
                            <a
                                href={fileUrl}
                                download={doc.originalFileName}
                                onClick={(e) => e.stopPropagation()}
                                aria-label="Download resource"
                                title="Download"
                                className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                                <DownloadLinearIcon className="w-3.5 h-3.5" />
                                <span>Download</span>
                            </a>
                        </div>
                    ) : null}

                    <ActionBar
                        liked={liked}
                        likeCount={(doc.likeCount || 0) + (liked ? 1 : 0)}
                        commentCount={doc.commentCount || 0}
                        bookmarked={bookmarked}
                        bookmarkCount={(doc.bookmarkCount || 0) + (bookmarked ? 1 : 0)}
                        shareTitle={doc.title}
                        shareText={doc.subjectName}
                        shareUrl={getItemShareUrl(doc, 'resources')}
                        onToggleLike={toggleLike}
                        onComment={() => {
                            if (isImage) {
                                setShowViewer(true);
                            } else if (!inDetail) {
                                navigate(resourcePath(doc));
                            }
                        }}
                        onToggleBookmark={toggleBookmark}
                    />
                </div>
            </div>

            {showViewer && isImage && (
                <div
                    className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-sm"
                    onClick={() => setShowViewer(false)}
                >
                    <header
                        className="flex items-center justify-between px-4 py-3 bg-slate-900/90 text-white"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="min-w-0 pr-3">
                            <h3 className="text-sm font-semibold truncate">{doc.title}</h3>
                            <p className="text-xs text-slate-400 truncate">
                                {doc.subjectName} · Sem {doc.semester}{doc.academicYear ? ` · ${doc.academicYear}` : ''}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <a
                                href={fileUrl}
                                download={doc.originalFileName || true}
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
                        className="flex-1 p-2 sm:p-4 overflow-auto flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={fileUrl}
                            alt={doc.title}
                            className="max-w-full max-h-full rounded-xl object-contain"
                        />
                    </div>
                </div>
            )}
        </>
    );
}
