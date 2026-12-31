import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID, provideZonelessChangeDetection } from '@angular/core';
import { authInterceptor } from './auth.interceptor';
import { API_BASE_URL } from './api.config';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api-gateway.example.com/v1' },
      ],
    });

    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    sessionStorage.clear();
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('should not add Authorization header when no token is stored', () => {
    // ARRANGE — sessionStorage is empty (cleared in beforeEach)

    // ACT
    http.get('https://api-gateway.example.com/v1/test').subscribe();

    // ASSERT
    const req = controller.expectOne('https://api-gateway.example.com/v1/test');
    expect(req.request.headers.has('Authorization')).toBe(false);

    // CLEANUP
    req.flush({});
  });

  it('should add Authorization: Bearer <token> header when token is in sessionStorage', () => {
    // ARRANGE
    sessionStorage.setItem('access_token', 'my-test-token');

    // ACT
    http.get('https://api-gateway.example.com/v1/test').subscribe();

    // ASSERT
    const req = controller.expectOne('https://api-gateway.example.com/v1/test');
    expect(req.request.headers.get('Authorization')).toBe('Bearer my-test-token');

    // CLEANUP
    req.flush({});
  });

  it('should forward the request unchanged when no token is present', () => {
    // ARRANGE — sessionStorage is empty (cleared in beforeEach)

    // ACT
    http.get('https://api-gateway.example.com/v1/data', { params: { page: '1' } }).subscribe();

    // ASSERT
    const req = controller.expectOne(r => r.url === 'https://api-gateway.example.com/v1/data');
    expect(req.request.params.get('page')).toBe('1');

    // CLEANUP
    req.flush([]);
  });

  it('should pass through non-GET requests with the token attached', () => {
    // ARRANGE
    sessionStorage.setItem('access_token', 'post-token');
    const body = { name: 'test' };

    // ACT
    http.post('https://api-gateway.example.com/v1/resource', body).subscribe();

    // ASSERT
    const req = controller.expectOne('https://api-gateway.example.com/v1/resource');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer post-token');

    // CLEANUP
    req.flush({});
  });

  it.each([
    '/i18n/en.json',
    '/federation.manifest.json',
    'https://other.example.com/v1/customers',
    'https://api-gateway.example.com.evil.example/v1/customers',
    'http://api-gateway.example.com/v1/customers',
    'https://api-gateway.example.com:8443/v1/customers',
    'https://api-gateway.example.com/v10/customers',
    'https://api-gateway.example.com/v1/../other',
  ])('does not attach the token to an untrusted request: %s', url => {
    // ARRANGE
    sessionStorage.setItem('access_token', 'my-test-token');

    // ACT
    http.get(url).subscribe();

    // ASSERT
    const req = controller.expectOne(url);
    expect(req.request.headers.has('Authorization')).toBe(false);

    // CLEANUP
    req.flush({});
  });

  it('attaches the token to the API base URL itself', () => {
    // ARRANGE
    sessionStorage.setItem('access_token', 'my-test-token');

    // ACT
    http.get('https://api-gateway.example.com/v1?query=value').subscribe();

    // ASSERT
    const req = controller.expectOne('https://api-gateway.example.com/v1?query=value');
    expect(req.request.headers.get('Authorization')).toBe('Bearer my-test-token');

    // CLEANUP
    req.flush({});
  });

  it('supports a relative API base without attaching tokens to adjacent paths', () => {
    // ARRANGE
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1/' },
      ],
    });
    const relativeHttp = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    sessionStorage.setItem('access_token', 'my-test-token');

    // ACT
    relativeHttp.get('/api/v1/customers').subscribe();
    relativeHttp.get('/api/v10/customers').subscribe();

    // ASSERT
    const trusted = controller.expectOne('/api/v1/customers');
    const untrusted = controller.expectOne('/api/v10/customers');
    expect(trusted.request.headers.get('Authorization')).toBe('Bearer my-test-token');
    expect(untrusted.request.headers.has('Authorization')).toBe(false);

    // CLEANUP
    trusted.flush({});
    untrusted.flush({});
  });

  it('does not access browser storage during server rendering', () => {
    // ARRANGE
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: API_BASE_URL, useValue: 'https://api-gateway.example.com/v1' },
      ],
    });
    const serverHttp = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    sessionStorage.setItem('access_token', 'my-test-token');

    // ACT
    serverHttp.get('https://api-gateway.example.com/v1/test').subscribe();

    // ASSERT
    const req = controller.expectOne('https://api-gateway.example.com/v1/test');
    expect(req.request.headers.has('Authorization')).toBe(false);

    // CLEANUP
    req.flush({});
  });
});
