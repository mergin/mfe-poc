import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CustomerListComponent } from './customer-list.component';
import { customersDb } from '@mocks/db';
import { CustomersService } from '../services/customers';
import { CustomersServiceSpy } from '../services/customers';
import { API_BASE_URL } from '../../core/api.config';

async function setup() {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [CustomerListComponent],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      provideTranslateService(),
      { provide: CustomersService, useClass: CustomersServiceSpy },
    ],
  }).compileComponents();

  const translate = TestBed.inject(TranslateService);
  translate.setTranslation('en', {
    common: { view: 'View' },
    customers: { list: { viewCustomer: 'View customer {{name}}' } },
  });
  translate.use('en');
  const fixture = TestBed.createComponent(CustomerListComponent);
  const customersService = TestBed.inject(CustomersService) as unknown as CustomersServiceSpy;
  return { fixture, customersService };
}

describe('CustomerListComponent', () => {
  // no HTTP controller to verify when using a spy

  it('should create', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT — detectChanges() triggers resource() which fires the HTTP request
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(customersService.getAll).toHaveBeenCalled();
  });

  describe('CustomerListComponent response validation', () => {
    async function setup() {
      await TestBed.configureTestingModule({
        imports: [CustomerListComponent],
        providers: [
          provideZonelessChangeDetection(),
          provideRouter([]),
          provideHttpClient(withFetch()),
          provideHttpClientTesting(),
          provideTranslateService(),
          { provide: API_BASE_URL, useValue: 'https://api-gateway.example.com/v1' },
        ],
      }).compileComponents();
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', {
        customers: { list: { error: 'Failed to load customers.' } },
      });
      translate.use('en');
      return {
        fixture: TestBed.createComponent(CustomerListComponent),
        controller: TestBed.inject(HttpTestingController),
      };
    }

    afterEach(() => TestBed.inject(HttpTestingController).verify());

    it('shows an accessible error instead of rendering a malformed customer list', async () => {
      // ARRANGE
      const { fixture, controller } = await setup();

      // ACT
      fixture.detectChanges();
      controller
        .expectOne('https://api-gateway.example.com/v1/customers')
        .flush([customersDb[0], { id: 'invalid' }]);
      await fixture.whenStable();
      fixture.detectChanges();

      // ASSERT
      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('[role="alert"]')?.textContent).toContain(
        'Failed to load customers.',
      );
      expect(element.querySelector('table')).toBeNull();
    });
  });

  it('should show loading state before data arrives', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT — resource() fires immediately; loading state is visible before flush
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.state-msg')?.textContent).toContain('customers.list.loading');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('customers.list.loading');
    expect(customersService.getAll).toHaveBeenCalled();
  });

  it('should render all customers in a table after data loads', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT
    customersService.getAll.mockReturnValueOnce(of(customersDb));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // ASSERT
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows.length).toBe(customersDb.length);
    const table = (fixture.nativeElement as HTMLElement).querySelector('table');
    expect(table?.querySelector('caption')?.textContent).toContain('customers.list.caption');
    expect(table?.querySelectorAll('th[scope="col"]')).toHaveLength(4);
    expect(table?.closest('[role="region"]')?.getAttribute('tabindex')).toBe('0');
  });

  it('should display customer name and email in each row', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT
    customersService.getAll.mockReturnValueOnce(of(customersDb));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // ASSERT
    const firstRow = (fixture.nativeElement as HTMLElement).querySelector('tbody tr');
    expect(firstRow?.textContent).toContain(customersDb[0].name);
    expect(firstRow?.textContent).toContain(customersDb[0].email);
  });

  it('should apply the correct badge class for active/inactive status', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT
    customersService.getAll.mockReturnValueOnce(of(customersDb));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // ASSERT
    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.badge'),
    );
    expect(badges.some(b => b.classList.contains('badge--active'))).toBe(true);
    expect(badges.some(b => b.classList.contains('badge--inactive'))).toBe(true);
  });

  it('should render a "View →" link for each customer', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT
    customersService.getAll.mockReturnValueOnce(of(customersDb));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // ASSERT
    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody a');
    expect(links.length).toBe(customersDb.length);
    links.forEach((link, index) => {
      expect(link.textContent).toContain('View');
      expect(link.getAttribute('aria-label')).toBe(`View customer ${customersDb[index].name}`);
    });
  });

  it('should show error state when the API returns an error', async () => {
    // ARRANGE
    const { fixture, customersService } = await setup();

    // ACT
    customersService.getAll.mockReturnValueOnce(throwError(() => new Error('Server error')));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    // ASSERT
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('customers.list.error');
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('customers.list.error');
  });
});
