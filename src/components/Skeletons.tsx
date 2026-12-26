function Bone({ className = '' }) {
    return (
        <div
            className={`motion-safe:animate-pulse rounded-md bg-slate-200 dark:bg-slate-800/80 ${className}`}
        />
    );
}

export function PostListSkeleton({ count = 4 }) {
    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="py-3 px-2 sm:px-3 flex gap-2.5">
                    <Bone className="w-9 h-9 rounded-full shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2.5">
                        <div className="flex items-center gap-2">
                            <Bone className="h-3.5 w-28" />
                            <Bone className="h-3 w-10" />
                        </div>
                        <Bone className="h-4 w-3/4" />
                        <div className="space-y-1.5">
                            <Bone className="h-3.5 w-full" />
                            <Bone className="h-3.5 w-5/6" />
                        </div>
                        <div className="pt-2 flex items-center justify-between max-w-sm">
                            <Bone className="h-4 w-8" />
                            <Bone className="h-4 w-8" />
                            <Bone className="h-4 w-6" />
                            <Bone className="h-4 w-12" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

export function AnnouncementsSkeleton({ count = 4 }) {
    return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="py-3 px-2 sm:px-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                        <Bone className="h-3 w-28" />
                        <Bone className="h-3 w-12" />
                    </div>
                    <Bone className="h-4 w-2/3" />
                    <div className="space-y-1.5">
                        <Bone className="h-3.5 w-full" />
                        <Bone className="h-3.5 w-4/5" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function ResourcesSkeleton({ count = 5 }) {
    return (
        <div className="space-y-1">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="flex items-center py-3.5 px-3">
                    <div className="flex items-center gap-3">
                        <Bone className="w-5 h-5 rounded" />
                        <Bone className="h-4 w-44 sm:w-56" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function ProfileSkeleton() {
    return (
        <div className="space-y-5">
            <div className="space-y-3">
                <Bone className="-mx-3 sm:-mx-4 -mt-4 sm:-mt-8 h-28 rounded-none" />
                <div className="px-3 -mt-10 flex items-end justify-between gap-3">
                    <Bone className="w-20 h-20 rounded-full shrink-0 border-4 border-slate-50 dark:border-slate-950" />
                    <Bone className="h-7 w-24 rounded-full" />
                </div>
                <div className="px-3 space-y-2">
                    <Bone className="h-5 w-36" />
                    <Bone className="h-3 w-48" />
                </div>
                <div className="px-3 flex items-center gap-3 pt-1">
                    <Bone className="h-3.5 w-44" />
                </div>
            </div>
            <div className="flex gap-6 border-b border-slate-200 dark:border-slate-800 px-2 pb-2.5">
                <Bone className="h-4 w-16" />
                <Bone className="h-4 w-20" />
                <Bone className="h-4 w-20" />
            </div>
            <PostListSkeleton count={3} />
        </div>
    );
}

export function NotificationsSkeleton({ count = 5 }) {
    return (
        <div className="space-y-2">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="py-3.5 px-2 space-y-1.5">
                    <Bone className="h-3.5 w-5/6" />
                    <Bone className="h-3 w-20" />
                </div>
            ))}
        </div>
    );
}
