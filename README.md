# Harbor

Harbor is a deployment platform for GitHub projects. A user connects GitHub,
imports a repository, Harbor creates a project, starts an ECS Fargate build container,
uploads built static assets to S3, and serves the deployed site through a subdomain-aware
reverse proxy. It also records deployment logs and supports a Kafka to ClickHouse analytics
pipeline.

![Harbor architecture](assets/harbor-architecture.png)

## System Overview

Harbor is split into five runtime services:

| Service | Folder | Responsibility |
| --- | --- | --- |
| Frontend | `frontend` | React/Vite dashboard, GitHub login, project import, deployments, logs, analytics UI |
| API server | `api-server` | Auth, GitHub integration, project/deployment APIs, webhook handling, ECS orchestration |
| Build server | `build-server` | Runs inside ECS Fargate, clones repo, builds app, uploads `dist/` to S3, sends logs/status |
| Reverse proxy | `s3-reverse-proxy` | Routes `siteName.domain` traffic to the correct S3 output path and emits page events |
| Analytics consumer | `analytics-consumer` | Consumes Kafka page events and inserts them into ClickHouse |

The project is strong architecturally because the heavy work is not done inside the API.
The API only schedules builds. Build containers are isolated, horizontally scalable Fargate
tasks. Static output lives in S3. The proxy is stateless. Analytics uses Kafka buffering, so
traffic spikes do not directly pressure ClickHouse.

## Architecture Flow

1. User logs in with GitHub OAuth from the frontend.
2. Frontend calls the API server with session cookies.
3. API stores users, projects, deployments, and logs in Postgres through Prisma.
4. User imports a repository and chooses a project name plus site name.
5. API creates a GitHub webhook for the repository.
6. API starts an ECS Fargate task with repo URL, site name, deployment id, S3 config, and callback secret.
7. Build server clones the repo, runs install/build, uploads `dist/` to `s3://bucket/__outputs/{siteName}/`.
8. Build server posts logs and final deployment status back to the API.
9. Reverse proxy maps `http://{siteName}.localhost:8000` or production wildcard domains to S3 assets.
10. Reverse proxy emits request events to Kafka.
11. Analytics consumer reads Kafka events and writes them to ClickHouse.
12. API queries ClickHouse for project analytics shown in the dashboard.
13. GitHub push webhooks trigger automatic redeployments for the production branch.

## API Server

Important routes:

```text
GET    /api/health
GET    /api/auth/github
GET    /api/auth/github/callback
GET    /api/auth/me
POST   /api/auth/logout
GET    /api/github/repos

GET    /api/projects
GET    /api/projects/availability?projectName=&siteName=
POST   /api/projects
GET    /api/projects/:projectId
GET    /api/projects/:projectId/analytics
DELETE /api/projects/:projectId

GET    /api/deployments?projectId=
POST   /api/deployments
GET    /api/deployments/:deploymentId
PATCH  /api/deployments/:deploymentId/status
POST   /api/deployments/:deploymentId/logs
GET    /api/logs/:deploymentId

POST   /api/webhooks/github/:siteName
```

API modules:

- `auth`: GitHub OAuth, sessions, encrypted GitHub token storage.
- `github`: repository listing.
- `projects`: project creation, deletion, availability checks, analytics lookup.
- `deployments`: manual/webhook deployment creation, ECS scheduling, status, logs.
- `webhooks`: GitHub push verification and auto redeploy.
- `logs`: deployment log reads.

Global services keep infrastructure code isolated:

- `ecs.service.js`: AWS ECS `RunTask`.
- `github.service.js`: OAuth, repo API, webhook create/delete.
- `s3.service.js`: S3 cleanup.
- `clickhouse.service.js`: analytics reads.
- `tokenEncryption.service.js`: AES-GCM GitHub token encryption.
- `webhook.service.js`: constant-time GitHub signature verification.

## Frontend

The frontend is a React/Vite console with:

- landing page and GitHub login overlay
- projects dashboard
- project import/config modal
- live project/site name validation
- all deployments page with project filter
- individual project cockpit
- individual deployment build-log view
- analytics panel
- danger-zone delete modal

## Build Pipeline

The API does not build user code. It starts a Fargate task and passes:

```text
GIT_REPO_URL
GIT_REPOSITORY__URL
PROJECT_ID
DEPLOYMENT_ID
HARBOR_API_URL
HARBOR_BUILD_CALLBACK_SECRET
S3_BUCKET_NAME
S3_OUTPUT_PREFIX
```

The build server:

- clones the repository
- runs `npm install`
- runs `npm run build`
- uploads files from `dist/`
- writes deployment logs to the API
- publishes optional build logs to Kafka
- marks deployment `SUCCESS` or `FAILED`

## Analytics Pipeline

The reverse proxy emits page-view/request events to Kafka topic:

```text
KAFKA_ANALYTICS_TOPIC=harbor-page-events
```

Each event includes:

```text
timestamp, site_name, path, method, status, visitor_id, user_agent, ip, duration_ms
```

The analytics consumer reads from Kafka and inserts into ClickHouse table:

```text
CLICKHOUSE_TABLE=harbor_page_events
```

The API reads ClickHouse for project-level traffic metrics. This keeps analytics scalable:
proxy writes are fast, Kafka buffers bursts, and ClickHouse handles analytical queries.

## Logs

Build logs have two paths:

- persisted logs: build server posts to `POST /api/deployments/:deploymentId/logs`; API stores them in Postgres
- streaming/observability logs: build server can publish to `KAFKA_LOG_TOPIC=container-logs`

The deployment details page reads persisted logs from the API.

## Environment Naming

Kafka and ClickHouse envs are provider-neutral. They can point to Aiven, local Docker,
AWS MSK, Confluent, self-hosted ClickHouse, or any compatible provider.

Use:

```dotenv
KAFKA_BROKERS=
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_CA_CERT_PATH=
KAFKA_LOG_TOPIC=container-logs
KAFKA_ANALYTICS_TOPIC=harbor-page-events

CLICKHOUSE_URL=
CLICKHOUSE_DATABASE=harbor
CLICKHOUSE_USERNAME=
CLICKHOUSE_PASSWORD=
CLICKHOUSE_EVENTS_TABLE=harbor_page_events
```

## Setup Order

1. Create `.env` files from each `.env.example`.
2. Start Postgres.
3. Run Prisma migration in `api-server`.
4. Configure GitHub OAuth.
5. Configure AWS ECS, task definition, networking, and S3 bucket.
6. Configure Kafka and ClickHouse.
7. Start API server.
8. Start frontend.
9. Start reverse proxy.
10. Start analytics consumer.

Detailed setup notes are also in `HARBOR_SETUP_GUIDE.md`.

## Security Before Pushing

The root `.gitignore` excludes:

- all `.env` files except `.env.example`
- `*.pem`, `*.key`, `*.crt`, `*.p12`, `*.pfx`
- `certs/*.pem`
- `secrets/`
- `node_modules/`
- `dist/`
- logs
- AWS credential folders/files

Before pushing, make sure no secret was already committed in Git history. If a secret was ever
committed, rotate it before making the repository public.
