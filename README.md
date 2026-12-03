# Dhole Courier / GalagoWeb
Independent Vue frontend. Initial foundation candidate 0.3.2. Shared UI is sourced from the DholeWeb commit recorded in release-manifest.json. Authentication is technical infrastructure, not a business module. GalagoCourierService is planned, not implemented.

## Validation
`corepack enable && pnpm install --frozen-lockfile && pnpm test && pnpm build`

## Deployment
The existing Traefik listener at 127.0.0.1:80 routes courier.logisticacastrofallas.com by host rule to the GalagoWeb container on the external Docker network `dhole`. No conflicting host port, no replacement of the ERP. Browser requests use the existing API gateway via a same-origin reverse proxy; no new business module is enabled. `develop` verifies a transient container and isolated Traefik host rule on `dhole-staging`; `master` deploys after validation. The public Cloudflare/Tunnel host mapping must already exist. The deployment verifies both the local host rule and public HTTPS, and reports a failure if either is unavailable.
