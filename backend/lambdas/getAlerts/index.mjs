import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.ALERTS_TABLE || "CloudSphere-Alerts";
const PROVIDERS = ["aws", "azure", "gcp"];

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const qs = event.queryStringParameters || {};
  const provider = qs.provider ? qs.provider.toLowerCase() : undefined;
  const limit = qs.limit === undefined ? 20 : Number(qs.limit);

  if (provider && !PROVIDERS.includes(provider)) {
    return json(400, { error: "'provider' must be one of: aws, azure, gcp" });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return json(400, { error: "'limit' must be a whole number from 1 to 100" });
  }

  const targets = provider ? [provider] : PROVIDERS;

  try {
    const results = await Promise.all(targets.map((p) =>
      ddb.send(new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "cloudProvider = :p",
        ExpressionAttributeValues: { ":p": p },
        ScanIndexForward: false,
        Limit: limit,
      }))
    ));
    const items = results
      .flatMap((r) => r.Items ?? [])
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
    return json(200, { count: items.length, items });
  } catch (err) {
    console.error("Query failed", err);
    return json(500, { error: "Internal server error" });
  }
};