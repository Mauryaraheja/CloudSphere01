import { randomUUID } from "node:crypto";
import { DynamoDBClient, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const raw = new DynamoDBClient({});
const ddb = DynamoDBDocumentClient.from(raw);
const cw = new CloudWatchClient({});
const sns = new SNSClient({});

const TABLE = process.env.METRICS_TABLE;
const ALERTS_TABLE = process.env.ALERTS_TABLE;
const SETTINGS_TABLE = process.env.SETTINGS_TABLE;
const TOPIC_ARN = process.env.TOPIC_ARN;
const API_ID = process.env.API_ID;
const COOLDOWN_SECONDS = Number(process.env.COOLDOWN_MINUTES ?? 15) * 60;

const ALL_TABLES = ["CloudSphere-Metrics", "CloudSphere-Alerts", "CloudSphere-Settings"];
const PROVIDERS = ["aws", "azure", "gcp"];
const LABEL = { aws: "AWS", azure: "Azure", gcp: "GCP" };
const METRIC_LABEL = { cpu: "CPU", memory: "Memory", storage: "Storage" };
const TTL_SECONDS = 7 * 24 * 60 * 60;
const LATENCY_BUDGET_MS = 1000;
const STORAGE_QUOTA_BYTES = 25 * 1024 ** 3;

const clamp = (v) => Math.max(1, Math.min(99, v));
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const BASE = { cpu: 40, memory: 60, storage: 30 };
const drift = (v, size, base) =>
  clamp(v + (base - v) * 0.1 + (Math.random() * 2 - 1) * size);

async function previous(provider) {
  const res = await ddb.send(new QueryCommand({
    TableName: TABLE,
    KeyConditionExpression: "cloudProvider = :p",
    ExpressionAttributeValues: { ":p": provider },
    ScanIndexForward: false,
    Limit: 1,
  }));
  return res.Items?.[0] ?? { cpu: 40, memory: 55, storage: 30 };
}

async function cwLatest(Namespace, MetricName, stat, Dimensions = [], period = 60) {
  const end = new Date();
  const res = await cw.send(new GetMetricStatisticsCommand({
    Namespace, MetricName, Dimensions,
    StartTime: new Date(end.getTime() - Math.max(10 * 60, period * 2) * 1000),
    EndTime: end,
    Period: period,
    Statistics: [stat],
  }));
  const pts = (res.Datapoints ?? []).sort((a, b) => a.Timestamp - b.Timestamp);
  return pts.length ? pts[pts.length - 1][stat] : 0;
}

async function awsMetrics() {
  const [invocations, avgDuration, apiRequests, sizes] = await Promise.all([
    cwLatest("AWS/Lambda", "Invocations", "Sum"),
    cwLatest("AWS/Lambda", "Duration", "Average", [], 300),
    API_ID ? cwLatest("AWS/ApiGateway", "Count", "Sum", [{ Name: "ApiId", Value: API_ID }]) : 0,
    Promise.all(ALL_TABLES.map((t) =>
      raw.send(new DescribeTableCommand({ TableName: t })).then((r) => r.Table?.TableSizeBytes ?? 0))),
  ]);
  const memLimit = Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE) * 1024 * 1024;
  return {
    cpu: round(Math.min(100, (avgDuration / LATENCY_BUDGET_MS) * 100)),
    memory: round((process.memoryUsage().rss / memLimit) * 100),
    storage: round((sizes.reduce((a, b) => a + b, 0) / STORAGE_QUOTA_BYTES) * 100, 3),
    apiRequests: Math.round(apiRequests),
    lambdaInvocations: Math.round(invocations),
  };
}

async function loadThresholds() {
  const res = await ddb.send(new GetCommand({ TableName: SETTINGS_TABLE, Key: { userId: "GLOBAL" } }));
  const s = res.Item ?? {};
  return {
    cpu: s.cpuThreshold ?? 80,
    memory: s.memoryThreshold ?? 90,
    storage: s.storageThreshold ?? 85,
  };
}

async function recentlyAlerted(provider, metric, now) {
  const res = await ddb.send(new QueryCommand({
    TableName: ALERTS_TABLE,
    KeyConditionExpression: "cloudProvider = :p AND #ts > :since",
    FilterExpression: "#m = :m",
    ExpressionAttributeNames: { "#ts": "timestamp", "#m": "metric" },
    ExpressionAttributeValues: { ":p": provider, ":since": now - COOLDOWN_SECONDS, ":m": metric },
  }));
  return (res.Items?.length ?? 0) > 0;
}

async function putAlert(alert) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await ddb.send(new PutCommand({
        TableName: ALERTS_TABLE,
        Item: { ...alert, timestamp: alert.timestamp + attempt },
        ConditionExpression: "attribute_not_exists(cloudProvider)",
      }));
      return;
    } catch (err) {
      if (err.name !== "ConditionalCheckFailedException") throw err;
    }
  }
  throw new Error("Could not find a free alert timestamp");
}

async function checkAlerts(items, now, errors) {
  const t = await loadThresholds();
  const when = new Date(now * 1000).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short",
  });

  for (const item of items) {
    for (const metric of ["cpu", "memory", "storage"]) {
      const value = item[metric];
      if (value === undefined || value <= t[metric]) continue;
      try {
        if (await recentlyAlerted(item.cloudProvider, metric, now)) continue; // cooldown
        const severity = value >= 95 ? "critical" : "warning";
        const message = `${LABEL[item.cloudProvider]} ${METRIC_LABEL[metric]} is ${value}% (threshold ${t[metric]}%) at ${when} IST`;
        await putAlert({
          alertId: randomUUID(), cloudProvider: item.cloudProvider, timestamp: now,
          metric, value, threshold: t[metric], severity, message,
        });
        await sns.send(new PublishCommand({
          TopicArn: TOPIC_ARN,
          Subject: `[CloudSphere] ${severity.toUpperCase()}: ${message}`.slice(0, 100),
          Message: message,
        }));
      } catch (e) {
        console.error("alert failed", e);
        errors.push(String(e));
      }
    }
  }
}

export const handler = async (event = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const items = [];
  const errors = [];

  for (const provider of PROVIDERS) {
    let m;
    if (provider === "aws") {
      try {
        m = await awsMetrics();
      } catch (e) {
        console.error("AWS metrics failed", e);
        errors.push(String(e));
        continue;
      }
    } else {
      const prev = await previous(provider);
      m = {
        cpu: round(drift(prev.cpu, 6, BASE.cpu)),
        memory: round(drift(prev.memory, 4, BASE.memory)),
        storage: round(drift(prev.storage, 0.3, BASE.storage)),
      };
      if (Math.random() < 0.003) m.cpu = round(clamp(m.cpu + 25)); // about once every 5 hours
    }
    // demo helper: {"spike":{"provider":"azure","metric":"storage","value":95}}
    if (event.spike?.provider === provider) m[event.spike.metric] = event.spike.value;

    items.push({ cloudProvider: provider, timestamp: now, ...m, ttl: now + TTL_SECONDS });
  }

  await Promise.all(items.map((Item) => ddb.send(new PutCommand({ TableName: TABLE, Item }))));
  await checkAlerts(items, now, errors);
  return { written: items.length, errors, items };
};