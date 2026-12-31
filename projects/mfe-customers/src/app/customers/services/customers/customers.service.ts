import { Injectable, inject, Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/api.config';
import { map, Observable } from 'rxjs';
import { parseApiResponse } from '@shared/api';
import { zGetCustomersByIdResponse, zGetCustomersResponse } from '@shared/models';
import type { Customer } from '../../../models';

/**
 * Service responsible for retrieving customer data from the server.
 */

@Injectable({ providedIn: 'root' })
export class CustomersService {
  // capture the injector at construction time so we can run `inject()` later
  // inside `runInInjectionContext` from a valid context.
  private readonly _injector = inject(Injector);

  /**
   * Retrieves the complete list of customers.
   * @returns Observable emitting customers or an error for an invalid response.
   */
  getAll(): Observable<Customer[]> {
    return runInInjectionContext(this._injector, () => {
      const base = inject(API_BASE_URL, { optional: true }) ?? 'https://api-gateway.example.com/v1';
      return inject(HttpClient)
        .get<unknown>(`${base}/customers`)
        .pipe(
          map(value =>
            parseApiResponse(zGetCustomersResponse, value, 'Invalid customer list response.'),
          ),
        );
    });
  }

  /**
   * Fetches a single customer by its unique identifier.
   * @param id The ID of the customer to load.
   * @returns Observable emitting the requested customer or an error for an invalid response.
   */
  get(id: string): Observable<Customer> {
    return runInInjectionContext(this._injector, () => {
      const base = inject(API_BASE_URL, { optional: true }) ?? 'https://api-gateway.example.com/v1';
      return inject(HttpClient)
        .get<unknown>(`${base}/customers/${id}`)
        .pipe(
          map(value =>
            parseApiResponse(zGetCustomersByIdResponse, value, 'Invalid customer response.'),
          ),
        );
    });
  }
}
