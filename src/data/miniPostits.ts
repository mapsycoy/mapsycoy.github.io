import { withLanguage, type Language } from "../utils/i18n";

export const miniPostitPath = (id: string, lang: Language) =>
  withLanguage(lang, `/blog/mini/${id}`);
