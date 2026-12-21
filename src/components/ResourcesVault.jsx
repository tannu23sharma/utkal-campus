import { useEffect, useState } from 'react';
import api from '../api/axios';
import ResourceCard from './ResourceCard';

const DEPARTMENTS = ['Computer Science', 'MCA', 'IMBA', 'Commerce', 'Physics'];

export default function ResourcesVault() {
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Search & Filter states
    const [search, setSearch] = useState('');
    const [filterDept, setFilterDept] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterSem, setFilterSem] = useState('');

    // Upload form states
    const [showUpload, setShowUpload] = useState(false);
    const [title, setTitle] = useState('');
    const [type, setType] = useState('PYQ');
    const [department, setDepartment] = useState('Computer Science');
    const [semester, setSemester] = useState(1);
    const [subjectName, setSubjectName] = useState('');
    const [academicYear, setAcademicYear] = useState('');
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const fetchResources = async () => {
        setLoading(true);
        setError('');
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (filterDept) params.department = filterDept;
            if (filterType) params.type = filterType;
            if (filterSem) params.semester = filterSem;

            const { data } = await api.get('/resources', { params });
            setResources(data);
        } catch {
            setError('Failed to load resources.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => fetchResources(), 250);
        return () => clearTimeout(timer);
    }, [search, filterDept, filterType, filterSem]);

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) return;
        setUploading(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('title', title);
            formData.append('type', type);
            formData.append('department', department);
            formData.append('semester', semester);
            formData.append('subjectName', subjectName);
            if (academicYear) formData.append('academicYear', academicYear);
            formData.append('file', file);

            await api.post('/resources', formData);
            setTitle('');
            setSubjectName('');
            setAcademicYear('');
            setFile(null);
            setShowUpload(false);
            fetchResources();
        } catch (err) {
            setError(err.response?.data?.message || 'Upload failed.');
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this document?')) return;
        await api.delete(`/resources/${id}`);
        setResources((prev) => prev.filter((r) => r.id !== id));
    };

    const inputClass =
        'px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm';

    return (
        <div className="space-y-4">
            {/* 1. Search Bar, Filters & Upload Button at the Very Top */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        <input
                            type="text"
                            placeholder="Search by document title or subject..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${inputClass} w-full pr-8`}
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowUpload(!showUpload)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shrink-0"
                    >
                        {showUpload ? 'Close' : '+ Upload'}
                    </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)} className={`${inputClass} py-1.5 text-xs`}>
                        <option value="">All Departments</option>
                        {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className={`${inputClass} py-1.5 text-xs`}>
                        <option value="">All Types</option>
                        <option value="PYQ">PYQs</option>
                        <option value="NOTES">Notes</option>
                        <option value="SYLLABUS">Syllabus</option>
                    </select>
                    <select value={filterSem} onChange={(e) => setFilterSem(e.target.value)} className={`${inputClass} py-1.5 text-xs`}>
                        <option value="">All Semesters</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
                    </select>
                </div>
            </div>

            {/* 2. Collapsible Upload Form */}
            {showUpload && (
                <form
                    onSubmit={handleUpload}
                    className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
                >
                    <div className="grid sm:grid-cols-2 gap-3">
                        <input
                            type="text"
                            placeholder="Document Title (e.g., OS 2024 End Sem PYQ)"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className={inputClass}
                        />
                        <input
                            type="text"
                            placeholder="Subject Name (e.g., Operating Systems)"
                            required
                            value={subjectName}
                            onChange={(e) => setSubjectName(e.target.value)}
                            className={inputClass}
                        />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
                            <option value="PYQ">PYQ</option>
                            <option value="NOTES">Notes</option>
                            <option value="SYLLABUS">Syllabus</option>
                        </select>
                        <select value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass}>
                            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <select value={semester} onChange={(e) => setSemester(Number(e.target.value))} className={inputClass}>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                        </select>
                        <input
                            type="text"
                            placeholder="Year (e.g., 2024)"
                            value={academicYear}
                            onChange={(e) => setAcademicYear(e.target.value)}
                            className={inputClass}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <input
                            type="file"
                            required
                            accept=".pdf,.doc,.docx,.ppt,.pptx,image/*"
                            onChange={(e) => setFile(e.target.files[0] || null)}
                            className="text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 dark:file:bg-indigo-950 file:text-indigo-700 dark:file:text-indigo-300"
                        />
                        <button
                            type="submit"
                            disabled={uploading}
                            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg"
                        >
                            {uploading ? 'Uploading...' : 'Submit File'}
                        </button>
                    </div>
                </form>
            )}

            {error && (
                <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                    {error}
                </div>
            )}

            {/* 3. Document Results */}
            {loading ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                    Loading documents...
                </p>
            ) : resources.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                    No matching documents found. Try clearing filters or uploading one!
                </div>
            ) : (
                <div className="space-y-3">
                    {resources.map((doc) => (
                        <ResourceCard
                            key={doc.id}
                            doc={doc}
                            onDelete={() => handleDelete(doc.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
