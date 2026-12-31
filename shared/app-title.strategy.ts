import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { startWith, Subscription, switchMap } from 'rxjs';

/**
 * Keeps the document title and language in sync with the active translations.
 */
@Injectable()
export class AppTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private titleSubscription?: Subscription;

  constructor() {
    super();
    const language = this.translate.getCurrentLang();
    if (language) {
      this.document.documentElement.lang = language;
    }

    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ lang }) => {
      this.document.documentElement.lang = lang;
    });
  }

  /** Updates the document title for the active route and subsequent translation changes. */
  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot) ?? 'documentTitles.app';
    this.titleSubscription?.unsubscribe();
    this.titleSubscription = this.translate.onTranslationRefresh
      .pipe(
        startWith(undefined),
        switchMap(() => this.translate.get(key)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value: unknown) => {
        if (typeof value !== 'string') {
          throw new Error(`Document title translation "${key}" must be a string.`);
        }
        this.title.setTitle(value);
      });
  }
}
