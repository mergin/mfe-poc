import { InjectionToken } from '@angular/core';
import type { ZodType } from 'zod';

/** Base URL of the API gateway, shared by the shell and standalone remotes. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

/**
 * Validates an API response without exposing response contents in errors.
 * @param schema Generated schema for the expected response.
 * @param value Untrusted response body.
 * @param errorMessage Safe message to use when validation fails.
 * @returns The validated response.
 */
export function parseApiResponse<T>(schema: ZodType<T>, value: unknown, errorMessage: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(errorMessage);
  }
  return result.data;
}
