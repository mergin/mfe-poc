const {
  withNativeFederation,
  fromPackageJson,
} = require('@angular-architects/native-federation/config');

module.exports = withNativeFederation({
  name: 'shell',

  shared: fromPackageJson({ singleton: true, strictVersion: true, requiredVersion: 'auto' }).patch(
    ['@angular/*'],
    { includeSecondaries: { keepAll: true } },
  ),
  sharedMappings: ['@shared/api'],

  skip: [
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
    // Add further packages you don't need at runtime
  ],

  // Please read our FAQ about sharing libs:
  // https://shorturl.at/jmzH0

  features: {
    // New feature for more performance and avoiding
    // issues with node libs. Comment this out to
    // get the traditional behavior:
    ignoreUnusedDeps: true,
    denseExternals: true,
  },
});
