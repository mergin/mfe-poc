import { API_BASE_URL } from './core/api.config';
import { appConfig } from './app.config';
import { TitleStrategy } from '@angular/router';
import { AppTitleStrategy } from '../../../../shared/app-title.strategy';

describe('shell appConfig', () => {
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

  it('should provide the accessible app title strategy', () => {
    // ARRANGE
    const providers = appConfig.providers as Array<{ provide?: unknown; useClass?: unknown }>;

    // ACT
    const titleProvider = providers.find(provider => provider?.provide === TitleStrategy);

    // ASSERT
    expect(titleProvider?.useClass).toBe(AppTitleStrategy);
  });
});
