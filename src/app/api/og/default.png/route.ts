import { renderDefaultOgImage } from '@/lib/ogRenderer';

export async function GET() {
  return renderDefaultOgImage();
}
