import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.METRICS_TABLE;
const PROVIDERS = ["aws", "azure", "gcp"];

export const handler = async () => {
  const latest = await Promise.all(
    PROVIDERS.map(async (p) => {
      const res = await client.send(new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "cloudProvider = :p",
        ExpressionAttributeValues: { ":p": p },
        ScanIndexForward: false, // newest first
        Limit: 1,
      }));
      return res.Items?.[0] ?? null;
    })
  );

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*", // tighten to the S3 site URL later
    },
    body: JSON.stringify(Object.fromEntries(PROVIDERS.map((p, i) => [p, latest[i]]))),
  };
};