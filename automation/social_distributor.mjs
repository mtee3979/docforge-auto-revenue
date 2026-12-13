// Cỗ máy 2 — Step 3: Multi-Channel Distribution via OFFICIAL APIs ONLY
// Never scrapes/spams personal accounts; publishes only to owner-authorized channels.

export async function distributePosts(posts) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const results = [];

  for (const post of posts) {
    const articleUrl = `${siteUrl}/blog/${post.slug}`;

    // 1. Official Telegram Channel Bot API
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
      try {
        const text = `${post.title}\n\n${post.excerpt}\n\nRead & try free tool: ${articleUrl}?utm_source=telegram`;
        const res = await fetch(
          `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: process.env.TELEGRAM_CHAT_ID,
              text,
              disable_web_page_preview: false,
            }),
          }
        );
        results.push({ channel: "telegram", slug: post.slug, ok: res.ok });
      } catch (err) {
        results.push({ channel: "telegram", slug: post.slug, ok: false, error: String(err) });
      }
    }

    // 2. Official Dev.to API (English posts with canonical_url back to your site!)
    if (process.env.DEVTO_API_KEY && post.lang === "en") {
      try {
        const bodyMarkdown = [
          post.excerpt,
          "",
          ...post.sections.flatMap((s) => [`## ${s.heading}`, "", s.body, ""]),
          `---`,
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
        results.push({ channel: "devto", slug: post.slug, ok: res.ok });
      } catch (err) {
        results.push({ channel: "devto", slug: post.slug, ok: false, error: String(err) });
      }
    }

    // 3. Official Facebook Page Graph API (Owner's public Page only)
    if (process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_ACCESS_TOKEN) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(
            process.env.FACEBOOK_PAGE_ID
          )}/feed`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: `${post.title}\n\n${post.excerpt}`,
              link: `${articleUrl}?utm_source=facebook_page`,
              access_token: process.env.FACEBOOK_PAGE_ACCESS_TOKEN,
            }),
          }
        );
        results.push({ channel: "facebook_page", slug: post.slug, ok: res.ok });
      } catch (err) {
        results.push({ channel: "facebook_page", slug: post.slug, ok: false, error: String(err) });
      }
    }

    // 4. Optional Discord Owner Webhook notification
    if (process.env.DISCORD_WEBHOOK_URL) {
      try {
        const res = await fetch(process.env.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `[Auto-SEO Published] **${post.title}** (${post.lang.toUpperCase()})\n${articleUrl}`,
          }),
        });
        results.push({ channel: "discord", slug: post.slug, ok: res.ok });
      } catch (err) {
        results.push({ channel: "discord", slug: post.slug, ok: false, error: String(err) });
      }
    }
  }

  return results;
}
