import { registerHooks } from 'node:module';
import type { ResolveFnOutput, ResolveHookContext } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const srcRoot = path.resolve(import.meta.dirname, '..', 'src');

function resolveCandidate(basePath: string): string | null {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return pathToFileURL(c).href;
    }
  }
  return null;
}

registerHooks({
  resolve(
    specifier: string,
    context: ResolveHookContext,
    nextResolve: (
      specifier: string,
      context?: ResolveHookContext
    ) => ResolveFnOutput
  ) {
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
    if (specifier === 'next/og') {
      return nextResolve('next/og.js', context);
    }
    if (specifier.startsWith('@/')) {
      const target = path.join(srcRoot, specifier.slice(2));
      const resolved = resolveCandidate(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      const target = path.resolve(parentDir, specifier);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        const resolved = resolveCandidate(target);
        if (resolved) {
          return { url: resolved, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
