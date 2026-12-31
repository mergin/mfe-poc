import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  inject,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { DOCUMENT } from '@angular/common';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
/**
 * Hosts the shell navigation and manages route-level accessibility behavior.
 */
export class App {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private hasHandledInitialNavigation = false;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.handleRouteChange());
  }

  /** Moves keyboard focus to the main landmark when the skip link is activated. */
  skipToMain(event: Event): void {
    event.preventDefault();
    const main = this.document.querySelector<HTMLElement>('#main-content');
    main?.focus();
  }

  /** Moves focus to the new page after navigation, except for the initial load. */
  private handleRouteChange(): void {
    if (!this.hasHandledInitialNavigation) {
      this.hasHandledInitialNavigation = true;
      return;
    }

    afterNextRender(
      () => {
        const main = this.document.querySelector<HTMLElement>('#main-content');
        if (!main) {
          return;
        }

        const heading = main.querySelector<HTMLElement>('h1');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
        }
        (heading ?? main).focus();
      },
      { injector: this.injector },
    );
  }
}
