# Office Toolkit mobile

The Expo app signs in to your Keycloak realm using OAuth authorization code
with PKCE. It stores the access token in Expo SecureStore. When you run an
operation, the app uploads the file to the API server you configure.
The file picker can cache a copy of the input. The app saves results in
its documents directory so you can share them. Signing out removes the
token and leaves those files on the device. Use a trusted test server
and synthetic documents for development.

## Local checks

Use Node 22.13 or later in the 22.x series with npm 10. Run these commands from this directory.

```sh
npm ci
npm audit
node --test compat/check.cjs
npm run typecheck
npm test -- --ci --runInBand
```

## Development

The default API and issuer use localhost on ports 5000 and 8080. Set
`TOOLKIT_API_BASE_URL`, `TOOLKIT_OIDC_ISSUER` and `TOOLKIT_MOBILE_CLIENT_ID`
before building to use your own server. On the Android emulator the host
machine is reachable at `10.0.2.2`. Register `officetoolkit://auth` as the
redirect URI for your public mobile client. Use `npm run android` or
`npm run ios` with the corresponding native development tools installed.

Both platforms use the example identifier `org.example.officetoolkit`.
The iOS keychain group uses the same identifier and the build's app prefix.
Use synthetic files and test accounts for the Maestro flows in `e2e/`.

## Build dependencies

Expo SDK 52 and Metro 0.81 expect earlier interfaces for tar extraction
and image dimensions. Two small packages under `compat/` adapt those calls
to the maintained packages in the lockfile. The overrides point to local packages under the mobile project root.
Keep the committed lockfile and use npm ci to preserve package links.

After upgrading Expo or Metro, check whether their native interfaces let you
remove these overrides. Run a fresh install, an Android prebuild, and both
native bundle builds before accepting lockfile changes.
