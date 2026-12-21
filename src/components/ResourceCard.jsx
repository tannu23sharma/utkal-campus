const TYPE_BADGES = {
    PYQ: 'bg-amber-100 text-amber-800',
    NOTES: 'bg-sky-100 text-sky-800',
    SYLLABUS: 'bg-emerald-100 text-emerald-800',
};

export default function ResourceCard({ doc, onDelete }) {
    return (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${TYPE_BADGES[doc.type]}`}>
            {doc.type}
          </span>
                    <span className="text-xs font-medium text-slate-600">
            {doc.department} • Sem {doc.semester} {doc.academicYear ? `• ${doc.academicYear}` : ''}
          </span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm">{doc.title}</h4>
                <p className="text-xs text-slate-500">
                    Subject: {doc.subjectName} • Uploaded by {doc.uploadedByName}
                </p>
            </div>

            <div className="flex items-center gap-2">
                <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-medium rounded-lg"
                >
                    View / Download
                </a>

                {doc.isUploader && (
                    <button
                        onClick={onDelete}
                        className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-medium rounded-lg"
                    >
                        Delete
                    </button>
                )}
            </div>
        </div>
    );
}
