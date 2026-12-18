{{ $nuonRoot := default dict .nuon }}
{{ $install := default dict (dig "install" dict $nuonRoot) }}
{{ $comps := default dict (dig "components" dict $nuonRoot) }}
{{ $alb := default dict (dig "alb" dict $comps) }}
{{ $crm := default dict (dig "crm" dict $comps) }}
{{ $acts := default dict (dig "workflows" dict (default dict (dig "actions" dict $nuonRoot))) }}
{{ $health := default dict (dig "curl_endpoint" dict $acts) }}
{{ $url := dig "outputs" "url" "" $alb }}
{{ $labels := default dict (dig "labels" dict $install) }}
{{ $env := dig "env" "" $labels }}
{{ $healthStatus := dig "status" "" $health }}

<div style="display:flex; width:100%; align-items:center; justify-content:space-between; padding-bottom:1rem;">
  <div>
    <p style="font-size:1.6rem; font-weight:700; margin:0;">Simple CRM</p>
    <p style="margin:0; color:#6b7280;">Accounts, contacts, opportunities and tasks on ECS Fargate.</p>
  </div>
  <div>
    {{ if $url -}}
    <a href="{{ $url }}" style="display:inline-flex; padding:10px 22px; background:#ff6600; color:white; border-radius:6px; text-decoration:none; font-weight:600;">Open CRM →</a>
    {{ else -}}
    <span style="display:inline-flex; padding:10px 22px; background:#ff6600; color:white; border-radius:6px; font-weight:600; opacity:0.55;">Open CRM →</span>
    {{ end -}}
  </div>
</div>

{{ if not $url -}}
<nuon-banner theme="warn">Provisioning in progress. The CRM address appears here once the load balancer is deployed.</nuon-banner>
{{ else -}}
<nuon-banner theme="info">Sign in at <a href="{{ $url }}">{{ $url }}</a>. Users, passwords and data are managed in the app under Settings.</nuon-banner>
{{ end -}}

<nuon-group gap="8" align="center">
  {{ if $env }}<nuon-label-badge label="env:{{ $env }}"></nuon-label-badge>{{ end }}
  <nuon-label-badge label="runtime:ecs-fargate"></nuon-label-badge>
  <nuon-label-badge label="storage:sqlite+litestream"></nuon-label-badge>
</nuon-group>

<nuon-tabs>

<nuon-tab name="overview">

<br/>

| Item | Value |
|---|---|
| Address | {{ if $url }}<a href="{{ $url }}">{{ $url }}</a>{{ else }}—{{ end }} |
| Health | {{ if eq $healthStatus "finished" }}<nuon-status status="active" variant="badge"></nuon-status>{{ else if eq $healthStatus "error" }}<nuon-status status="error" variant="badge"></nuon-status>{{ else }}<nuon-status status="pending" variant="badge"></nuon-status>{{ end }} |
| Service | {{ with dig "outputs" "service_name" "" $crm }}<code>{{ . }}</code>{{ else }}—{{ end }} |
| Replica bucket | {{ with dig "outputs" "replica_bucket" "" $crm }}<code>{{ . }}</code>{{ else }}—{{ end }} |

### What's deployed

<nuon-group gap="8">
  <nuon-component-card name="img_crm"></nuon-component-card>
  <nuon-component-card name="certificate"></nuon-component-card>
  <nuon-component-card name="alb"></nuon-component-card>
  <nuon-component-card name="crm"></nuon-component-card>
</nuon-group>

First sign-in is `admin` / `admin` with demo data. Change the password or wipe the data from **Settings** in the app. Nothing here needs configuring.

</nuon-tab>

<nuon-tab name="architecture">

<br/>

<nuon-panel heading="System diagram" trigger="View" size="3/4">

```mermaid
graph TD
    User["Browser"] -->|HTTPS| ALB["Application Load Balancer<br/>ACM wildcard certificate"]
    DNS["Route53 zone<br/>install-id.nuon.run"] -->|alias| ALB
    ALB -->|":4817 /healthz"| Task

    subgraph Fargate["ECS Fargate (ARM64, 1 task)"]
        Task["CRM container"] --- LS["Litestream"]
        Task --- DB[("SQLite<br/>local disk")]
    end

    LS -->|"replicates every second"| S3[("S3 replica bucket")]
    S3 -->|"restore on boot"| LS
    Registry["ghcr.io/sharkymark/simple-crm<br/>pinned tag, signature verified"] -->|"Nuon image component"| Task
```

</nuon-panel>

### Why it is fast and cheap

- No Kubernetes and no RDS. The sandbox is `aws-min-sandbox`, so there is no cluster to create or wait for.
- One ARM64 Fargate task at 0.25 vCPU and 512 MB.
- SQLite lives on the task's local disk and is replicated to S3 by Litestream. A replacement task restores the database on boot. There is no EFS, because SQLite WAL is unreliable over NFS.
- An update stops the old task before starting the new one, so only one process ever writes to the database. Expect about a minute of downtime per update.

</nuon-tab>

<nuon-tab name="configuration">

<br/>

{{ $in := default dict (dig "inputs" dict $install) }}

An install needs no input to run. The image tag is set per install in its install config under [`installs/`](./installs).

| Input | Current value | Description |
|---|---|---|
| `crm_image_tag` | `{{ dig "crm_image_tag" "—" $in }}` | Exact CRM image tag from `ghcr.io/sharkymark/simple-crm`. Also drives the `release` label. |
| `domain` | `{{ dig "domain" "nuon.run" $in }}` | Root domain for the install |
| `sub_domain` | `{{ dig "sub_domain" "crm" $in }}` | Sub domain in front of `<install-id>.<domain>` |

Everything else is fixed in the template: task size, port `4817`, health check path `/healthz`, and the replica bucket.

</nuon-tab>

<nuon-tab name="upgrade">

<br/>

The CRM version is the `crm_image_tag` input, wired into [`components/0-img-crm.toml`](./components/0-img-crm.toml). Nuon copies that exact tag into the install's registry only if its signature matches the release workflow, so an unsigned or foreign image cannot be deployed. Set the tag once in `[[inputs]]`. The `release` label is templated from it, so do not repeat the string.

```toml
[[inputs]]
crm_image_tag = "v0.1.1"

[labels]
release = "{{`{{ .nuon.install.inputs.crm_image_tag }}`}}"
```

| Cohort | Directory | Installs | On branch runs? |
|---|---|---|---|
| Stable | `installs/stable/` | `customer-acme(-stage)`, `customer-globex(-stage)` | Yes, `env=stage` then `env=prod` |
| Pinned | `installs/pinned/` | `customer-initech(-stage)` | Yes, but its tag is bumped only on request |
| Preview | `installs/preview.toml` | `preview` | Targeted by PR previews via `preview = "true"` |

Each customer has a stage and a prod install on the same tag. Cohort folders only decide which installs you sync together when bumping a tag. They are not app branches.

### Steps (upgrade a cohort)

1. Tag the app: `git tag v0.1.1 && git push origin v0.1.1`. The release workflow builds a multi-arch image, pushes it to `ghcr.io/sharkymark/simple-crm` and signs it. The package must be public. Build details are in the repository README.
2. Change only `crm_image_tag` in the TOMLs under that cohort directory.
3. Sync that cohort, not the whole tree:

```sh
nuon installs sync -d installs/stable/ --confirm
nuon installs sync -d installs/pinned/customer-initech-stage.toml --confirm
```

Avoid `nuon installs sync -d installs/` for routine upgrades. It hits every cohort and `preview.toml` at once.

A pinned install stays on the `main` app branch and keeps getting config changes. To keep an install off the train entirely, omit `app_branch` or run `nuon installs toggle-sync --disable -i <install-name>`.

> [!NOTE]
> Nuon checks public images once a day. To roll out right away after a sync, run `nuon branches trigger --branch-id main --force`.

</nuon-tab>

<nuon-tab name="operations">

<br/>

<nuon-run-runbook name="deploy_and_verify"></nuon-run-runbook>
<nuon-run-runbook name="verify"></nuon-run-runbook>

<nuon-group gap="8">
  <nuon-action-card name="service_status"></nuon-action-card>
  <nuon-action-card name="replica_status"></nuon-action-card>
  <nuon-action-card name="curl_endpoint"></nuon-action-card>
  <nuon-action-card name="restart_service"></nuon-action-card>
</nuon-group>

### Getting started

From `nuon-template/` after `nuon auth login` and selecting an org:

```sh
nuon apps create -n nuon-template
nuon branches sync --file branches/ --confirm
nuon installs sync -d installs/preview.toml --confirm
nuon installs sync -d installs/stable/ --confirm
```

### App branch

| Piece | What it does |
|---|---|
| `[run] mode = "push"` | A push that changes `nuon-template/` starts a branch run |
| Install group `stage` | First wave, installs labeled `env = "stage"` |
| Install group `production` | Second wave, labeled `env = "prod"`, the default group |
| `[preview]` | Pull requests get a plan-only run against the install labeled `preview = "true"` |
| `post_deploy_runbooks` | `verify` runs on each install after its deploy |

```sh
nuon branches preview --branch-id main --git-ref my-feature
```

### Restoring the database

If the task is replaced, Litestream restores the latest replica automatically. To check that the replica is current, run `replica_status`. To start over with an empty database, wipe the data in the app's Settings.

</nuon-tab>

<nuon-tab name="resources">

<br/>

- [Nuon app branches](https://docs.nuon.co/concepts/app-branches)
- [Container image components](https://docs.nuon.co/guides/container-image-components)
- [Litestream](https://litestream.io/)

<nuon-panel heading="Cost estimate" trigger="View">

About **$23 a month** for the app: roughly $7 for the Fargate task and $16 for the load balancer. The install's VPC and NAT gateway are billed on top and are the largest part of the daily cost.

</nuon-panel>

</nuon-tab>

</nuon-tabs>
