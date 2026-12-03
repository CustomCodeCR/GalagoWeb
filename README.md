# Dhole Courier / GalagoWeb
Independent Vue frontend. Initial candidate 0.1.0. Shared UI is sourced from the DholeWeb commit recorded in release-manifest.json. Authentication is technical infrastructure, not a business module. GalagoCourierService is planned, not implemented.

## Validation
`corepack enable && pnpm install --frozen-lockfile && pnpm test && pnpm build`

## Deployment
Production uses the existing API gateway. The provided compose binds only 127.0.0.1:80. Confirm the port is free and the Cloudflare/Traefik mapping routes courier.logisticacastrofallas.com to this listener. Never replace the ERP container. Configure required CI checks before promotion to master.
