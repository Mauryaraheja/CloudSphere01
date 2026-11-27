import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.SETTINGS_TABLE || "CloudSphere-Settings";
const KEY = { userId: "GLOBAL" };
const DEFAULTS = { cpuThreshold: 80, memoryThreshold: 90, storageThreshold: 85 };
const FIELDS = Object.keys(DEFAULTS);

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

async function readSettings() {
  const res = await ddb.send(new GetCommand({ TableName: TABLE, Key: KEY, ConsistentRead: true }));
  const item = res.Item ?? {};
  return Object.fromEntries(FIELDS.map((f) => [f, item[f] ?? DEFAULTS[f]]));
}

export const handler = async (event) => {
  const method = event.requestContext?.http?.method;

  try {
    if (method === "GET") {
      return json(200, await readSettings());
    }

    if (method === "POST") {
      let body;
      try {
        const raw = event.isBase64Encoded
          ? Buffer.from(event.body ?? "", "base64").toString("utf8")
          : event.body;
        body = JSON.parse(raw ?? "");
      } catch {
        return json(400, { error: "Request body must be valid JSON" });
      }
      if (body === null || typeof body !== "object" || Array.isArray(body)) {
        return json(400, { error: "Request body must be a JSON object" });
      }

      const keys = Object.keys(body);
      if (keys.length === 0) {
        return json(400, { error: `Provide at least one of: ${FIELDS.join(", ")}` });
      }
      const unknown = keys.filter((k) => !FIELDS.includes(k));
      if (unknown.length) {
        return json(400, { error: `Unknown field(s): ${unknown.join(", ")}` });
      }
      for (const k of keys) {
        const v = body[k];
        if (typeof v !== "number" || !Number.isFinite(v) || v < 1 || v > 100) {
          return json(400, { error: `'${k}' must be a number from 1 to 100` });
        }
      }

      await ddb.send(new UpdateCommand({
        TableName: TABLE,
        Key: KEY,
        UpdateExpression: "SET " + keys.map((_, i) => `#f${i} = :v${i}`).join(", "),
        ExpressionAttributeNames: Object.fromEntries(keys.map((k, i) => [`#f${i}`, k])),
        ExpressionAttributeValues: Object.fromEntries(keys.map((k, i) => [`:v${i}`, body[k]])),
      }));
      return json(200, await readSettings());
    }

    return json(405, { error: "Method not allowed" });
  } catch (err) {
    console.error("Settings request failed", err);
    return json(500, { error: "Internal server error" });
  }
};