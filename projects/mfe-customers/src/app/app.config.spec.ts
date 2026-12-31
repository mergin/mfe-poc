import { API_BASE_URL } from './core/api.config';
import { appConfig } from './app.config';
import { TitleStrategy } from '@angular/router';
import { AppTitleStrategy } from '../../../../shared/app-title.strategy';

describe('mfe-customers appConfig', () => {
  it('should define providers', () => {
    // ASSERT
    expect(appConfig.providers).toBeTruthy();
    expect(appConfig.providers?.length).toBeGreaterThan(0);
  });

  it('should provide API_BASE_URL value', () => {
    // ARRANGE
    const providers = appConfig.providers as Array<{ provide?: unknown; useValue?: string }>;
    const apiProvider = providers.find(provider => provider?.provide === API_BASE_URL);

    // ASSERT
    expect(apiProvider?.useValue).toBe('https://api-gateway.example.com/v1');
  });

  it('provides the shared title strategy for standalone use', () => {
    // ARRANGE
    const providers = appConfig.providers as Array<{ provide?: unknown; useClass?: unknown }>;

    // ACT
    const provider = providers.find(item => item.provide === TitleStrategy);

    // ASSERT
    expect(provider?.useClass).toBe(AppTitleStrategy);
  });
});
