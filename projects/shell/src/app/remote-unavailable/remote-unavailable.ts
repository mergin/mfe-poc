import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/** Explains a remote-loading failure and offers a full-page retry. */
@Component({
  selector: 'app-remote-unavailable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <section class="remote-unavailable">
      <h1>{{ 'remoteUnavailable.heading' | translate: { feature: featureKey | translate } }}</h1>
      <p role="alert">{{ 'remoteUnavailable.message' | translate }}</p>
      <button
        type="button"
        (click)="retry()"
      >
        {{ 'remoteUnavailable.retry' | translate }}
      </button>
    </section>
  `,
  styles: `
    .remote-unavailable {
      padding: var(--spacing-lg);
    }
  `,
})
export class RemoteUnavailable {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  protected readonly featureKey = this.getFeatureKey();

  protected retry(): void {
    const window = this.document.defaultView;
    if (!window) {
      throw new Error('Remote retry requires a browser window.');
    }
    window.location.reload();
  }

  private getFeatureKey(): string {
    const key: unknown = this.route.snapshot.data['featureKey'];
    if (typeof key !== 'string') {
      throw new Error('Remote unavailable route requires a feature translation key.');
    }
    return key;
  }
}
