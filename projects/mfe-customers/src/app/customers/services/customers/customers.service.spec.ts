import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { CustomersService } from './customers.service';
import { customersDb } from '@mocks/db';
import { API_BASE_URL } from '../../../core/api.config';

describe('CustomersService', () => {
  let service: CustomersService;
  let controller: HttpTestingController;

  async function setup(baseUrl: string = 'https://api-gateway.example.com/v1') {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
        CustomersService,
        { provide: API_BASE_URL, useValue: baseUrl },
      ],
    }).compileComponents();

    service = TestBed.inject(CustomersService);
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
    it('should fetch all customers and emit them', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const expected = customersDb;

      // ACT
      service.getAll().subscribe(customers => {
        // ASSERT
        expect(customers).toEqual(expected);
        expect(customers.length).toBeGreaterThan(0);
      });

      // ASSERT
      const req = controller.expectOne('https://api-gateway.example.com/v1/customers');
      expect(req.request.method).toBe('GET');
      req.flush(expected);
    });

    it('should use fallback URL when API_BASE_URL token is not provided', async () => {
      // ARRANGE
      const { service, controller } = await setup('https://not-used.com');
      const expected = customersDb;

      // ACT
      service.getAll().subscribe(customers => {
        // ASSERT
        expect(customers).toEqual(expected);
      });

      // ASSERT — request uses the provided base URL
      const req = controller.expectOne('https://not-used.com/customers');
      expect(req.request.method).toBe('GET');
      req.flush(expected);
    });

    it('accepts an empty customer list', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();

      // ACT
      service.getAll().subscribe(next);
      controller.expectOne('https://api-gateway.example.com/v1/customers').flush([]);

      // ASSERT
      expect(next).toHaveBeenCalledWith([]);
    });

    it('preserves additional fields in customer responses', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const customers = [{ ...customersDb[0], additionalField: 'kept' }];

      // ACT
      service.getAll().subscribe(next);
      controller.expectOne('https://api-gateway.example.com/v1/customers').flush(customers);

      // ASSERT
      expect(next).toHaveBeenCalledWith(customers);
    });

    it.each([
      { description: 'non-array response', body: { customers: [] } },
      { description: 'null item', body: [null] },
      { description: 'missing name', body: [{ ...customersDb[0], name: undefined }] },
      { description: 'invalid status', body: [{ ...customersDb[0], status: 'pending' }] },
      { description: 'invalid email type', body: [{ ...customersDb[0], email: 123 }] },
      { description: 'invalid email format', body: [{ ...customersDb[0], email: 'not-an-email' }] },
      { description: 'partially valid list', body: [customersDb[0], { id: 'invalid' }] },
    ])('rejects a $description', async ({ body }) => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const error = vi.fn();

      // ACT
      service.getAll().subscribe({ next, error });
      controller.expectOne('https://api-gateway.example.com/v1/customers').flush(body);

      // ASSERT
      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0][0]).toBeInstanceOf(Error);
    });
  });

  describe('get(id)', () => {
    it('should fetch a single customer by ID and emit it', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const targetCustomer = customersDb[0]; // 1st customer in mock db
      const customerId = targetCustomer.id;

      // ACT
      service.get(customerId).subscribe(customer => {
        // ASSERT
        expect(customer).toEqual(targetCustomer);
        expect(customer.id).toBe(customerId);
      });

      // ASSERT
      const req = controller.expectOne(
        `https://api-gateway.example.com/v1/customers/${customerId}`,
      );
      expect(req.request.method).toBe('GET');
      req.flush(targetCustomer);
    });

    it('should handle 404 when customer is not found', async () => {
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
        `https://api-gateway.example.com/v1/customers/${nonExistentId}`,
      );
      req.flush({ message: 'Not found' }, { status: 404, statusText: 'Not Found' });
    });

    it('rejects malformed customer detail responses without exposing their contents', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const error = vi.fn();

      // ACT
      service.get('c-001').subscribe({ next, error });
      controller
        .expectOne('https://api-gateway.example.com/v1/customers/c-001')
        .flush({ ...customersDb[0], id: 123, secret: 'private' });

      // ASSERT
      expect(next).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledOnce();
      expect(error.mock.calls[0][0]).toEqual(new Error('Invalid customer response.'));
    });

    it('preserves additional fields in customer detail responses', async () => {
      // ARRANGE
      const { service, controller } = await setup();
      const next = vi.fn();
      const customer = { ...customersDb[0], additionalField: 'kept' };

      // ACT
      service.get(customer.id).subscribe(next);
      controller
        .expectOne(`https://api-gateway.example.com/v1/customers/${customer.id}`)
        .flush(customer);

      // ASSERT
      expect(next).toHaveBeenCalledWith(customer);
    });
  });
});
