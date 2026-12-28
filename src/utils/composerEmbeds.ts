export type ComposerEmbedType = 'announcement' | 'lost-found';

export interface ComposerEmbedMeta {
  id: ComposerEmbedType;
  label: string;
  description: string;
  route: string;
}

export const COMPOSER_EMBEDS: ComposerEmbedMeta[] = [
  {
    id: 'announcement',
    label: 'Notice',
    description: 'Exams, events, or official updates',
    route: '/compose?type=announcement',
  },
  {
    id: 'lost-found',
    label: 'Claim Desk',
    description: 'Lost or found campus item',
    route: '/compose?type=lost-found',
  },
];

export function getEmbedMeta(type: ComposerEmbedType | null): ComposerEmbedMeta | null {
  if (!type) return null;
  return COMPOSER_EMBEDS.find((embed) => embed.id === type) || null;
}
