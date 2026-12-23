import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import DepartmentSelect from '../components/DepartmentSelect';

export default function ComposePost() {
    const navigate = useNavigate();
    const editorRef = useRef(null);
    const [content, setContent] = useState('');
    const [postCategory, setPostCategory] = useState('ANNOUNCEMENT');
    const [postVisibility, setPostVisibility] = useState('GLOBAL');
    const [anonymous, setAnonymous] = useState(false);
    const [imageFile, setImageFile] = useState(null);
    const [resourceFile, setResourceFile] = useState(null);
    const [subject, setSubject] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [academicYear, setAcademicYear] = useState('');
    const [batch, setBatch] = useState('');
    const [resourceType, setResourceType] = useState('PYQ');
    const [semester, setSemester] = useState('1');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');


    const [activeFormats, setActiveFormats] = useState({
        h1: false,
        h2: false,
        bold: false,
        italic: false,
        list: false,
    });

    const updateActiveFormats = () => {
        const block = (document.queryCommandValue('formatBlock') || '').toLowerCase();
        setActiveFormats({
            h1: block === 'h2',
            h2: block === 'h3',
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            list: document.queryCommandState('insertUnorderedList'),
        });
    };

    const applyFormat = (cmd, val = null) => {
        if (cmd === 'formatBlock') {
            const current = (document.queryCommandValue('formatBlock') || '').toLowerCase();
            document.execCommand('formatBlock', false, current === val.toLowerCase() ? 'P' : val);
        } else {
            document.execCommand(cmd, false, val);
        }
        editorRef.current?.focus();
        updateActiveFormats();
    };

    const fmtBtnClass = (isActive) =>
        `px-2.5 py-1 text-xs rounded transition ${
            isActive
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`;

    const handleSubmit = async (e) => {
        e.preventDefault();
        const rawHtml = editorRef.current?.innerHTML || content;
        const plainText = (editorRef.current?.innerText || content || '').trim();
        if (!plainText && postCategory !== 'RESOURCE') {
            setError('Please write something before posting.');
            return;
        }
        const derivedTitle = plainText.split('\n')[0].slice(0, 120) || 'Campus Post';

        setSubmitting(true);
        setError('');
        try {
            if (postCategory === 'RESOURCE') {
                const formData = new FormData();
                formData.append('title', derivedTitle);
                formData.append('subjectName', subject);
                formData.append('department', department);
                formData.append('type', resourceType);
                formData.append('semester', semester);
                if (academicYear.trim()) formData.append('academicYear', academicYear.trim());
                if (batch.trim()) formData.append('batch', batch.trim());
                if (resourceFile) formData.append('file', resourceFile);
                await api.post('/resources', formData);
                navigate('/');
                return;
            }

            const formData = new FormData();
            formData.append('title', derivedTitle);
            formData.append('content', rawHtml);
            formData.append('category', postCategory);
            formData.append('visibility', postVisibility);
            formData.append('anonymous', anonymous);
            if (imageFile) {
                formData.append('image', imageFile);
            }

            await api.post('/posts', formData);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Could not create post.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <form onSubmit={handleSubmit} className="max-w-2xl mx-auto flex flex-col min-h-screen">
                {/* Top Action Bar */}
                <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        aria-label="Back"
                        className="p-2 -ml-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </button>

                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        New Post
                    </span>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium rounded-full transition"
                    >
                        {submitting ? 'Posting...' : 'Post'}
                    </button>
                </header>

                {/* Composer Body */}
                <div className="flex-1 px-4 py-5 space-y-4">
                    {error && (
                        <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                            {error}
                        </div>
                    )}

                    {/* Audience & Category Pills */}
                    <div className="flex flex-wrap gap-2">
                        <select
                            value={postVisibility}
                            onChange={(e) => setPostVisibility(e.target.value)}
                            aria-label="Audience"
                            className="px-3 py-1.5 text-xs font-medium border border-indigo-200 dark:border-indigo-800 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                        >
                            <option value="GLOBAL">Everyone (All Utkal)</option>
                            <option value="DEPARTMENT">My Department Only</option>
                        </select>
                        <select
                            value={postCategory}
                            onChange={(e) => setPostCategory(e.target.value)}
                            aria-label="Category"
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-full bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                            <option value="ANNOUNCEMENT">Announcement</option>
                            <option value="QUESTION">Question</option>
                            <option value="LOST_AND_FOUND">Lost &amp; Found</option>
                            <option value="RESOURCE">Resource (PYQ / Notes)</option>
                        </select>
                    </div>

                    {/* Single Rich Text Editor (or Resource Fields) */}
                    {postCategory === 'RESOURCE' ? (
                        <div className="space-y-3 pt-2">
                            <input
                                type="text"
                                placeholder="Document title..."
                                required
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm font-medium"
                            />
                            <DepartmentSelect
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                            />
                            <input
                                type="text"
                                placeholder="Subject (e.g. Database Management Systems)"
                                required
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="text"
                                    placeholder="Exam Year (e.g. 2025)"
                                    value={academicYear}
                                    onChange={(e) => setAcademicYear(e.target.value)}
                                    className="px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <select
                                    value={resourceType}
                                    onChange={(e) => setResourceType(e.target.value)}
                                    className="px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                                >
                                    <option value="NOTES">Notes</option>
                                    <option value="PYQ">PYQ</option>
                                    <option value="SYLLABUS">Syllabus</option>
                                </select>
                                <select
                                    value={semester}
                                    onChange={(e) => setSemester(e.target.value)}
                                    className="px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                                >
                                    {[1,2,3,4,5,6,7,8,9,10].map((s) => (
                                        <option key={s} value={s}>Semester {s}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-1.5">
                                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                                    Upload Document (PDF, DOC, etc.)
                                </label>
                                <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,image/*"
                                    required
                                    onChange={(e) => setResourceFile(e.target.files[0] || null)}
                                    className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 dark:file:bg-indigo-950 file:text-indigo-700 dark:file:text-indigo-300"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {/* Rich Text Toolbar */}
                            <div className="flex flex-wrap items-center gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
                                <button type="button" onClick={() => applyFormat('formatBlock', 'H2')} className={`${fmtBtnClass(activeFormats.h1)} font-bold`}>H1</button>
                                <button type="button" onClick={() => applyFormat('formatBlock', 'H3')} className={`${fmtBtnClass(activeFormats.h2)} font-semibold`}>H2</button>
                                <button type="button" onClick={() => applyFormat('bold')} className={`${fmtBtnClass(activeFormats.bold)} font-bold`}>B</button>
                                <button type="button" onClick={() => applyFormat('italic')} className={`${fmtBtnClass(activeFormats.italic)} italic`}>I</button>
                                <button type="button" onClick={() => applyFormat('insertUnorderedList')} className={fmtBtnClass(activeFormats.list)}>• List</button>
                            </div>
                            <div
                                ref={editorRef}
                                contentEditable
                                suppressContentEditableWarning
                                onInput={(e) => setContent(e.currentTarget.innerHTML)}
                                onKeyUp={updateActiveFormats}
                                onMouseUp={updateActiveFormats}
                                data-placeholder="What's happening on campus?"
                                className="min-h-[200px] w-full px-1 py-2 bg-transparent text-base text-slate-900 dark:text-slate-100 focus:outline-none [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400"
                            />
                        </div>
                    )}

                    {postCategory !== 'RESOURCE' && (
                        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-1.5">
                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                                Attach Photo or Document (optional, max 10MB)
                            </label>
                            <input
                                type="file"
                                accept="image/*,.pdf,.doc,.docx"
                                onChange={(e) => setImageFile(e.target.files[0] || null)}
                                className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 dark:file:bg-indigo-950 file:text-indigo-700 dark:file:text-indigo-300 hover:file:bg-indigo-100 dark:hover:file:bg-indigo-900"
                            />
                            {imageFile && (
                                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                                    Selected: {imageFile.name}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Bottom Options Bar */}
                <footer className="sticky bottom-0 px-4 py-3 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={anonymous}
                            onChange={(e) => setAnonymous(e.target.checked)}
                            className="rounded border-slate-300 dark:border-slate-700 text-indigo-600"
                        />
                        Post anonymously
                    </label>
                </footer>
            </form>
        </div>
    );
}
