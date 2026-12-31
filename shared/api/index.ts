import { InjectionToken } from '@angular/core';

/** Base URL of the API gateway, shared by the shell and standalone remotes. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');
