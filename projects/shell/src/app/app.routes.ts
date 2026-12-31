import { Routes } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';

function requireRoutes(value: unknown): Routes {
  if (!Array.isArray(value)) {
    throw new Error('Remote did not expose a route array.');
  }
  return value;
}

function remoteUnavailable(remoteName: string, featureKey: string): Routes {
  console.error(`Unable to load microfrontend "${remoteName}".`);
  return [
    {
      path: '**',
      title: 'documentTitles.remoteUnavailable',
      data: { featureKey },
      loadComponent: () =>
        import('./remote-unavailable/remote-unavailable').then(m => m.RemoteUnavailable),
    },
  ];
}

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'customers',
    pathMatch: 'full',
  },
  {
    path: 'customers',
    loadChildren: () =>
      loadRemoteModule('mfe-customers', './Routes')
        .then(m => requireRoutes(m.CUSTOMERS_ROUTES))
        .catch(() => remoteUnavailable('mfe-customers', 'nav.customers')),
  },
  {
    path: 'accounts',
    loadChildren: () =>
      loadRemoteModule('mfe-accounts', './Routes')
        .then(m => requireRoutes(m.ACCOUNTS_ROUTES))
        .catch(() => remoteUnavailable('mfe-accounts', 'nav.accounts')),
  },
  {
    path: '**',
    redirectTo: 'customers',
  },
];
