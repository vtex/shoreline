import { dirname, join, resolve } from 'node:path'

module.exports = {
  stories: ['../packages/**/*.stories.@(js|jsx|ts|tsx)'],
  staticDirs: ['./public'],
  addons: [
    getAbsolutePath('@storybook/addon-links'),
    {
      name: '@storybook/addon-essentials',
      options: {
        actions: false,
      },
    },
    getAbsolutePath('@storybook/addon-a11y'),
    getAbsolutePath('@storybook/addon-storysource'),
    getAbsolutePath('@storybook/addon-interactions'),
    '@chromatic-com/storybook',
  ],
  typescript: {
    check: false,
    reactDocgen: false,
  },
  framework: {
    name: getAbsolutePath('@storybook/react-vite'),
    options: {},
  },
  docs: {
    autodocs: false,
  },
  // Stories of other packages (ts-table, charts) import `@vtex/shoreline`.
  // Resolving it to the source, like the stories of the package itself, keeps
  // a single copy of the code: with the built `dist` they would get their own
  // `ThemeContext`, never reached by the `ThemeProvider` of the theme decorator,
  // and their icons would ignore the theme.
  viteFinal(config) {
    const aliases = config.resolve?.alias ?? []
    const list = Array.isArray(aliases)
      ? aliases
      : Object.entries(aliases).map(([find, replacement]) => ({
          find,
          replacement,
        }))

    return {
      ...config,
      resolve: {
        ...config.resolve,
        alias: [
          ...list,
          {
            find: /^@vtex\/shoreline$/,
            replacement: resolve(
              __dirname,
              '../packages/shoreline/src/index.ts'
            ),
          },
          {
            find: '@vtex/shoreline-ai/css',
            replacement: resolve(
              __dirname,
              '../packages/shoreline-ai/src/styles/index.css'
            ),
          },
        ],
      },
    }
  },
}

function getAbsolutePath(value) {
  return dirname(require.resolve(join(value, 'package.json')))
}
