/**
 * One-off helper: resolve the Graph item id for the SharePoint test folder
 * and print it (no secrets). Does not write .env automatically.
 */
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const TARGET_NAME = 'AAA - Test BRA2 Automation';

const tenantId = process.env.MICROSOFT_TENANT_ID?.trim();
const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
const driveId = process.env.SHAREPOINT_DRIVE_ID?.trim();

if (!tenantId || !clientId || !clientSecret || !driveId) {
  console.error('Missing Microsoft/SharePoint env vars.');
  process.exit(1);
}

const tokenRes = await fetch(
  `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  },
);

const tokenJson = await tokenRes.json();
if (!tokenRes.ok || !tokenJson.access_token) {
  console.error('Token request failed.', { status: tokenRes.status });
  process.exit(1);
}

const token = tokenJson.access_token;

async function search() {
  const url =
    `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/root/search(q='${TARGET_NAME.replace(/'/g, "''")}')` +
    `?$select=id,name,folder,parentReference`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    console.error('Search failed.', { status: res.status });
    process.exit(1);
  }
  const payload = await res.json();
  return (payload.value ?? [])
    .filter((item) => item.folder && item.id && item.name === TARGET_NAME)
    .map((item) => ({
      id: item.id,
      name: item.name,
      parent: item.parentReference?.path || item.parentReference?.id,
    }));
}

const matches = await search();
if (matches.length === 0) {
  console.error(`No folder found named exactly: ${TARGET_NAME}`);
  process.exit(1);
}

for (const match of matches) {
  console.log(JSON.stringify(match));
}
