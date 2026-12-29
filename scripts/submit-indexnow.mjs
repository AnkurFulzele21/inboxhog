#!/usr/bin/env node
// Submits all public InboxHog URLs to IndexNow (Bing, Copilot, DuckDuckGo, Yandex, Naver, Seznam).
// Zero external dependencies — requires Node 18+.

const HOST = "inboxhog.com";
const KEY = "6f3b9a4d1e8c7205b4f1a9d6e2c83704";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const URL_LIST = [
  `https://${HOST}/`,
  `https://${HOST}/pricing`,
  `https://${HOST}/mcp`,
  `https://${HOST}/compare`,
  `https://${HOST}/compare/manychat`,
  `https://${HOST}/compare/postiz`,
  `https://${HOST}/compare/linkdm`,
  `https://${HOST}/compare/instantdm`,
  `https://${HOST}/compare/open-source-manychat-alternative`,
  `https://${HOST}/docs`,
  `https://${HOST}/help`,
  `https://${HOST}/login`,
  `https://${HOST}/contact`,
  `https://${HOST}/privacy`,
  `https://${HOST}/terms`,
  `https://${HOST}/refund`,
  `https://${HOST}/data-deletion`,
  `https://${HOST}/acceptable-use`,
  `https://${HOST}/cookies`,
  `https://${HOST}/security`,
  `https://${HOST}/dpa`,
];

async function main() {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: KEY_LOCATION,
      urlList: URL_LIST,
    }),
  });

  const text = await res.text().catch(() => "");
  console.log(`IndexNow status: ${res.status} (${URL_LIST.length} URLs submitted)`);
  if (text.trim()) {
    console.log(`Response: ${text.trim()}`);
  }
  if (!res.ok && res.status !== 202) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("IndexNow submission failed:", err?.message || err);
  process.exit(1);
});
