import { Injectable, inject, Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/api.config';
import { map, Observable } from 'rxjs';
import type { Account } from '../../../models';

function isAccount(value: unknown): value is Account {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'accountNumber' in value &&
    typeof value.accountNumber === 'string' &&
    'type' in value &&
    (value.type === 'checking' || value.type === 'savings' || value.type === 'credit') &&
    'balance' in value &&
    typeof value.balance === 'number' &&
    Number.isFinite(value.balance) &&
    'currency' in value &&
    typeof value.currency === 'string' &&
    'ownerId' in value &&
    typeof value.ownerId === 'string'
  );
}

function parseAccount(value: unknown): Account {
  if (!isAccount(value)) {
    throw new Error('Invalid account response.');
  }
  return value;
}

function parseAccounts(value: unknown): Account[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid account list response.');
  }
  return value.map(parseAccount);
}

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
      return inject(HttpClient).get<unknown>(`${base}/accounts`).pipe(map(parseAccounts));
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
      return inject(HttpClient).get<unknown>(`${base}/accounts/${id}`).pipe(map(parseAccount));
    });
  }
}
