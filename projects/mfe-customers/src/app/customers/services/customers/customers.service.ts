import { Injectable, inject, Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/api.config';
import { map, Observable } from 'rxjs';
import type { Customer } from '../../../models';

function isCustomer(value: unknown): value is Customer {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'status' in value &&
    (value.status === 'active' || value.status === 'inactive')
  );
}

function parseCustomer(value: unknown): Customer {
  if (!isCustomer(value)) {
    throw new Error('Invalid customer response.');
  }
  return value;
}

function parseCustomers(value: unknown): Customer[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid customer list response.');
  }
  return value.map(parseCustomer);
}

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
      return inject(HttpClient).get<unknown>(`${base}/customers`).pipe(map(parseCustomers));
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
      return inject(HttpClient).get<unknown>(`${base}/customers/${id}`).pipe(map(parseCustomer));
    });
  }
}
