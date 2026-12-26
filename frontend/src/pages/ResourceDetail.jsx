import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AltArrowLeftLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import ResourceCard from '../components/ResourceCard';
import { ResourcesSkeleton } from '../components/Skeletons';
import { useSmartBack } from '../utils/useSmartBack';
import { resourceFolderPath } from '../utils/routes';

export default function ResourceDetail() {
    const { courseSlug, yearSlug, subjectSlug, resourceId } = useParams();
    const navigate = useNavigate();
    const fallbackFolder = resourceFolderPath({ courseSlug, yearSlug, subjectSlug });
    const goBack = useSmartBack(fallbackFolder);
    const [resource, setResource] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        const endpoint =
            courseSlug && yearSlug && subjectSlug
                ? `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(yearSlug)}/${encodeURIComponent(subjectSlug)}/${encodeURIComponent(resourceId)}`
                : `/resources/${encodeURIComponent(resourceId)}`;
        api.get(endpoint)
            .then(({ data }) => {
                if (active) setResource(data);
            })
            .catch((err) => {
                if (active) {
                    setError(err.response?.data?.message || "This item isn't available anymore.");
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [courseSlug, yearSlug, subjectSlug, resourceId]);

    const handleDelete = async () => {
        if (!resource) return;
        try {
            await api.delete(`/resources/${resource.id}`);
            navigate(fallbackFolder, { replace: true });
        } catch {
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors overflow-x-hidden">
            <div className="max-w-xl mx-auto">
                <header className="sticky top-0 z-10 h-14 flex items-center gap-2 px-4 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Back"
                        className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <AltArrowLeftLinearIcon className="w-5 h-5" />
                    </button>
                    <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        Resource
                    </h1>
                </header>

                <div className="px-4 py-3">
                    {loading ? (
                        <ResourcesSkeleton count={1} />
                    ) : error || !resource ? (
                        <p className="text-sm text-slate-600 dark:text-slate-400 text-center py-12">
                            {error || "This item isn't available anymore."}
                        </p>
                    ) : (
                        <ResourceCard doc={resource} onDelete={handleDelete} inDetail />
                    )}
                </div>
            </div>
        </div>
    );
}
