const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['node_modules/', 'ios/', 'android/', '.expo/', 'dist/', 'design-system/'],
  },
  {
    rules: {
      // Avisar de variables e imports que se quedaron sin usar tras un refactor.
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
];
