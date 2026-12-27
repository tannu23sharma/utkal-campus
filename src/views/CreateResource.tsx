import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import {
  AltArrowLeftLinearIcon,
  DocumentLinearIcon,
  TrashBinTrashLinearIcon,
  UploadLinearIcon,
} from '@solar-icons/react';
import api from '@/lib/apiClient';
import CourseSelect from '../components/CourseSelect';
import { FloatingInput, FloatingSelect } from '../components/FloatingField';
import { useSmartBack } from '../utils/useSmartBack';
import { useToast } from '../context/ToastContext';
import { compressForUpload } from '../utils/compressUpload';
import { clearFeedCache } from '../utils/feedCache';
import { getApiErrorMessage } from '../utils/errorCatalog';

const RESOURCE_TYPES = [
  { value: 'NOTES', label: 'Notes' },
  { value: 'PYQ', label: 'PYQ' },
  { value: 'SYLLABUS', label: 'Syllabus' },
];

export default function CreateResource({
  embedded = false,
  formId,
  onStateChange,
}: {
  embedded?: boolean;
  formId?: string;
  onStateChange?: (state: { canPublish: boolean; uploading: boolean }) => void;
} = {}) {
  const navigate = useNavigate();
  const goBack = useSmartBack('/resources');
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [course, setCourse] = useState('');
  const [courseId, setCourseId] = useState<number | null>(null);
  const [resourceType, setResourceType] = useState('NOTES');
  const [semester, setSemester] = useState('1');
  const [academicYear, setAcademicYear] = useState(
    String(new Date().getFullYear())
  );
  const [file, setFile] = useState<File | null>(null);
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!file) {
      setPreparedFile(null);
      setIsPreparingFile(false);
      setPreviewUrl('');
      setPreviewFile(null);
      setPageCount(null);
      return;
    }

    let cancelled = false;
    let objectUrl = '';
    setIsPreparingFile(true);
    setPreparedFile(null);
    setPreviewUrl('');
    setPreviewFile(null);
    setPageCount(null);

    (async () => {
      try {
        const readyFile = await compressForUpload(file);
        if (cancelled) return;
        setPreparedFile(readyFile || file);

        const target = readyFile || file;
        const isPdf =
          target.type === 'application/pdf' ||
          (target.name || '').toLowerCase().endsWith('.pdf');
        const isImg = (target.type || '').startsWith('image/');

        if (isImg) {
          objectUrl = URL.createObjectURL(target);
          if (!cancelled) {
            setPreviewUrl(objectUrl);
            setPreviewFile(target);
            setPageCount(null);
          }
        } else if (isPdf) {
          try {
            const pdfjs = await import('pdfjs-dist');
            pdfjs.GlobalWorkerOptions.workerSrc = new URL(
              'pdfjs-dist/build/pdf.worker.min.mjs',
              import.meta.url
            ).toString();
            const buf = await target.arrayBuffer();
            const pdf = await pdfjs.getDocument({ data: buf }).promise;
            if (cancelled) return;
            setPageCount(pdf.numPages || null);
            const page = await pdf.getPage(1);
            const baseViewport = page.getViewport({ scale: 1 });
            const scale = Math.min(2, 640 / Math.max(1, baseViewport.width));
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              await page.render({ canvasContext: ctx, viewport, canvas })
                .promise;
              if (!cancelled) {
                setPreviewUrl(canvas.toDataURL('image/png'));
                const blob = await new Promise<Blob | null>((resolve) =>
                  canvas.toBlob(resolve, 'image/png')
                );
                if (blob && !cancelled) {
                  setPreviewFile(
                    new File([blob], 'page1.png', { type: 'image/png' })
                  );
                }
              }
            }
          } catch {
            if (!cancelled) {
              setPreviewUrl('');
              setPreviewFile(null);
              setPageCount(null);
            }
          }
        }
      } catch {
        if (!cancelled) {
          setPreparedFile(file);
        }
      } finally {
        if (!cancelled) {
          setIsPreparingFile(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const canPublish = Boolean(
    title.trim() &&
      subjectName.trim() &&
      courseId &&
      file &&
      preparedFile &&
      !isPreparingFile &&
      !uploading
  );

  useEffect(() => {
    onStateChange?.({ canPublish, uploading });
  }, [canPublish, uploading, onStateChange]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canPublish || !preparedFile) return;
    setUploading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 120000);
    try {
      const formData = new FormData();
      formData.append('file', preparedFile);
      if (previewFile) {
        formData.append('previewImage', previewFile);
      }
      if (pageCount && pageCount > 0) {
        formData.append('pageCount', String(pageCount));
      }
      formData.append('title', title.trim());
      formData.append('courseId', String(courseId));
      formData.append('subjectName', subjectName.trim());
      formData.append('type', resourceType);
      formData.append('semester', semester);
      formData.append(
        'academicYear',
        academicYear.trim() || String(new Date().getFullYear())
      );

      await api.post('/resources', formData, {
        signal: controller.signal,
        timeout: 120000,
      });
      clearFeedCache();
      toast.success('Resource published.');
      navigate('/resources', { replace: true });
    } catch (err: unknown) {
      const safeMsg = (err as { safeError?: { message?: string } })?.safeError
        ?.message;
      toast.error(
        safeMsg ||
          getApiErrorMessage(err, 'Something went wrong. Try again.')
      );
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setUploading(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? 'overflow-x-hidden'
          : 'min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors overflow-x-hidden'
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        className={embedded ? '' : 'max-w-xl mx-auto'}
      >
        {!embedded && (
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
        )}

        <div className={embedded ? 'py-1 space-y-5' : 'px-4 py-4 space-y-5'}>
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
              label="Subject"
              type="text"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
            />
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-slate-800/70" />

          <div className="space-y-4">
            <CourseSelect
              id="res-course"
              label="Course"
              value={course}
              onChange={(e) => {
                setCourse(e.target.value);
                setCourseId(e.target.courseId ?? null);
              }}
              className="w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100"
            />

            <div className="grid grid-cols-3 gap-3 items-end">
              <FloatingSelect
                id="res-type"
                label="Type"
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value)}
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

          <div className="h-px bg-slate-200/70 dark:bg-slate-800/70" />

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              File
            </label>
            {file ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
                {previewUrl && (
                  <div className="relative bg-slate-100 dark:bg-slate-800">
                    <img
                      src={previewUrl}
                      alt={file.name}
                      className="w-full max-h-56 object-cover object-top"
                    />
                    {pageCount && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-medium">
                        PDF · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <DocumentLinearIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {(() => {
                          const activeSize = (preparedFile || file).size;
                          return activeSize < 1024 * 1024
                            ? `${Math.max(1, Math.round(activeSize / 1024))} KB`
                            : `${(activeSize / (1024 * 1024)).toFixed(2)} MB`;
                        })()}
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
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer transition">
                <UploadLinearIcon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tap to choose a PDF, document, or image
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
