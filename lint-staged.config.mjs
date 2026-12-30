const lintStagedConfig = {
  '*.{ts,tsx,js,mjs,cjs,jsx}': ['eslint --max-warnings 0 --no-warn-ignored'],
  '*.{css,html,json,md,yml,yaml,svg,txt}': ['node scripts/check-copy.mjs'],
}

export default lintStagedConfig
