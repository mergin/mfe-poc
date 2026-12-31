import { HttpInterceptorFn } from '@angular/common/http';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { API_BASE_URL } from './api.config';

/**
 * Attaches the placeholder session token only to requests under the configured API base URL.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) {
    return next(req);
  }

  const document = inject(DOCUMENT);
  const api = new URL(inject(API_BASE_URL), document.baseURI);
  const destination = new URL(req.url, document.baseURI);
  const apiPath = api.pathname.replace(/\/+$/, '');
  const isApiRequest =
    destination.origin === api.origin &&
    (destination.pathname === apiPath || destination.pathname.startsWith(`${apiPath}/`));

  if (!isApiRequest) {
    return next(req);
  }

  // TODO: replace with a production identity provider.
  const token = sessionStorage.getItem('access_token');

  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    }),
  );
};
