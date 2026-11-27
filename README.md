# CloudSphere

## Serverless Multi-Cloud Monitoring Dashboard

CloudSphere is a serverless monitoring dashboard built as a two-person college Cloud Computing project. I built the AWS backend and the frontend integration, and my teammate built the frontend UI. It provides a single web interface for viewing CPU, memory, and storage information for AWS, Azure, and Google Cloud Platform (GCP).

The application uses real measurements from its own AWS resources (see [What the AWS values mean](#what-the-aws-values-mean)). Azure and GCP values are simulated because the project does not currently connect to active Azure or GCP accounts. This allows the project to demonstrate a multi-cloud dashboard while clearly distinguishing real and simulated data.

## Project Objectives

- Build a serverless monitoring application using AWS managed services.

- Display information from multiple cloud providers in one dashboard.

- Collect and store monitoring data automatically.

- Provide historical metric charts.

- Allow authenticated users to view monitoring information.

- Allow users to configure CPU, memory, and storage thresholds.

- Generate email alerts when a metric crosses its threshold.

- Demonstrate cloud concepts such as serverless computing, authentication, API management, NoSQL storage, scheduling, monitoring, and static website hosting.

## Main Features

- User authentication through Amazon Cognito.

- Protected API routes using Cognito JWT authorization.

- Real AWS monitoring information from Amazon CloudWatch.

- Simulated Azure and GCP monitoring data for demonstration.

- Dashboard showing provider health and current metrics.

- Historical charts for CPU, memory, and storage.

- Alert history with provider filtering and severity indicators.

- Configurable CPU, memory, and storage thresholds.

- Email notifications through Amazon SNS.

- A 60-minute cooldown to avoid repeated alert emails for the same provider and metric.

- Automatic metric collection every minute.

- Responsive React interface with light and dark themes.

- Loading, error, empty-data, and unauthorized-session handling.

- Static frontend hosting through Amazon S3.

## System Architecture

```mermaid
flowchart LR
    User[User Browser]
    S3[Amazon S3<br/>React Frontend]
    Cognito[Amazon Cognito<br/>Authentication]
    API[Amazon API Gateway<br/>HTTP API + JWT Authorizer]
    APIFn[AWS Lambda<br/>API Functions]
    Collector[AWS Lambda<br/>generateMetrics]
    DB[(Amazon DynamoDB<br/>Metrics, Alerts, Settings)]
    Scheduler[EventBridge Scheduler<br/>Every Minute]
    CW[Amazon CloudWatch<br/>AWS Metrics]
    SNS[Amazon SNS<br/>Email Alerts]

    S3 -- website files --> User
    User -- sign in --> Cognito
    User -- request with ID token --> API
    API -. validates token .-> Cognito
    API --> APIFn
    APIFn --> DB
    Scheduler --> Collector
    CW -- metrics --> Collector
    Collector --> DB
    Collector --> SNS
```

AWS IAM roles control what each Lambda function can access.

## How the System Works

### 1. Scheduled metric collection

EventBridge Scheduler invokes the `generateMetrics` Lambda function every minute. This function:

1. Reads available AWS monitoring information from CloudWatch and related AWS services.

1. Generates simulated Azure and GCP values for the demonstration dashboard.

1. Stores the readings in DynamoDB.

1. Reads the configured alert thresholds.

1. Compares the current values with the thresholds.

1. Creates an alert when a threshold is crossed.

1. Publishes an alert message to Amazon SNS when an alert is allowed by the cooldown rule.

### 2. Dashboard requests

1. The user opens the React website hosted on Amazon S3.

1. The user signs in through Amazon Cognito.

1. Cognito provides authentication tokens.

1. The frontend sends the Cognito ID token with API requests.

1. API Gateway verifies the token using its Cognito JWT authorizer.

1. Requests without a valid token are rejected with HTTP 401.

1. Valid requests are forwarded to the appropriate Lambda function.

1. The Lambda function returns a JSON response. Most functions read or update DynamoDB; the profile function reads the details from the verified token.

1. The React frontend displays the response as cards, charts, tables, or status indicators.

## What the AWS values mean

| Value | How it is calculated |
| --- | --- |
| CPU | An estimate: average Lambda duration from CloudWatch, divided by a 1,000 ms budget and capped at 100%. |
| Memory | Memory used by the `generateMetrics` function itself, as a share of its configured memory. |
| Storage | Combined size of the three DynamoDB tables, as a share of 25 GB. DynamoDB refreshes table sizes only periodically. |
| API requests | Request count for the CloudSphere API from CloudWatch. |
| Lambda invocations | Lambda invocation count from CloudWatch. |

If CloudWatch has no recent data point, the value is recorded as 0.

## AWS Services Used

| AWS service | Purpose in CloudSphere | Why it was selected |
| --- | --- | --- |
| **Amazon S3** | Hosts the built React frontend as a static website. | The frontend consists of static HTML, CSS, JavaScript, and asset files, so a continuously running server is unnecessary. |
| **AWS Lambda** | Runs the backend functions for collection, retrieval, settings, alerts, and profile information. | The workload is event-driven and does not require a permanently running server. |
| **Amazon API Gateway** | Provides HTTP API routes and connects the frontend to Lambda functions. | It provides routing, HTTPS access, CORS support, and integration with JWT authorization. |
| **Amazon Cognito** | Manages user authentication and issues tokens. | It avoids building a custom password and session-management system. |
| **Amazon DynamoDB** | Stores metrics, alerts, and threshold settings. | The data is naturally queried by provider and timestamp, making a serverless NoSQL database suitable. |
| **EventBridge Scheduler** | Invokes the metrics-generation Lambda every minute. | It provides scheduled execution without keeping a server running. |
| **Amazon SNS** | Sends alert email notifications. | It provides a simple publish-and-subscribe notification mechanism. |
| **Amazon CloudWatch** | Provides real AWS monitoring data and stores Lambda logs. | It is the native monitoring and logging service for AWS resources. |
| **AWS IAM** | Controls permissions for Lambda functions and AWS resources. | Separate roles support least-privilege access for the deployed application. |

## Backend Lambda Functions

| Function | Trigger | Responsibility |
| --- | --- | --- |
| `cloudsphere-generateMetrics` | EventBridge Scheduler | Collects metrics, generates simulated provider values, stores readings, checks thresholds, and sends alerts. |
| `cloudsphere-getMetrics` | `GET /metrics` | Returns the latest reading for each provider. |
| `cloudsphere-getHistory` | `GET /history` | Returns historical readings for a provider and selected time period. |
| `cloudsphere-getAlerts` | `GET /alerts` | Returns recent alerts, optionally filtered by provider. |
| `cloudsphere-settings` | `GET /settings`, `POST /settings` | Reads and updates CPU, memory, and storage thresholds. |
| `cloudsphere-profile` | `GET /profile` | Returns basic information about the authenticated user. |

All Lambda functions use the Node.js 22 runtime. The metrics-generation function uses a larger memory allocation and timeout because it performs multiple collection and storage operations. The remaining API functions use smaller configurations because they perform focused request-response tasks.

The collector reads these environment variables: `METRICS_TABLE`, `ALERTS_TABLE`, `SETTINGS_TABLE`, `TOPIC_ARN`, `API_ID` and `COOLDOWN_MINUTES`.

## DynamoDB Tables

### `CloudSphere-Metrics`

Stores monitoring readings for AWS, Azure, and GCP.

- Partition key: `cloudProvider`

- Sort key: `timestamp`

- Stores CPU, memory, and storage values.

- AWS records may also contain API request and Lambda invocation information.

- TTL is enabled so older metric records can be automatically removed after approximately seven days.

### `CloudSphere-Alerts`

Stores alert history.

- Partition key: `cloudProvider`

- Sort key: `timestamp`

- Stores the metric name, measured value, threshold, severity, message, and alert identifier.

- TTL is not enabled because alerts are retained as history.

- Conditional writes help prevent alerts from overwriting one another if timestamps collide.

### `CloudSphere-Settings`

Stores the application thresholds.

- Partition key: `userId`

- Contains the global settings item.

- Stores CPU, memory, and storage thresholds.

- TTL is not enabled because threshold settings should remain available.

## API Routes

All routes are protected by the Cognito JWT authorizer.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/metrics` | Returns the latest metrics for all providers. |
| `GET` | `/history` | Returns historical readings for a provider. |
| `GET` | `/alerts` | Returns recent alert records. |
| `GET` | `/settings` | Returns the current thresholds. |
| `POST` | `/settings` | Updates one or more thresholds. |
| `GET` | `/profile` | Returns authenticated-user information. |

The API uses lowercase provider names: `aws`, `azure`, and `gcp`. The history endpoint supports a time range greater than 0 and up to 24 hours. Threshold values are validated between 1 and 100.

## Frontend

The frontend code is in the `frontend/` folder. It is built with:

- React

- Vite

- Tailwind CSS

- Recharts

- HashRouter

### Running the frontend locally

1. Open the `frontend` folder.
2. Copy `.env.example` to `.env.local`.
3. Set `VITE_API_BASE_URL`, `VITE_COGNITO_CLIENT_ID` and `VITE_COGNITO_REGION` to the values from your own AWS deployment.
4. Run `npm install`, then `npm run dev`.

### Main pages

- **Login:** Handles user sign-in through Cognito.

- **Dashboard:** Displays current values, provider status, metric bars, and refresh information.

- **History:** Displays historical CPU, memory, and storage charts.

- **Alerts:** Displays recent alerts with provider filters and severity indicators.

- **Settings:** Allows users to update alert thresholds.

- **Profile:** Displays user information and account actions.

### Frontend architecture

All backend communication is centralized in `src/api.js`. This file handles authentication requests, API calls, authorization headers, response parsing, settings updates, and unauthorized-session handling.

Centralizing the data layer keeps the page components independent from backend implementation details. It also makes the application easier to maintain because API changes can be handled in one primary location.

The frontend supports:

- Automatic dashboard refresh.

- Manual refresh.

- Loading and skeleton states.

- Error and empty-data states.

- Automatic sign-out after an unauthorized response.

- Responsive layouts.

- Light and dark themes.

- Keyboard command-palette actions.

## Alert Behaviour

An alert is generated when a metric exceeds its configured threshold. The system uses a cooldown period of 60 minutes for the same provider and metric, set with the `COOLDOWN_MINUTES` environment variable (the code falls back to 15 if it is not set).

The cooldown prevents repeated email notifications when a metric remains above its threshold for several minutes. During testing:

- A forced spike created an alert and email notification.

- The same spike forced again 126 seconds later stored the metric but did not create another alert or email.

- A later spike more than four hours afterward created a new alert record.

## Security Design

The project uses several security layers:

1. **Cognito authentication:** Users must authenticate before accessing the dashboard.

1. **JWT authorization:** API Gateway validates Cognito tokens before invoking Lambda functions.

1. **Protected routes:** All application API routes require authentication.

1. **Separate IAM roles:** Each Lambda has an independent execution role.

1. **Least-privilege application access:** Lambda permissions are limited to the resources required by each function.

1. **No frontend secrets:** AWS secret keys and administrative credentials are not placed in the React application.

1. **CORS configuration:** Browser access is limited to the hosted frontend and a local development address (`http://localhost:5173`). The local address should be removed for production use.

The development command-line account has broader administrative permissions for the build phase. It is not used by the deployed application. The running application uses separate Lambda roles with narrower permissions.

## Testing and Results

The project includes the following tested behaviours:

- API routes reject unauthenticated requests with HTTP 401.

- Authenticated requests return successful responses.

- Invalid input returns readable HTTP 400 errors.

- CORS preflight requests return the expected response.

- Metrics, history, alerts, settings, and profile routes work through the API.

- Threshold changes can be saved, read back, and restored.

- Forced alert events create alert records and email notifications.

- Cooldown logic suppresses repeated alerts within the cooldown period.

- EventBridge Scheduler runs the collector every minute.

- The collector completed an observed three-hour period with 60 runs per hour and zero errors.

- The frontend is integrated with the real Cognito and API Gateway backend.

- The frontend is hosted on Amazon S3.

## Current Project Status

| Area | Status |
| --- | --- |
| Serverless AWS backend | Completed and tested. |
| Cognito authentication | Configured and integrated. |
| API Gateway routes | Configured with JWT authorization. |
| Scheduled metric collection | Enabled at one-minute intervals. |
| DynamoDB storage | Provisioned for metrics, alerts, and settings. |
| SNS alerting | Implemented with email subscription. |
| React frontend | Implemented with dashboard, history, alerts, settings, and profile pages. |
| Frontend integration | Completed using real API calls. |
| S3 website hosting | Completed. |

## Limitations

- Azure and GCP values are simulated rather than collected from real cloud accounts.

- The AWS CPU value is an estimate based on Lambda duration rather than a direct CPU-utilization value.

- The AWS memory value covers only the collector function, and the storage value covers only the three DynamoDB tables. Neither describes the whole AWS account.

- An alert is saved before its email is sent. If sending fails, the cooldown still applies, so that email is not retried within the cooldown period.

- Alert thresholds are a single global set shared by all users.

- The app is designed for a single owner; it does not separate data between customers.

- Sign-in tokens are kept in the browser's `localStorage`, which would expose them if a malicious script were injected.

- Basic S3 website hosting uses HTTP. CloudFront would be required for HTTPS delivery through a standard AWS architecture.

- The project is a prototype and is not currently designed for a large production user base.

- The exact 60-minute cooldown boundary has not been separately tested.

- The development administrator account has broader access than a production deployment account should have.

- AWS Free Tier and billing usage should be reviewed periodically.

## Possible Future Improvements

- Integrate real Azure Monitor and Google Cloud Monitoring accounts.

- Add Amazon CloudFront for HTTPS, caching, and a custom domain.

- Use infrastructure as code through AWS SAM, AWS CDK, or Terraform.

- Add automated unit, integration, and end-to-end tests.

- Add additional notification channels such as SMS or collaboration-platform messages.

- Add cost and performance dashboards.

- Add pagination and advanced filtering for large alert histories.

- Use a narrower deployment IAM role and a controlled CI/CD process.

- Add audit records for threshold changes.

## Project Structure

```
CloudSphere/
|-- README.md
|-- frontend/        React app (source in src/)
\-- backend/
    |-- lambdas/     six Lambda functions
    \-- infra/       AWS configuration (JSON, IDs replaced by placeholders)
```

## Conclusion

CloudSphere demonstrates how AWS managed services can be combined to build a complete serverless monitoring application. Amazon S3 hosts the React frontend, Cognito authenticates users, API Gateway protects and routes requests, Lambda runs the backend logic, DynamoDB stores data, EventBridge schedules collection, CloudWatch provides AWS monitoring information, SNS sends alerts, and IAM controls access.

The project combines real AWS monitoring with simulated Azure and GCP data to demonstrate a multi-cloud dashboard concept. The backend, frontend integration, and S3 hosting are complete, making CloudSphere a practical example of serverless application development for a cloud-computing course.

