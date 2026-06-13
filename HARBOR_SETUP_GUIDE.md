# Harbor Setup Guide

Harbor is a GitHub deployment platform with separate services for the web console, API,
build execution, static-site routing, and analytics ingestion. The API owns project state and
orchestration. Build tasks run separately on ECS Fargate. Static output is stored in S3 and
served by a reverse proxy. Request analytics flow through Kafka into ClickHouse.

## Service Map

| Folder | Service | Main responsibility |
| --- | --- | --- |
| `frontend` | React console | Login, project import, dashboard, deployments, logs, analytics UI |
| `api-server` | Express API | Auth, GitHub, projects, deployments, webhooks, ECS task scheduling |
| `build-server` | ECS build worker | Clone repo, build app, upload `dist/` to S3, send logs/status |
| `s3-reverse-proxy` | Site proxy | Route `{siteName}.domain` requests to S3 output and emit analytics events |
| `analytics-consumer` | Kafka consumer | Consume page events and insert them into ClickHouse |

## Architecture Flow

1. User signs in with GitHub from the frontend.
2. Frontend calls the API with the Harbor session cookie.
3. API stores users, projects, deployments, and build logs in Postgres.
4. User imports a GitHub repository and chooses a project name and site name.
5. API creates a GitHub webhook for automatic redeploys.
6. API starts an ECS Fargate build task with repo URL, site name, deployment id, callback secret, and S3 config.
7. Build worker clones the repo, runs `npm install` and `npm run build`, then uploads `dist/` to S3.
8. Build worker posts log lines and final status back to the API.
9. Reverse proxy serves deployed sites from `S3_OUTPUT_PREFIX/{siteName}/`.
10. Reverse proxy sends request events to Kafka.
11. Analytics consumer writes Kafka events into ClickHouse.
12. API reads ClickHouse metrics for the project analytics panel.

## 1. Install Dependencies

Run once in each service:

```powershell
cd D:\cool-projects\harbor\api-server
npm install

cd D:\cool-projects\harbor\frontend
npm install

cd D:\cool-projects\harbor\build-server
npm install

cd D:\cool-projects\harbor\s3-reverse-proxy
npm install

cd D:\cool-projects\harbor\analytics-consumer
npm install
```

## 2. Start Local Databases

### Postgres

```powershell
cd D:\cool-projects\harbor\api-server
docker compose up -d
```

Default local URL:

```text
postgresql://postgres:postgres@localhost:5432/harbor?schema=public
```

### ClickHouse

ClickHouse currently runs locally through the analytics consumer compose file:

```powershell
cd D:\cool-projects\harbor\analytics-consumer
docker compose up -d
```

Default local ClickHouse values:

```dotenv
CLICKHOUSE_URL=http://localhost:8123
CLICKHOUSE_DATABASE=harbor
CLICKHOUSE_USERNAME=harbor
CLICKHOUSE_PASSWORD=harbor123
CLICKHOUSE_EVENTS_TABLE=harbor_page_events
```

Create the analytics table:

```powershell
cd D:\cool-projects\harbor\analytics-consumer
Get-Content schema\clickhouse.sql | docker exec -i harbor-clickhouse clickhouse-client --user harbor --password harbor123 --multiquery
```

## 3. API Server Setup

Create `api-server\.env` from `api-server\.env.example`.

Core local values:

```dotenv
PORT=9001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
API_BASE_URL=http://localhost:9001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/harbor?schema=public
PROXY_BASE_URL=http://localhost:8000
```

Generate secrets:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use separate values:

```dotenv
JWT_SECRET=long_random_value
GITHUB_TOKEN_ENCRYPTION_KEY=exactly_64_hex_characters
BUILD_CALLBACK_SECRET=long_random_value
```

GitHub OAuth:

```dotenv
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://localhost:9001/api/auth/github/callback
```

AWS ECS and S3:

```dotenv
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_ECS_CLUSTER_ARN=
AWS_ECS_TASK_DEFINITION_ARN=
AWS_ECS_CONTAINER_NAME=builder-image
AWS_ECS_SUBNETS=subnet-aaa,subnet-bbb
AWS_ECS_SECURITY_GROUPS=sg-aaa
S3_BUCKET_NAME=
S3_OUTPUT_PREFIX=__outputs
```

Kafka and ClickHouse:

```dotenv
KAFKA_BROKERS=
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_CA_CERT_PATH=
KAFKA_LOG_TOPIC=container-logs
KAFKA_ANALYTICS_TOPIC=harbor-page-events

CLICKHOUSE_URL=http://localhost:8123
CLICKHOUSE_DATABASE=harbor
CLICKHOUSE_USERNAME=harbor
CLICKHOUSE_PASSWORD=harbor123
CLICKHOUSE_EVENTS_TABLE=harbor_page_events
```

Run Prisma:

```powershell
cd D:\cool-projects\harbor\api-server
npm run prisma:generate
npm run db:migrate
```

Start API:

```powershell
npm run dev
```

Health check:

```text
http://localhost:9001/api/health
```

## 4. Frontend Setup

Create `frontend\.env`:

```dotenv
VITE_API_BASE_URL=http://localhost:9001
VITE_ALLOW_DEV_AUTH=false
```

Start:

```powershell
cd D:\cool-projects\harbor\frontend
npm run dev
```

Open:

```text
http://localhost:5173
```

For temporary local email login only, set:

```dotenv
ALLOW_DEV_AUTH=true
VITE_ALLOW_DEV_AUTH=true
```

Keep both off for normal GitHub login.

## 5. Build Server Setup

Create `build-server\.env` from `build-server\.env.example`.

Stable values for local testing or ECS task definition:

```dotenv
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
S3_OUTPUT_PREFIX=__outputs

HARBOR_API_URL=http://localhost:9001
HARBOR_BUILD_CALLBACK_SECRET=same_as_api_BUILD_CALLBACK_SECRET

KAFKA_BROKERS=
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_CA_CERT_PATH=
KAFKA_LOG_TOPIC=container-logs
```

The API injects these per deployment when it starts the ECS task:

```text
GIT_REPO_URL
GIT_REPOSITORY__URL
PROJECT_ID
DEPLOYMENT_ID
DEPLOYEMENT_ID
S3_BUCKET_NAME
S3_OUTPUT_PREFIX
HARBOR_API_URL
HARBOR_BUILD_CALLBACK_SECRET
```

The build worker expects a repository output folder and uploads built files from `dist/` to:

```text
s3://{S3_BUCKET_NAME}/{S3_OUTPUT_PREFIX}/{siteName}/
```

## 6. Reverse Proxy Setup

Create `s3-reverse-proxy\.env` from `s3-reverse-proxy\.env.example`.

```dotenv
PORT=8000
S3_OUTPUT_BASE_URL=https://your-bucket.s3.ap-south-1.amazonaws.com/__outputs

KAFKA_CLIENT_ID=harbor-reverse-proxy
KAFKA_BROKERS=
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_CA_CERT_PATH=
KAFKA_ANALYTICS_TOPIC=harbor-page-events
```

Start:

```powershell
cd D:\cool-projects\harbor\s3-reverse-proxy
node index.js
```

Local deployed sites use URLs like:

```text
http://my-site.localhost:8000
```

## 7. Analytics Consumer Setup

Create `analytics-consumer\.env` from `analytics-consumer\.env.example`.

For local Docker ClickHouse:

```dotenv
NODE_ENV=development

KAFKA_BROKERS=
KAFKA_CLIENT_ID=harbor-analytics-consumer
KAFKA_GROUP_ID=harbor-analytics-consumer
KAFKA_USERNAME=
KAFKA_PASSWORD=
KAFKA_CA_CERT_PATH=
KAFKA_TOPIC=harbor-page-events

CLICKHOUSE_URL=http://localhost:8123
CLICKHOUSE_USERNAME=harbor
CLICKHOUSE_PASSWORD=harbor123
CLICKHOUSE_DATABASE=harbor
CLICKHOUSE_TABLE=harbor_page_events
```

Start:

```powershell
cd D:\cool-projects\harbor\analytics-consumer
npm run dev
```

The consumer reads request events from Kafka and inserts rows into ClickHouse.

## 8. GitHub Setup

Create a GitHub OAuth app:

```text
Homepage URL: http://localhost:5173
Callback URL: http://localhost:9001/api/auth/github/callback
```

For production or webhook testing, `API_BASE_URL` must be public HTTPS. Use a deployed API URL
or a tunnel. Harbor creates one webhook per project:

```text
POST {API_BASE_URL}/api/webhooks/github/{siteName}
```

Pushes to the configured production branch create new deployments automatically.

## 9. API Reference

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

## 10. Operational Notes

- Keep `S3_OUTPUT_PREFIX` aligned between API, build server, and reverse proxy.
- Keep `BUILD_CALLBACK_SECRET` identical between API and build server.
- Keep `KAFKA_ANALYTICS_TOPIC` in the proxy aligned with `KAFKA_TOPIC` in the analytics consumer.
- Keep API `CLICKHOUSE_*` values aligned with analytics consumer `CLICKHOUSE_*` values.
- Stop the API before regenerating Prisma if Windows locks the Prisma query engine file.
- Do not commit `.env`, certificates, keys, or generated secrets.
