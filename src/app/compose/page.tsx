import { CreatePostClient } from '@/components/PageClientWrappers';

type CreateMode = 'post' | 'announcement' | 'resource' | 'lost-found';

const VALID_MODES = new Set<CreateMode>([
  'post',
  'announcement',
  'resource',
  'lost-found',
]);

export default async function ComposePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const candidate = (type || '').trim().toLowerCase() as CreateMode;
  const mode: CreateMode = VALID_MODES.has(candidate) ? candidate : 'post';
  return <CreatePostClient mode={mode} />;
}
