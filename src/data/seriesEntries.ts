import type { BlogPost } from "./blog";
import { getSeriesStatus, isSeriesId, series, type SeriesId } from "./series";
import { defaultLanguage, localize, type Language } from "../utils/i18n";

export type SeriesEntry = { kind: "blog"; item: BlogPost };

export const getSeriesEntryId = (entry: SeriesEntry) => `${entry.kind}:${entry.item.id}`;
export const getSeriesEntryTitle = (entry: SeriesEntry, lang: Language = defaultLanguage) =>
  localize(entry.item.data.title, lang);
export const getSeriesEntryPath = (entry: SeriesEntry, lang: Language = defaultLanguage) => {
  const prefix = lang === defaultLanguage ? "" : `/${lang}`;
  return `${prefix}/blog/${entry.item.data.slug}/`;
};
export const getSeriesEntryDate = (entry: SeriesEntry) => entry.item.data.publishedAt;
export const getSeriesEntryFormat = (entry: SeriesEntry, lang: Language = defaultLanguage) =>
  entry.item.data.tag;

export const getSeriesEntries = (posts: BlogPost[], seriesId: string) =>
  posts.map((item): SeriesEntry => ({ kind: "blog", item }))
    .filter((entry) => entry.item.data.series === seriesId)
    .filter((entry) => entry.item.data.seriesOrder !== undefined)
    .sort((a, b) => (a.item.data.seriesOrder ?? Infinity) - (b.item.data.seriesOrder ?? Infinity));

export const getSeriesEntryPosition = (posts: BlogPost[], target: SeriesEntry) => {
  const seriesId = target.item.data.series;
  if (!isSeriesId(seriesId)) return undefined;
  const entries = getSeriesEntries(posts, seriesId);
  const index = entries.findIndex((entry) => getSeriesEntryId(entry) === getSeriesEntryId(target));
  return index < 0 ? undefined : { entries, index, seriesId };
};

export const getSeriesGroups = (posts: BlogPost[]) =>
  (Object.entries(series) as Array<[SeriesId, (typeof series)[SeriesId]]>)
    .map(([id, metadata]) => {
      const entries = getSeriesEntries(posts, id);
      const latestDate = entries.reduce((latest, entry) => Math.max(latest, getSeriesEntryDate(entry)?.getTime() ?? 0), 0);
      return { id, metadata, entries, latestDate, isArchived: getSeriesStatus(id) === "archived" };
    })
    .sort((a, b) => a.metadata.number - b.metadata.number || a.id.localeCompare(b.id));
