// Cỗ máy 2 — 7-Channel Official Auto-Seeding & Indexing Distributor
// Publishes SEO Articles + Daily Seeding Packs automatically via OFFICIAL APIs ONLY:
// 1) IndexNow (Bing, DuckDuckGo, Copilot, Yandex — ZERO account needed, runs automatically!)
// 2) Dev.to API (DEVTO_API_KEY — global tech/career audience + canonical SEO backlink)
// 3) Hashnode GraphQL API (HASHNODE_API_KEY + HASHNODE_PUBLICATION_ID)
// 4) Telegram Public Channel Bot API (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID — VN + EN)
// 5) Bluesky AT Protocol API (BLUESKY_HANDLE + BLUESKY_APP_PASSWORD — free global microblogging)
// 6) Facebook Page Graph API (FACEBOOK_PAGE_ID + FACEBOOK_PAGE_ACCESS_TOKEN — VN Page)
// 7) Discord Owner Webhook (DISCORD_WEBHOOK_URL — live publication receipts)

const INDEXNOW_KEY = "df8e4b2a9c1f4a7d9e3b5c6a1f2e8d4c";

async function pingIndexNow(siteUrl, urls) {
  try {
    const parsed = new URL(siteUrl);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return { channel: "indexnow", ok: false, skipped: "localhost" };
    }
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: parsed.host,
        key: INDEXNOW_KEY,
        keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`,
        urlList: urls,
      }),
    });
    return {
      channel: "indexnow",
      ok: res.status === 200 || res.status === 202,
      status: res.status,
      urlsSubmitted: urls.length,
    };
  } catch (err) {
    return { channel: "indexnow", ok: false, error: String(err) };
  }
}

async function publishToBluesky(text, linkUrl) {
  const identifier = process.env.BLUESKY_HANDLE || "";
  const password = process.env.BLUESKY_APP_PASSWORD || "";
  if (!identifier || !password) return null;

  try {
    const sessRes = await fetch("https://bsky.social/xrpc/com.atproto.server.createSession", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });
    if (!sessRes.ok) {
      return { channel: "bluesky", ok: false, status: sessRes.status };
    }
    const sess = await sessRes.json();
    const trimmedText = text.slice(0, 295);
    const linkStart = trimmedText.indexOf(linkUrl);
    const facets =
      linkStart >= 0
        ? [
            {
              index: {
                byteStart: Buffer.byteLength(trimmedText.slice(0, linkStart), "utf8"),
                byteEnd: Buffer.byteLength(trimmedText.slice(0, linkStart + linkUrl.length), "utf8"),
              },
              features: [{ $type: "app.bsky.richtext.facet#link", uri: linkUrl }],
            },
          ]
        : undefined;

    const postRes = await fetch("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sess.accessJwt}`,
      },
      body: JSON.stringify({
        repo: sess.did,
        collection: "app.bsky.feed.post",
        record: {
          $type: "app.bsky.feed.post",
          text: trimmedText,
          ...(facets ? { facets } : {}),
          createdAt: new Date().toISOString(),
        },
      }),
    });
    return { channel: "bluesky", ok: postRes.ok, status: postRes.status };
  } catch (err) {
    return { channel: "bluesky", ok: false, error: String(err) };
  }
}

async function publishToHashnode(post, articleUrl, siteUrl) {
  const apiKey = process.env.HASHNODE_API_KEY || "";
  const pubId = process.env.HASHNODE_PUBLICATION_ID || "";
  if (!apiKey || !pubId) return null;

  try {
    const contentMarkdown = [
      post.excerpt,
      "",
      ...post.sections.flatMap((s) => [`## ${s.heading}`, "", s.body, ""]),
      "---",
      `Try the free interactive tool in your browser: [DocForge AI](${siteUrl}/?utm_source=hashnode#tools)`,
    ].join("\n");

    const res = await fetch("https://gql.hashnode.com/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: apiKey,
      },
      body: JSON.stringify({
        query: `mutation PublishPost($input: PublishPostInput!) {
          publishPost(input: $input) { post { id url } }
        }`,
        variables: {
          input: {
            publicationId: pubId,
            title: post.title,
            contentMarkdown,
            originalArticleURL: articleUrl,
            tags: [
              { slug: "productivity", name: "Productivity" },
              { slug: "career", name: "Career" },
            ],
          },
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    const publishedUrl = json?.data?.publishPost?.post?.url;
    return { channel: "hashnode", slug: post.slug, ok: Boolean(publishedUrl), url: publishedUrl };
  } catch (err) {
    return { channel: "hashnode", slug: post.slug, ok: false, error: String(err) };
  }
}

export async function distributePosts(posts = [], seedingPack = null) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://docforge-auto-revenue.vercel.app").replace(/\/$/, "");
  const results = [];

  // 1. IndexNow Automatic Search Engine Ping (Bing / DuckDuckGo / Copilot / Yandex) — ALWAYS ON!
  const indexUrls = [
    `${siteUrl}/`,
    `${siteUrl}/store`,
    `${siteUrl}/blog`,
    `${siteUrl}/changelog`,
    ...posts.map((p) => `${siteUrl}/blog/${p.slug}`),
  ];
  results.push(await pingIndexNow(siteUrl, indexUrls));

  // 2. Publish SEO Articles to Dev.to & Hashnode (Canonical SEO backlinks + global discovery)
  for (const post of posts) {
    const articleUrl = `${siteUrl}/blog/${post.slug}`;

    if (process.env.DEVTO_API_KEY) {
      try {
        const bodyMarkdown = [
          post.excerpt,
          "",
          ...post.sections.flatMap((s) => [`## ${s.heading}`, "", s.body, ""]),
          "---",
          `Try the free interactive tool here: [DocForge AI](${siteUrl}/?utm_source=devto#tools)`,
        ].join("\n");

        const res = await fetch("https://dev.to/api/articles", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": process.env.DEVTO_API_KEY,
          },
          body: JSON.stringify({
            article: {
              title: post.title,
              published: true,
              body_markdown: bodyMarkdown,
              canonical_url: articleUrl,
              tags: ["productivity", "career", "tools", "automation"],
            },
          }),
        });
        const data = await res.json().catch(() => ({}));
        results.push({ channel: "devto", slug: post.slug, ok: res.ok, url: data.url || null });
      } catch (err) {
        results.push({ channel: "devto", slug: post.slug, ok: false, error: String(err) });
      }
    }

    const hnRes = await publishToHashnode(post, articleUrl, siteUrl);
    if (hnRes) results.push(hnRes);
  }

  // 3. Auto-Publish Daily Commercial Seeding Pack to Telegram, Bluesky, Facebook Page & Discord
  if (seedingPack) {
    // 3A. Telegram Public Channel (VN Storytelling Seeding)
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      try {
        const tgText = `${seedingPack.fbGroupVi}\n\n🔗 Trải nghiệm miễn phí: ${siteUrl}/?utm_source=telegram_seeding#tools`;
        const res = await fetch(
          `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: process.env.TELEGRAM_CHAT_ID,
              text: tgText,
              disable_web_page_preview: false,
            }),
          }
        );
        results.push({ channel: "telegram", packId: seedingPack.packId, ok: res.ok });
      } catch (err) {
        results.push({ channel: "telegram", packId: seedingPack.packId, ok: false, error: String(err) });
      }
    }

    // 3B. Bluesky Global Microblogging (EN Value Hook)
    const bskyLink = `${siteUrl}/?utm_source=seeding_en_${seedingPack.toolFocus}#tools`;
    const bskyRes = await publishToBluesky(seedingPack.linkedinThreadsEn, bskyLink);
    if (bskyRes) results.push({ ...bskyRes, packId: seedingPack.packId });

    // 3C. Official Facebook Page Graph API (VN Storytelling Seeding)
    if (process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_ACCESS_TOKEN) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.FACEBOOK_PAGE_ID)}/feed`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: seedingPack.fbGroupVi,
              link: `${siteUrl}/?utm_source=facebook_page#tools`,
              access_token: process.env.FACEBOOK_PAGE_ACCESS_TOKEN,
            }),
          }
        );
        results.push({ channel: "facebook_page", packId: seedingPack.packId, ok: res.ok });
      } catch (err) {
        results.push({ channel: "facebook_page", packId: seedingPack.packId, ok: false, error: String(err) });
      }
    }

    // 3D. Discord Owner Receipt Webhook
    if (process.env.DISCORD_WEBHOOK_URL) {
      try {
        const summary = results
          .map((r) => `${r.channel}: ${r.ok ? "OK" : "FAIL"}`)
          .join(" | ");
        const res = await fetch(process.env.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `[Auto-Seeding ${seedingPack.packId}] **${seedingPack.theme}**\nChannels: ${summary}\nSite: ${siteUrl}`,
          }),
        });
        results.push({ channel: "discord", packId: seedingPack.packId, ok: res.ok });
      } catch (err) {
        results.push({ channel: "discord", packId: seedingPack.packId, ok: false, error: String(err) });
      }
    }
  }

  return results;
}
