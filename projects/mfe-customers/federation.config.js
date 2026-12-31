const {
  withNativeFederation,
  fromPackageJson,
} = require('@angular-architects/native-federation/config');

module.exports = withNativeFederation({
  name: 'mfe-customers',

  exposes: {
    './Routes': './projects/mfe-customers/src/app/customers.routes.ts',
  },

  shared: fromPackageJson({ singleton: true, strictVersion: true, requiredVersion: 'auto' }).patch(
    ['@angular/*'],
    { includeSecondaries: { keepAll: true } },
  ),
  sharedMappings: ['@shared/api'],

  skip: ['rxjs/ajax', 'rxjs/fetch', 'rxjs/testing', 'rxjs/webSocket'],

  features: {
    ignoreUnusedDeps: true,
    denseExternals: true,
  },
});
