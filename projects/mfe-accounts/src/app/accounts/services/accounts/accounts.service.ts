import { Injectable, inject, Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/api.config';
import { map, Observable } from 'rxjs';
import { parseApiResponse } from '@shared/api';
import { zGetAccountsByIdResponse, zGetAccountsResponse } from '@shared/models';
import type { Account } from '../../../models';

/**
 * Service responsible for retrieving account information from the API.
 */

@Injectable({ providedIn: 'root' })
export class AccountsService {
  private readonly _injector = inject(Injector);

  /**
   * Returns all accounts available to the user.
   * @returns Observable emitting accounts or an error for an invalid response.
   */
  getAll(): Observable<Account[]> {
    return runInInjectionContext(this._injector, () => {
      const base = inject(API_BASE_URL, { optional: true }) ?? 'https://api-gateway.example.com/v1';
      return inject(HttpClient)
        .get<unknown>(`${base}/accounts`)
        .pipe(
          map(value =>
            parseApiResponse(zGetAccountsResponse, value, 'Invalid account list response.'),
          ),
        );
    });
  }

  /**
   * Loads details for a single account.
   * @param id Identifier of the account to retrieve.
   * @returns Observable emitting the requested account or an error for an invalid response.
   */
  get(id: string): Observable<Account> {
    return runInInjectionContext(this._injector, () => {
      const base = inject(API_BASE_URL, { optional: true }) ?? 'https://api-gateway.example.com/v1';
      return inject(HttpClient)
        .get<unknown>(`${base}/accounts/${id}`)
        .pipe(
          map(value =>
            parseApiResponse(zGetAccountsByIdResponse, value, 'Invalid account response.'),
          ),
        );
    });
  }
}
