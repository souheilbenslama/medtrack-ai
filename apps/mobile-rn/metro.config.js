const { getDefaultConfig } = require('expo/metro-config')
const { withNativeWind } = require('nativewind/metro')
const path = require('path')

const projectRoot = __dirname
const monorepoRoot = path.resolve(projectRoot, '../..')

const config = getDefaultConfig(projectRoot)

// Watch shared packages but NOT apps/web — Vite's transient .vite/deps_temp_*
// directories cause Metro to crash with ENOENT when it tries to watch a dir
// that Vite just deleted.
config.watchFolders = [
  path.resolve(monorepoRoot, 'packages/shared'),
  path.resolve(monorepoRoot, 'packages/api/src'),
  path.resolve(monorepoRoot, 'node_modules'),
]

// @medtrack/shared uses the "exports" field in package.json.
config.resolver.unstable_enablePackageExports = true

module.exports = withNativeWind(config, { input: './global.css' })
