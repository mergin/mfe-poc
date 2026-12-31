import { DOCUMENT } from '@angular/common';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, of, Subject } from 'rxjs';
import { AppTitleStrategy } from '../../../../../shared/app-title.strategy';

@Component({ template: '' })
class TestPage {}

describe('AppTitleStrategy', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'customers', component: TestPage, title: 'documentTitles.customers' },
          { path: 'accounts', component: TestPage, title: 'documentTitles.accounts' },
          { path: 'untitled', component: TestPage },
        ]),
        provideTranslateService(),
        { provide: TitleStrategy, useClass: AppTitleStrategy },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      documentTitles: {
        app: 'Microfrontend POC',
        customers: 'Customers | Microfrontend POC',
        accounts: 'Accounts | Microfrontend POC',
      },
    });
    translate.setTranslation('fr', {
      documentTitles: {
        app: 'Microfrontend POC',
        customers: 'Clients | Microfrontend POC',
        accounts: 'Comptes | Microfrontend POC',
      },
    });
    await firstValueFrom(translate.use('en'));

    return {
      harness: await RouterTestingHarness.create(),
      translate,
      title: TestBed.inject(Title),
      document: TestBed.inject(DOCUMENT),
    };
  }

  afterEach(() => {
    TestBed.inject(DOCUMENT).documentElement.lang = 'en';
  });

  it('updates the route title and document language when the language changes', async () => {
    // ARRANGE
    const { harness, translate, title, document } = await setup();
    await harness.navigateByUrl('/customers', TestPage);

    // ACT
    await firstValueFrom(translate.use('fr'));

    // ASSERT
    expect(title.getTitle()).toBe('Clients | Microfrontend POC');
    expect(document.documentElement.lang).toBe('fr');

    // ACT
    await harness.navigateByUrl('/accounts', TestPage);

    // ASSERT
    expect(title.getTitle()).toBe('Comptes | Microfrontend POC');
  });

  it('refreshes the active title when translations are updated', async () => {
    // ARRANGE
    const { harness, translate, title } = await setup();
    await harness.navigateByUrl('/customers', TestPage);

    // ACT
    translate.setTranslation('en', { documentTitles: { customers: 'Updated customers' } }, true);

    // ASSERT
    expect(title.getTitle()).toBe('Updated customers');
  });

  it('uses the translated application title when a route has no title', async () => {
    // ARRANGE
    const { harness, title } = await setup();
    await harness.navigateByUrl('/customers', TestPage);

    // ACT
    await harness.navigateByUrl('/untitled', TestPage);

    // ASSERT
    expect(title.getTitle()).toBe('Microfrontend POC');
  });

  it('does not apply a delayed title from a previous route', async () => {
    // ARRANGE
    const { harness, translate, title } = await setup();
    const delayedTitle = new Subject<string>();
    vi.spyOn(translate, 'get').mockImplementation(key =>
      key === 'documentTitles.customers' ? delayedTitle : of('Accounts | Microfrontend POC'),
    );

    // ACT
    await harness.navigateByUrl('/customers', TestPage);
    await harness.navigateByUrl('/accounts', TestPage);
    delayedTitle.next('Stale customer title');

    // ASSERT
    expect(title.getTitle()).toBe('Accounts | Microfrontend POC');
  });
});
