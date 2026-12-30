export async function waitForPressFeedback(ms = 160): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
