import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CustomersService } from '@mfe-customers/customers/services';
import { AccountsService } from '@mfe-accounts/accounts/services';
import { API_BASE_URL } from './api.config';

describe('shared API configuration', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://configured.example/v2' },
      ],
    }).compileComponents();
    return {
      customers: TestBed.inject(CustomersService),
      accounts: TestBed.inject(AccountsService),
      controller: TestBed.inject(HttpTestingController),
    };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('uses the shell-provided API URL in both remote services', async () => {
    // ARRANGE
    const { customers, accounts, controller } = await setup();

    // ACT
    customers.getAll().subscribe();
    accounts.getAll().subscribe();

    // ASSERT
    const customerRequest = controller.expectOne('https://configured.example/v2/customers');
    const accountRequest = controller.expectOne('https://configured.example/v2/accounts');

    // CLEANUP
    customerRequest.flush([]);
    accountRequest.flush([]);
  });
});
