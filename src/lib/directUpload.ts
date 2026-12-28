'use client';

import api from './apiClient';
import { supabase } from './supabase';

export type DirectUploadPurpose =
  | 'resource'
  | 'resource-preview'
  | 'post-image'
  | 'comment-media';

export interface SignedUploadResponse {
  bucket: string;
  path: string;
  token: string;
  signedUrl: string;
  uploadToken: string;
  contentType: string;
  publicId?: string;
}

export interface DirectUploadOptions {
  purpose: DirectUploadPurpose;
  file: File;
  courseId?: number;
  academicYear?: string;
  subjectName?: string;
  publicId?: string;
  postId?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

export interface DirectUploadResult {
  uploadToken: string;
  bucket: string;
  path: string;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  publicId?: string;
}

async function requestSignedUpload(
  options: DirectUploadOptions
): Promise<SignedUploadResponse> {
  const { data } = await api.post<SignedUploadResponse>(
    '/uploads/sign',
    {
      purpose: options.purpose,
      fileName: options.file.name,
      contentType: options.file.type || 'application/octet-stream',
      sizeBytes: options.file.size,
      courseId: options.courseId,
      academicYear: options.academicYear,
      subjectName: options.subjectName,
      publicId: options.publicId,
      postId: options.postId,
    },
    { signal: options.signal }
  );
  return data;
}

export async function uploadFileDirectly(
  options: DirectUploadOptions
): Promise<DirectUploadResult> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const signed = await requestSignedUpload(options);
      options.onProgress?.(20);

      const { error } = await supabase.storage
        .from(signed.bucket)
        .uploadToSignedUrl(signed.path, signed.token, options.file, {
          contentType: signed.contentType,
          upsert: false,
        });

      if (error) {
        throw new Error(error.message || 'Direct upload failed.');
      }

      options.onProgress?.(90);
      return {
        uploadToken: signed.uploadToken,
        bucket: signed.bucket,
        path: signed.path,
        contentType: signed.contentType,
        sizeBytes: options.file.size,
        originalName: options.file.name,
        publicId: signed.publicId,
      };
    } catch (err) {
      lastError = err;
      if (options.signal?.aborted) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Couldn't upload that file.");
}
