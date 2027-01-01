import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from '@/lib/navigation';
import { FolderLinearIcon } from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';
import api from '@/lib/apiClient';
import ResourceCard from './ResourceCard';
import { ResourcesSkeleton } from './Skeletons';
import NewItemsPill from './NewItemsPill';
import { getFeedCache, setFeedCache } from '../utils/feedCache';
import { resourceFolderPath, resourcePath, slugify } from '../utils/routes';
import type { ResourceItem } from '@/types/campus';

const CATEGORY_LABELS: Record<string, string> = {
  PYQ: 'Previous Year Questions (PYQs)',
  NOTES: 'Class Notes',
  SYLLABUS: 'Syllabus & Lecture Materials',
};

function truncateMiddle(label: string | undefined, maxChars = 16): string {
  if (!label || label.length <= maxChars) return label || '';
  const keep = Math.floor((maxChars - 3) / 2);
  return `${label.slice(0, keep)}...${label.slice(-keep)}`;
}

export default function ResourcesVault({
  searchQuery = '',
}: {
  searchQuery?: string;
}) {
  const navigate = useNavigate();
  const { courseSlug, semesterSlug, yearSlug, subjectSlug } = useParams();
  const initialCached = getFeedCache<{ items?: ResourceItem[]; updatedAt: number }>('resources');
  const [resources, setResources] = useState<ResourceItem[]>(
    () => initialCached?.items || []
  );
  const [bufferedResources, setBufferedResources] = useState<ResourceItem[]>(
    []
  );
  const [loading, setLoading] = useState(() => !initialCached?.items);
  const resourcesRef = useRef<ResourceItem[]>(resources);
  resourcesRef.current = resources;

  const getCourseSlug = (r: ResourceItem) =>
      r.courseSlug || slugify(r.courseShortName || r.courseName);
  const getSemesterSlug = (r: ResourceItem) =>
      r.semester !== null && r.semester !== undefined
          ? `semester-${r.semester}`
          : 'unspecified-semester';
  const getYearSlug = (r: ResourceItem) =>
    r.yearSlug || slugify(r.academicYear, 'unspecified-year');
  const getSubjectSlug = (r: ResourceItem) =>
    r.subjectSlug || slugify(r.subjectName);

  const fetchResources = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      const cached = getFeedCache('resources');
      if (!background && !cached?.items) {
        setLoading(true);
      }
      try {
        const { data } = await api.get('/resources');
        const list: ResourceItem[] = Array.isArray(data) ? data : [];
        const current = resourcesRef.current;

        if (background && current.length > 0) {
          const existingIds = new Set(current.map((r) => r.id));
          const newer = list.filter((r) => !existingIds.has(r.id));
          if (newer.length > 0) {
            setBufferedResources((prev) => {
              const prevIds = new Set(prev.map((r) => r.id));
              return [...newer.filter((r) => !prevIds.has(r.id)), ...prev];
            });
          }
        } else {
          setResources(list);
          setFeedCache('resources', { items: list });
          setBufferedResources([]);
        }
      } catch {
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const cached = getFeedCache('resources');
    fetchResources({ background: Boolean(cached?.items) });
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchResources({ background: true });
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [fetchResources]);

  const applyBufferedResources = () => {
    if (bufferedResources.length === 0) return;
    const existingIds = new Set(resources.map((r) => r.id));
    const merged = [
      ...bufferedResources.filter((r) => !existingIds.has(r.id)),
      ...resources,
    ];
    setResources(merged);
    setFeedCache('resources', { items: merged });
    setBufferedResources([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = (id: number) => {
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    setDeleting(true);
    try {
      await api.delete(`/resources/${pendingDeleteId}`);
      setResources((prev) => prev.filter((r) => r.id !== pendingDeleteId));
      setPendingDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter(
      (r) =>
        (r.title || '').toLowerCase().includes(q) ||
        (r.courseShortName || '').toLowerCase().includes(q) ||
        (r.courseName || '').toLowerCase().includes(q) ||
        (r.subjectName || '').toLowerCase().includes(q) ||
        (r.academicYear || '').toLowerCase().includes(q)
    );
  }, [resources, searchQuery]);

  const courses = useMemo(() => {
    const map = new Map<
      string,
      { slug: string; label: string; count: number }
    >();
    filteredResources.forEach((r) => {
      const slug = getCourseSlug(r);
      const label = r.courseShortName || r.courseName || '';
      if (!map.has(slug)) {
        map.set(slug, { slug, label, count: 0 });
      }
      map.get(slug)!.count += 1;
    });
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [filteredResources]);

  const selectedCourseObj = useMemo(
    () =>
      courseSlug ? courses.find((c) => c.slug === courseSlug) || null : null,
    [courses, courseSlug]
  );
  const semesters = useMemo(() => {
    if (!courseSlug) return [];
    const map = new Map<
        string,
        { slug: string; label: string; count: number }
    >();
    resources
        .filter((r) => getCourseSlug(r) === courseSlug)
        .forEach((r) => {
          const slug = getSemesterSlug(r);
          const label =
              r.semester !== null && r.semester !== undefined
                  ? `Semester ${r.semester}`
                  : 'Unspecified Semester';
          if (!map.has(slug)) {
            map.set(slug, { slug, label, count: 0 });
          }
          map.get(slug)!.count += 1;
        });
    return Array.from(map.values()).sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true })
    );
  }, [resources, courseSlug]);

  const selectedSemesterObj = useMemo(
      () =>
          semesterSlug
              ? semesters.find((s) => s.slug === semesterSlug) || null
              : null,
      [semesters, semesterSlug]
  );
  const academicYears = useMemo(() => {
    if (!courseSlug || !semesterSlug) return [];
    const map = new Map<
        string,
        { slug: string; label: string; count: number }
    >();
    resources
        .filter(
            (r) =>
                getCourseSlug(r) === courseSlug && getSemesterSlug(r) === semesterSlug
        )
        .forEach((r) => {
          const slug = getYearSlug(r);
          const label = r.academicYear?.trim() || 'Unspecified Year';
          if (!map.has(slug)) {
            map.set(slug, { slug, label, count: 0 });
          }
          map.get(slug)!.count += 1;
        });
    return Array.from(map.values()).sort((a, b) =>
        b.label.localeCompare(a.label)
    );
  }, [resources, courseSlug, semesterSlug]);
  const selectedYearObj = useMemo(
    () =>
      yearSlug
        ? academicYears.find((y) => y.slug === yearSlug) || null
        : null,
    [academicYears, yearSlug]
  );
  const subjects = useMemo(() => {
    if (!courseSlug || !semesterSlug || !yearSlug) return [];
    const map = new Map<
        string,
        { slug: string; label: string; count: number }
    >();
    resources
        .filter(
            (r) =>
                getCourseSlug(r) === courseSlug &&
                getSemesterSlug(r) === semesterSlug &&
                getYearSlug(r) === yearSlug
        )
        .forEach((r) => {
        const slug = getSubjectSlug(r);
        const label = (r.subjectName || '').trim();
        if (!map.has(slug)) {
          map.set(slug, { slug, label, count: 0 });
        }
        map.get(slug)!.count += 1;
      });
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [resources, courseSlug, semesterSlug, yearSlug]);

  const selectedSubjectObj = useMemo(
    () =>
      subjectSlug ? subjects.find((s) => s.slug === subjectSlug) || null : null,
    [subjects, subjectSlug]
  );

  useEffect(() => {
    if (
        !loading &&
        courseSlug &&
        !semesterSlug &&
        !yearSlug &&
        !subjectSlug &&
        !selectedCourseObj
    ) {
      let active = true;
      api
        .get(`/resources/${encodeURIComponent(courseSlug)}`)
        .then(({ data }) => {
          if (active && data?.publicId) {
            navigate(resourcePath(data), { replace: true });
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [loading, courseSlug, semesterSlug, yearSlug, subjectSlug, selectedCourseObj, navigate]);
  const subjectResources = useMemo(() => {
    if (!courseSlug || !semesterSlug || !yearSlug || !subjectSlug) return [];
    return resources.filter(
        (r) =>
            getCourseSlug(r) === courseSlug &&
            getSemesterSlug(r) === semesterSlug &&
            getYearSlug(r) === yearSlug &&
            getSubjectSlug(r) === subjectSlug
    );
  }, [resources, courseSlug, semesterSlug, yearSlug, subjectSlug]);
  const groupedByType = useMemo(() => {
    return subjectResources.reduce<Record<string, ResourceItem[]>>(
      (acc, doc) => {
        const key = CATEGORY_LABELS[doc.type] || 'Other Study Materials';
        if (!acc[key]) acc[key] = [];
        acc[key].push(doc);
        return acc;
      },
      {}
    );
  }, [subjectResources]);
  const selectedCourseLabel = selectedCourseObj?.label || courseSlug;
  const selectedSemesterLabel = selectedSemesterObj?.label || semesterSlug;
  const selectedYearLabel = selectedYearObj?.label || yearSlug;
  const selectedSubjectLabel = selectedSubjectObj?.label || subjectSlug;

  const resetToLevel = (level: number) => {
    if (level === 0) {
      navigate(resourceFolderPath());
    } else if (level === 1) {
      navigate(resourceFolderPath({ courseSlug }));
    } else if (level === 2) {
      navigate(resourceFolderPath({ courseSlug, semesterSlug }));
    } else if (level === 3) {
      navigate(resourceFolderPath({ courseSlug, semesterSlug, yearSlug }));
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 p-4 select-none">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Share Academic Resources
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Upload PYQs, notes, syllabi, and course-related documents to help your classmates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/compose?type=resource')}
          aria-label="Upload Resource"
          className="h-10 px-4 shrink-0 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
        >
          Upload Resource
        </button>
      </div>
      <NewItemsPill
        items={bufferedResources}
        singular="new resource"
        plural="new resources"
        onApply={applyBufferedResources}
      />
      {courses.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex items-center flex-nowrap min-w-0 overflow-hidden gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={() => resetToLevel(0)}
            className={`shrink-0 hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
              !courseSlug
                ? 'font-semibold text-slate-900 dark:text-slate-100'
                : ''
            }`}
          >
            Courses
          </button>
          {courseSlug && (
            <>
              <span className="shrink-0">/</span>
              <button
                  type="button"
                  onClick={() => resetToLevel(1)}
                  title={selectedCourseLabel}
                  aria-label={selectedCourseLabel}
                  className={`min-w-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                      !semesterSlug
                          ? 'font-semibold text-slate-900 dark:text-slate-100'
                          : ''
                  }`}
              >
                {truncateMiddle(selectedCourseLabel, 16)}
              </button>
            </>
          )}
          {semesterSlug && (
              <>
                <span className="shrink-0">/</span>
                <button
                    type="button"
                    onClick={() => resetToLevel(2)}
                    title={selectedSemesterLabel}
                    aria-label={selectedSemesterLabel}
                    className={`shrink-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                        !yearSlug
                            ? 'font-semibold text-slate-900 dark:text-slate-100'
                            : ''
                    }`}
                >
                  {truncateMiddle(selectedSemesterLabel, 14)}
                </button>
              </>
          )}
          {yearSlug && (
            <>
              <span className="shrink-0">/</span>
              <button
                type="button"
                onClick={() => resetToLevel(3)}
                title={selectedYearLabel}
                aria-label={selectedYearLabel}
                className={`shrink-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                  !subjectSlug
                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                    : ''
                }`}
              >
                {truncateMiddle(selectedYearLabel, 12)}
              </button>
            </>
          )}
          {subjectSlug && (
            <>
              <span className="shrink-0">/</span>
              <span
                title={selectedSubjectLabel}
                aria-label={selectedSubjectLabel}
                className="min-w-0 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100"
              >
                {truncateMiddle(selectedSubjectLabel, 18)}
              </span>
            </>
          )}
        </nav>
      )}

      {loading ? (
        <ResourcesSkeleton count={5} />
      ) : resources.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12 select-none">
          The resources section is empty.
        </p>
      ) : !courseSlug ? (
        <div className="space-y-1">
          {courses.map((courseItem) => (
            <button
              key={courseItem.slug}
              type="button"
              onClick={() =>
                navigate(resourceFolderPath({ courseSlug: courseItem.slug }))
              }
              className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {courseItem.label}
                </span>
              </div>
              <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                ›
              </span>
            </button>
          ))}
        </div>
      ) : !semesterSlug ? (
          semesters.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                  No academic resources found for this course.
              </p>
          ) : (
              <div className="space-y-1">
                  {semesters.map((sem) => (
                      <button
                          key={sem.slug}
                          type="button"
                          onClick={() =>
                              navigate(
                                  resourceFolderPath({ courseSlug, semesterSlug: sem.slug })
                              )
                          }
                          className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                      >
                          <div className="flex items-center gap-3 min-w-0">
                              <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {sem.label}
                  </span>
                          </div>
                          <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                  ›
                </span>
                      </button>
                  ))}
              </div>
          )
      ) : !yearSlug ? (
          academicYears.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                  No academic resources found for this semester.
              </p>
          ) : (
              <div className="space-y-1">
                  {academicYears.map((yr) => (
                      <button
                          key={yr.slug}
                          type="button"
                          onClick={() =>
                              navigate(
                                  resourceFolderPath({ courseSlug, semesterSlug, yearSlug: yr.slug })
                              )
                          }
                className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {yr.label}
                  </span>
                </div>
                <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                  ›
                </span>
              </button>
            ))}
          </div>
        )
      ) : !subjectSlug ? (
        subjects.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
            No subjects found for this year.
          </p>
        ) : (
          <div className="space-y-1">
            {subjects.map((subj) => (
              <button
                key={subj.slug}
                type="button"
                onClick={() =>
                  navigate(
                    resourceFolderPath({
                      courseSlug,
                        semesterSlug,
                      yearSlug,
                      subjectSlug: subj.slug,
                    })
                  )
                }
                className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
              >
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {subj.label}
                </span>
                <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                  ›
                </span>
              </button>
            ))}
          </div>
        )
      ) : subjectResources.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
          No academic resources found in this folder.
        </p>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByType).map(([catLabel, docs]) => (
            <section key={catLabel} className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2">
                {catLabel}
              </h3>
              <div className="space-y-1">
                {docs.map((doc) => (
                  <ResourceCard
                    key={doc.id}
                    doc={doc}
                    onDelete={() => handleDelete(doc.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteId)}
        title="Delete this document?"
        message="This action cannot be undone."
        cancelLabel="Keep document"
        confirmLabel="Delete document"
        destructive
        loading={deleting}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
