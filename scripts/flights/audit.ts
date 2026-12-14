// Read the replay window one page at a time. Keep only identities and counts.
// Run with npx jiti scripts/flights/audit.ts with the same read-only role as the site.
import { awsCredentialsProvider } from "@vercel/functions/oidc";
import {
  DynamoDBClient,
  QueryCommand,
  type AttributeValue,
} from "@aws-sdk/client-dynamodb";
import { setTimeout as pause } from "node:timers/promises";
import { REPLAY } from "../../src/lib/replay";
import { flights } from "../../src/lib/liveRecords";
import { aircraftDesign } from "../../src/components/scene/flights/fleet";
import type { Aircraft } from "../../src/lib/flights";

process.loadEnvFile(".env.local");

const db = new DynamoDBClient({
  region: process.env.AWS_REGION,
  ...(process.env.AWS_ROLE_ARN && {
    credentials: awsCredentialsProvider({ roleArn: process.env.AWS_ROLE_ARN }),
  }),
});

const end = Date.now();
const start = end - REPLAY;

const seen = new Map<
  string,
  { aircraft: Omit<Aircraft, "route" | "fixes">; count: number }
>();

let cursor: Record<string, AttributeValue> | undefined;
let polls = 0;

do {
  const before = Date.now();

  const page = await db.send(
    new QueryCommand({
      TableName: process.env.LIVE_TABLE,
      KeyConditionExpression: "pk = :pk AND sk BETWEEN :from AND :to",
      ExpressionAttributeValues: {
        ":pk": { S: flights.pk },
        ":from": { S: String(start) },
        ":to": { S: String(end) },
      },
      ExclusiveStartKey: cursor,
      Limit: 100,
      ReturnConsumedCapacity: "TOTAL",
    })
  );

  for (const item of page.Items ?? []) {
    const { data } = flights.schema.parse(item);
    polls++;

    for (const { aircraft } of data.sightings) {
      const key = JSON.stringify(aircraft);
      const entry = seen.get(key);

      if (entry) entry.count++;
      else {
        seen.set(key, { aircraft, count: 1 });
      }
    }
  }

  cursor = page.LastEvaluatedKey;
  // Leave headroom on the shared 25 RCU table.
  await pause(
    Math.max(
      0,
      (1000 * (page.ConsumedCapacity?.CapacityUnits ?? 10)) / 11 -
        (Date.now() - before)
    )
  );
} while (cursor);

const types = new Set<string>();
const unmatched: (Omit<Aircraft, "route" | "fixes"> & { count: number })[] = [];

for (const { aircraft, count } of seen.values()) {
  if (aircraft.type) types.add(aircraft.type);

  if (!aircraftDesign(aircraft)) unmatched.push({ ...aircraft, count });
}

console.log(
  new Date(start),
  new Date(end),
  polls,
  "polls",
  seen.size,
  "identities",
  types.size,
  "types"
);

console.log([...types].sort().join(" "));

console.table(unmatched.sort((a, b) => b.count - a.count));
