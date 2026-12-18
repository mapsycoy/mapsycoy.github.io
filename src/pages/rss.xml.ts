import rss from "@astrojs/rss";
import { getBlogPosts } from "../data/blog";
import { toRssItems } from "../data/rss";

export async function GET({ site }: { site: URL }) {
  const posts = await getBlogPosts();
  const items = toRssItems(posts, site).sort(
    (a, b) => (b.pubDate?.getTime() ?? 0) - (a.pubDate?.getTime() ?? 0)
  );
  return rss({
    title: "mapsycoy — All",
    description: "Published writing from mapsycoy.",
    site,
    items,
  });
}
