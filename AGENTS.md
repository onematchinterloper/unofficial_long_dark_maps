# Repository guidance

## Push checks and native Node packages

The `.githooks/pre-push` hook runs `npm test` from `fe/`. If it fails with a
missing native package such as `@rollup/rollup-darwin-arm64` or an esbuild
platform mismatch, check that Node and the installed optional packages target
the same architecture before retrying the push:

```sh
cd fe
node -p '`${process.platform}/${process.arch}`'
ls node_modules/@rollup node_modules/@esbuild
```

This Mac uses Apple Silicon. Its active Node process must report `darwin/arm64`,
and the corresponding `darwin-arm64` Rollup and esbuild packages must be
installed. A plain `npm ci` did not repair the mismatch in this environment,
because npm selected x64 optional packages even though Node was running as
arm64. Repeatedly running `npm ci` can recreate the same problem.

To repair the current install, reinstall the platform packages at the versions
declared by the installed Rollup and esbuild packages, without changing the
project manifest or lockfile:

```sh
npm install --no-save --force \
  "@esbuild/darwin-arm64@$(node -p 'require("esbuild/package.json").optionalDependencies["@esbuild/darwin-arm64"]')" \
  "@rollup/rollup-darwin-arm64@$(node -p 'require("rollup/package.json").optionalDependencies["@rollup/rollup-darwin-arm64"]')"
```

Then rerun `npm test` from `fe/` and retry `git push`. If `node -p
'`${process.platform}/${process.arch}`'` reports `darwin/x64`, select the
native ARM64 Node installation before reinstalling packages, rather than
forcing ARM64 packages into an x64 Node environment.
