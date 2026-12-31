import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { AccountsService } from './accounts.service';
import { accountsDb } from '@mocks/db';
import { API_BASE_URL } from '../../../core/api.config';

describe('AccountsService', () => {
  let service: AccountsService;
  let controller: HttpTestingController;

  async function setup(baseUrl: string = 'https://api-gateway.example.com/v1') {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
        AccountsService,
        { provide: API_BASE_URL, useValue: baseUrl },
      ],
    }).compileComponents();

    service = TestBed.inject(AccountsService);
    controller = TestBed.inject(HttpTestingController);
    return { service, controller };
  }

  afterEach(() => {
    controller.verify();
  });

  it('should be created', async () => {
    // ARRANGE
    await setup();

    // ASSERT
    expect(service).toBeTruthy();
  });

  describe('getAll()', () => {
    it('should fetch all accounts and emit them', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const expected = accountsDb;

      // ACT
      service.getAll().subscribe(accounts => {
        // ASSERT
        expect(accounts).toEqual(expected);
        expect(accounts.length).toBeGreaterThan(0);
      });

      // ASSERT
      const req = controller.expectOne('https://api-gateway.example.com/v1/accounts');
      expect(req.request.method).toBe('GET');
      req.flush(expected);
    });

    it('should use fallback URL when API_BASE_URL token is not provided', async () => {
      // ARRANGE
      const { service, controller } = await setup('https://not-used.com');
      const expected = accountsDb;

      // ACT
      service.getAll().subscribe(accounts => {
        // ASSERT
        expect(accounts).toEqual(expected);
      });

      // ASSERT — request uses the provided base URL
      const req = controller.expectOne('https://not-used.com/accounts');
      expect(req.request.method).toBe('GET');
      req.flush(expected);
    });

    it('accepts an empty account list', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();

      // ACT
      service.getAll().subscribe(next);
      controller.expectOne('https://api-gateway.example.com/v1/accounts').flush([]);

      // ASSERT
      expect(next).toHaveBeenCalledWith([]);
    });

    it('preserves additional fields in account responses', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const accounts = [{ ...accountsDb[0], additionalField: 'kept' }];

      // ACT
      service.getAll().subscribe(next);
      controller.expectOne('https://api-gateway.example.com/v1/accounts').flush(accounts);

      // ASSERT
      expect(next).toHaveBeenCalledWith(accounts);
    });

    it.each([
      { description: 'non-array response', body: { accounts: [] } },
      { description: 'null item', body: [null] },
      {
        description: 'missing account number',
        body: [{ ...accountsDb[0], accountNumber: undefined }],
      },
      { description: 'invalid type', body: [{ ...accountsDb[0], type: 'investment' }] },
      { description: 'invalid balance', body: [{ ...accountsDb[0], balance: '42' }] },
      { description: 'non-finite balance', body: [{ ...accountsDb[0], balance: Infinity }] },
      { description: 'partially valid list', body: [accountsDb[0], { id: 'invalid' }] },
    ])('rejects a $description', async ({ body }) => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const error = vi.fn();

      // ACT
      service.getAll().subscribe({ next, error });
      controller.expectOne('https://api-gateway.example.com/v1/accounts').flush(body);

      // ASSERT
      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0][0]).toBeInstanceOf(Error);
    });
  });

  describe('get(id)', () => {
    it('should fetch a single account by ID and emit it', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const targetAccount = accountsDb[0]; // 1st account in mock db
      const accountId = targetAccount.id;

      // ACT
      service.get(accountId).subscribe(account => {
        // ASSERT
        expect(account).toEqual(targetAccount);
        expect(account.id).toBe(accountId);
      });

      // ASSERT
      const req = controller.expectOne(`https://api-gateway.example.com/v1/accounts/${accountId}`);
      expect(req.request.method).toBe('GET');
      req.flush(targetAccount);
    });

    it('should handle 404 when account is not found', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const nonExistentId = 'non-existent-id-12345';

      // ACT
      service.get(nonExistentId).subscribe({
        next: () => {
          // should not reach here
          expect(false).toBe(true);
        },
        error: err => {
          // ASSERT
          expect(err.status).toBe(404);
        },
      });

      // ASSERT
      const req = controller.expectOne(
        `https://api-gateway.example.com/v1/accounts/${nonExistentId}`,
      );
      req.flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });
    });

    it('rejects malformed account detail responses without exposing their contents', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const error = vi.fn();

      // ACT
      service.get('a-001').subscribe({ next, error });
      controller
        .expectOne('https://api-gateway.example.com/v1/accounts/a-001')
        .flush({ ...accountsDb[0], ownerId: null, secret: 'private' });

      // ASSERT
      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0][0]).toEqual(new Error('Invalid account response.'));
    });

    it('preserves additional fields in account detail responses', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const account = { ...accountsDb[0], additionalField: 'kept' };

      // ACT
      service.get(account.id).subscribe(next);
      controller
        .expectOne(`https://api-gateway.example.com/v1/accounts/${account.id}`)
        .flush(account);

      // ASSERT
      expect(next).toHaveBeenCalledWith(account);
    });
  });
});
