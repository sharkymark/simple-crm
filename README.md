# simple-crm

Small container-based CRM: accounts, contacts, opportunities, tasks. React UI, Express API, SQLite storage, username/password login. One container, one port. It is also a very simple Nuon app template that installs on ECS Fargate with no Kubernetes and no RDS.

## Layout

| Path | What |
| --- | --- |
| `app/server` | Express + better-sqlite3 API (`npm test` runs the API tests) |
| `app/web` | Vite + React + Tailwind UI |
| `app/Dockerfile` | Image with Litestream; `docker-entrypoint.sh` restores and replicates when `LITESTREAM_REPLICA_URL` is set |
| `nuon-template/` | The Nuon app template, see [nuon-template/README.md](nuon-template/README.md) |
| `.github/workflows/release.yaml` | On tag `vX.Y.Z`, builds a multi-arch image, pushes to GHCR and signs it |
| `dev.sh` | Local hot-reload development |
| `run.sh` | Build and run the Docker image |

## Develop

```bash
./dev.sh
```

Starts the API on :4817 and the web UI on :4818 with hot reload, data in `./data`. The first run installs dependencies. Sign in with admin / admin.

## Run in Docker

```bash
./run.sh
```

Stops any previous copy, rebuilds, and starts it at http://localhost:4817 on the `simple-crm-data` volume. `PORT=5999 ./run.sh` changes the host port. Manual equivalent:

```bash
docker build -t simple-crm app/
docker run --rm -p 4817:4817 -v simple-crm-data:/data simple-crm
```

## Configuration

| Env | Default | Purpose |
| --- | --- | --- |
| `ADMIN_USER`, `ADMIN_PASSWORD` | admin / admin | admin account created on first boot |
| `PORT` | 4817 | listen port |
| `DATA_DIR` | /data | holds `crm.db`; mount a persistent volume here |
| `SEED_DEMO` | true | insert demo data when the database is empty |
| `COOKIE_SECURE` | false | set true when served over HTTPS |
| `LITESTREAM_REPLICA_URL` | unset | replicate `crm.db` to this URL (for example `s3://bucket/crm`) and restore from it on boot |

Everything about users and data is handled in the app. Change the password, edit pick lists, export CSV, or wipe and start over from **Settings** in the header. If you forget the password, restart the container with `-e ADMIN_PASSWORD=newvalue`: an explicitly set `ADMIN_PASSWORD` overwrites the stored password on boot.

`GET /healthz` is unauthenticated, for load balancer health checks. SQLite means one running instance only.

## Build and push the image

The Nuon template pulls `ghcr.io/sharkymark/simple-crm:<tag>`. Fargate runs ARM64, so the image must be built for `linux/arm64` (and `linux/amd64` for everyone else). `./run.sh` builds only for your own machine and is for local use.

### Release with CI (the normal path)

```bash
git tag v0.1.1
git push origin v0.1.1
```

`.github/workflows/release.yaml` builds both architectures, pushes `ghcr.io/sharkymark/simple-crm:v0.1.1`, and signs the image digest with keyless cosign. Nuon is configured to accept only images signed by that workflow.

One-time setup after the first release:
1. Open the package at github.com/sharkymark?tab=packages, then **Package settings**.
2. Set visibility to **Public**. Nuon pulls public images anonymously, so a private package fails.
3. Under **Manage Actions access**, make sure the repo has write access if the first run was blocked.

Verify the published image (replace the tag as needed):

```bash
# 1. Public? An anonymous pull token and manifest fetch must return 200.
TAG=v0.1.0
TOKEN=$(curl -s "https://ghcr.io/token?scope=repository:sharkymark/simple-crm:pull" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/vnd.oci.image.index.v1+json" \
  "https://ghcr.io/v2/sharkymark/simple-crm/manifests/$TAG"

# 2. Both architectures present? Expect linux/amd64 and linux/arm64.
docker buildx imagetools inspect ghcr.io/sharkymark/simple-crm:$TAG

# 3. Signed by the release workflow? (brew install cosign)
cosign verify ghcr.io/sharkymark/simple-crm:$TAG \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --certificate-identity-regexp '^https://github\.com/sharkymark/simple-crm/\.github/workflows/release\.yaml@refs/tags/v'
```

A `401` or `404` in step 1 means the package is still private. Set it to Public in the package settings.

### Build and push by hand

Use this to try a tag before releasing. Create a GitHub personal access token (classic) with the `write:packages` scope and export it as `GHCR_TOKEN`.

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u sharkymark --password-stdin
docker buildx create --use --name simple-crm 2>/dev/null || docker buildx use simple-crm
docker buildx build app/ \
  --platform linux/amd64,linux/arm64 \
  -t ghcr.io/sharkymark/simple-crm:v0.1.1-dev \
  --push
```

A hand-pushed image is not signed by the release workflow, so Nuon's signature check rejects it. To test one in an install, drop the `[verification]` block from `nuon-template/components/0-img-crm.toml` for that run. Do not ship that.

Build a single architecture without pushing:

```bash
docker buildx build app/ --platform linux/arm64 -t simple-crm:arm64 --load
```

## Deploy

1. Release the image as above.
2. Set `crm_image_tag` in the install configs under `nuon-template/installs/` (a cohort folder at a time) and `nuon installs sync` them. The app branch rolls config out to stage, then production.
