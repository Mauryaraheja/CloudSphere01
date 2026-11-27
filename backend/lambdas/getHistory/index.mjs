import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.METRICS_TABLE || "CloudSphere-Metrics";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  const qs = event.queryStringParameters || {};
  const provider = qs.provider;
  const hours = qs.hours === undefined ? 1 : Number(qs.hours);

  if (!provider) {
    return json(400, { error: "Query parameter 'provider' is required" });
  }
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    return json(400, { error: "'hours' must be a number greater than 0 and at most 24" });
  }

  const to = Math.floor(Date.now() / 1000);
  const from = to - Math.round(hours * 3600);

  try {
    const result = await ddb.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "cloudProvider = :p AND #ts BETWEEN :from AND :to",
      ExpressionAttributeNames: { "#ts": "timestamp" },
      ExpressionAttributeValues: { ":p": provider, ":from": from, ":to": to },
      ScanIndexForward: true,
    }));
    return json(200, { provider, from, to, count: result.Items.length, items: result.Items });
  } catch (err) {
    console.error("Query failed", err);
    return json(500, { error: "Internal server error" });
  }
};
