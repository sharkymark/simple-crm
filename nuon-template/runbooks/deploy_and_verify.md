Deploys every component in order, then verifies the install.

| Component | Description |
|---|---|
| `img_crm` | Pinned, signature-verified CRM container image |
| `certificate` | Wildcard ACM certificate for the install domain |
| `alb` | Load balancer, HTTPS listener and DNS record |
| `crm` | ECS Fargate service and S3 replica bucket |

| Action | Description |
|---|---|
| `service_status` | ECS running and desired task counts |
| `replica_status` | Latest Litestream objects in S3 |
| `curl_endpoint` | Calls `/healthz` through the load balancer |
