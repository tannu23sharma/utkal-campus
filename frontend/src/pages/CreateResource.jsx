import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    AltArrowLeftLinearIcon,
    DocumentLinearIcon,
    TrashBinTrashLinearIcon,
    UploadLinearIcon,
} from '@solar-icons/react';
import api from '../api/axios';
import DepartmentSelect from '../components/DepartmentSelect';
import { FloatingInput, FloatingSelect } from '../components/FloatingField';
import { SEMESTERS } from '../constants/departments';
import { useSmartBack } from '../utils/useSmartBack';

const RESOURCE_TYPES = [
    { value: 'NOTES', label: 'Notes' },
    { value: 'PYQ', label: 'PYQ' },
    { value: 'SYLLABUS', label: 'Syllabus' },
    { value: 'SLIDES', label: 'Slides' },
    { value: 'BOOK', label: 'Book' },
    { value: 'OTHER', label: 'Other' },
];

export default function CreateResource() {
    const navigate = useNavigate();
    const goBack = useSmartBack('/#resources');

    const [title, setTitle] = useState('');
    const [subjectName, setSubjectName] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [resourceType, setResourceType] = useState('NOTES');
    const [semester, setSemester] = useState('1');
    const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');

    const canPublish = Boolean(title.trim() && subjectName.trim() && file && !uploading);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!canPublish) return;
        setUploading(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('title', title.trim());
            formData.append('department', department);
            formData.append('subjectName', subjectName.trim());
            formData.append('type', resourceType);
            formData.append('semester', semester);
            formData.append('academicYear', academicYear.trim() || String(new Date().getFullYear()));

            await api.post('/resources', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.error || 'Upload failed. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    const inputClass =
        'w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors overflow-x-hidden">
            <form onSubmit={handleSubmit} className="max-w-xl mx-auto">
                <header className="sticky top-0 z-10 h-14 flex items-center justify-between px-4 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={goBack}
                            aria-label="Back"
                            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5" />
                        </button>
                        <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            Upload Resource
                        </h1>
                    </div>
                    <button
                        type="submit"
                        disabled={!canPublish}
                        className="min-h-[36px] px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-full transition"
                    >
                        {uploading ? 'Publishing...' : 'Publish'}
                    </button>
                </header>

                <div className="px-4 py-4 space-y-5">
                    {error && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-xs text-rose-600 dark:text-rose-400">
                            {error}
                        </div>
                    )}

                    {/* 1. File Attachment Block */}
                    <div>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                            File
                        </label>
                        {file ? (
                            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                                        <DocumentLinearIcon className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                            {file.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFile(null)}
                                    aria-label="Remove file"
                                    className="w-9 h-9 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition shrink-0"
                                >
                                    <TrashBinTrashLinearIcon className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <label className="flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer transition">
                                <UploadLinearIcon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    {resourceType === 'SLIDES' ? 'Tap to choose a PPT or PPTX' : 'Tap to choose a PDF'}
                                </span>
                                <input
                                    type="file"
                                    accept={resourceType === 'SLIDES' ? '.ppt,.pptx' : '.pdf'}
                                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                                    className="hidden"
                                />
                            </label>
                        )}
                    </div>

                    <div className="h-px bg-slate-200/70 dark:bg-slate-800/70" />

                    {/* 2. Core Details */}
                    <div className="space-y-4">
                        <FloatingInput
                            id="res-title"
                            label="Title"
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />

                        <FloatingInput
                            id="res-subject"
                            label="Subject / Course"
                            type="text"
                            required
                            value={subjectName}
                            onChange={(e) => setSubjectName(e.target.value)}
                        />
                    </div>

                    <div className="h-px bg-slate-200/70 dark:bg-slate-800/70" />

                    {/* 3. Academic Classification */}
                    <div className="space-y-4">
                        <div className="relative">
                            <DepartmentSelect
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                className="w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100"
                            />
                            <label
                                className={`pointer-events-none absolute left-3.5 transition-all duration-150 ${
                                    department
                                        ? 'top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400'
                                        : 'top-3.5 text-sm font-normal text-slate-400'
                                }`}
                            >
                                Department
                            </label>
                        </div>

                        <div className="grid grid-cols-3 gap-3 items-end">
                            <FloatingSelect
                                id="res-type"
                                label="Type"
                                value={resourceType}
                                onChange={(e) =>{ setResourceType(e.target.value); setFile(null); }}
                            >
                                {RESOURCE_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>
                                        {t.label}
                                    </option>
                                ))}
                            </FloatingSelect>
                            <FloatingInput
                                id="res-semester"
                                label="Semester"
                                type="number"
                                min={1}
                                max={10}
                                value={semester}
                                onChange={(e) => setSemester(e.target.value)}
                            />
                            <FloatingInput
                                id="res-year"
                                label="Year"
                                type="number"
                                min={2010}
                                max={2035}
                                value={academicYear}
                                onChange={(e) => setAcademicYear(e.target.value)}
                            />
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
