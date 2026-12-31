import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { App } from './app';

describe('App (shell)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        // No loader — keys are returned as-is in tests (no HTTP request for translations).
        provideTranslateService(),
      ],
    }).compileComponents();
  });

  it('should create the shell component', () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);

    // ASSERT
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand name in the header', async () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);

    // ACT
    await fixture.whenStable();

    // ASSERT
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.shell-brand')?.textContent).toContain('Microfrontend POC');
  });

  it('should render nav links for Customers and Accounts', async () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);

    // ACT
    await fixture.whenStable();

    // ASSERT
    const anchors = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.shell-nav a'),
    );
    const labels = anchors.map(a => a.textContent?.trim());
    expect(labels).toContain('nav.customers');
    expect(labels).toContain('nav.accounts');
  });

  it('should have a <main> element with router-outlet', async () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);

    // ACT
    await fixture.whenStable();

    // ASSERT
    const main = (fixture.nativeElement as HTMLElement).querySelector('main.shell-main');
    expect(main).toBeTruthy();
    expect(main?.querySelector('router-outlet')).toBeTruthy();
  });

  it('should render a skip link and target the main landmark', async () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);

    // ACT
    await fixture.whenStable();

    // ASSERT
    const el = fixture.nativeElement as HTMLElement;
    const skipLink = el.querySelector<HTMLAnchorElement>('a.skip-link');
    const main = el.querySelector<HTMLElement>('main#main-content');
    expect(skipLink?.textContent?.trim()).toBe('Skip to main content');
    expect(skipLink?.getAttribute('href')).toBe('#main-content');
    expect(main?.getAttribute('tabindex')).toBe('-1');
  });

  it('should move focus to the main landmark when the skip link is activated', async () => {
    // ARRANGE
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    // ACT
    const skipLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.skip-link',
    );
    skipLink?.click();
    fixture.detectChanges();

    // ASSERT
    const main = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#main-content');
    expect(document.activeElement).toBe(main);
  });
});
