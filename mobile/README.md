# Office Toolkit mobile

The Expo app signs in to your Keycloak realm using OAuth authorization code
with PKCE. It stores the access token in Expo SecureStore. When you run an
operation, the app uploads the file to the API server you configure.
The file picker can cache a copy of the input. The app saves results in
its documents directory so you can share them. Signing out removes the
token and leaves those files on the device. Use a trusted test server
and synthetic documents for development.

## Local checks

From this directory, run the following commands.

```sh
npm ci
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
