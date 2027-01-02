import React, { useEffect, useState } from 'react';
import { useNavigate } from '@/lib/navigation';
import {
  AltArrowLeftLinearIcon,
  DocumentLinearIcon,
  TrashBinTrashLinearIcon,
  UploadLinearIcon,
} from '@solar-icons/react';
import api from '@/lib/apiClient';
import { uploadFileDirectly } from '@/lib/directUpload';
import CourseSelect from '../components/CourseSelect';
import YearSelect from '../components/YearSelect';
import { FloatingInput } from '../components/FloatingField';
import { useSmartBack } from '../utils/useSmartBack';
import { usePublishQueue } from '../context/PublishQueueContext';
import { compressForUpload } from '../utils/compressUpload';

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
  const { enqueue } = usePublishQueue();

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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canPublish || !preparedFile || !courseId) return;
    setUploading(true);

    const payload = {
      file: preparedFile,
      previewFile,
      pageCount,
      title: title.trim(),
      courseId: String(courseId),
      subjectName: subjectName.trim(),
      type: resourceType,
      semester,
      academicYear: academicYear.trim() || String(new Date().getFullYear()),
    };

    enqueue({
      kind: 'resource',
      label: 'Uploading resource...',
      successMessage: 'Resource published.',
      errorFallback: 'Something went wrong. Try again.',
      run: async (setStatus, setProgress) => {
        setStatus('uploading');
        setProgress(2);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 120000);
        try {
          const resourceUpload = await uploadFileDirectly({
            purpose: 'resource',
            file: payload.file,
            courseId: Number(payload.courseId),
            subjectName: payload.subjectName,
            academicYear: payload.academicYear,
            signal: controller.signal,
            onProgress: (pct) => setProgress(Math.round(pct * (payload.previewFile ? 0.6 : 0.9))),
          });

          let previewUploadToken: string | null = null;
          if (payload.previewFile) {
            const previewUpload = await uploadFileDirectly({
              purpose: 'resource-preview',
              file: payload.previewFile,
              courseId: Number(payload.courseId),
              subjectName: payload.subjectName,
              academicYear: payload.academicYear,
              publicId: resourceUpload.publicId,
              signal: controller.signal,
              onProgress: (pct) => setProgress(60 + Math.round(pct * 0.3)),
            });
            previewUploadToken = previewUpload.uploadToken;
          }

          await api.post(
            '/resources',
            {
              title: payload.title,
              courseId: Number(payload.courseId),
              subjectName: payload.subjectName,
              type: payload.type,
              semester: Number(payload.semester),
              academicYear: payload.academicYear,
              pageCount:
                payload.pageCount && payload.pageCount > 0
                  ? payload.pageCount
                  : null,
              fileUploadToken: resourceUpload.uploadToken,
              previewUploadToken,
              publicId: resourceUpload.publicId ?? null,
            },
            {
              signal: controller.signal,
              timeout: 120000,
            }
          );
          setProgress(100);
        } finally {
          clearTimeout(timeoutId);
        }
      },
    });

    navigate('/resources', { replace: true });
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
          <div className="space-y-3">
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
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <YearSelect
                  label="Semester"
                  minYear={1}
                  maxYear={10}
                  value={semester}
                  onChange={setSemester}
              />
              <YearSelect
                  label="Year"
                  minYear={new Date().getFullYear() - 5}
                  maxYear={new Date().getFullYear()}
                  value={academicYear}
                  onChange={setAcademicYear}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 select-none shrink-0">
                Type
              </span>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                {RESOURCE_TYPES.map((t) => {
                  const active = resourceType === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setResourceType(t.value)}
                      className={`h-8 px-3.5 rounded-full text-xs font-semibold transition select-none ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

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
        </div>
      </form>
    </div>
  );
}
