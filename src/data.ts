import raw from "./data/inductees.json";
import websiteBios from "./data/websiteBios.json";
import hofBioPhotos from "./data/hofBioPhotos.json";
import eng from "flag-icons/flags/4x3/gb-eng.svg";
import it from "flag-icons/flags/4x3/it.svg";
import dk from "flag-icons/flags/4x3/dk.svg";
import se from "flag-icons/flags/4x3/se.svg";
import de from "flag-icons/flags/4x3/de.svg";
import nz from "flag-icons/flags/4x3/nz.svg";
import br from "flag-icons/flags/4x3/br.svg";
import cn from "flag-icons/flags/4x3/cn.svg";
import ru from "flag-icons/flags/4x3/ru.svg";
import fr from "flag-icons/flags/4x3/fr.svg";
import ie from "flag-icons/flags/4x3/ie.svg";
import ng from "flag-icons/flags/4x3/ng.svg";
import ca from "flag-icons/flags/4x3/ca.svg";
import nl from "flag-icons/flags/4x3/nl.svg";
import no from "flag-icons/flags/4x3/no.svg";
import us from "flag-icons/flags/4x3/us.svg";
import jp from "flag-icons/flags/4x3/jp.svg";
import cl from "flag-icons/flags/4x3/cl.svg";

const FLAGS: Record<string, string> = {
  "gb-eng": eng,
  it,
  dk,
  se,
  de,
  nz,
  br,
  cn,
  ru,
  fr,
  ie,
  ng,
  ca,
  nl,
  no,
  us,
  jp,
  cl,
};

export function flagImage(code: string): HTMLImageElement {
  const img = document.createElement("img");
  img.src = FLAGS[code] ?? "";
  img.alt = "";
  img.className = "flag";
  return img;
}

export type Era = "1990s" | "2000s" | "2010s" | "2020s";

export interface Inductee {
  year: number;
  name: string;
  country: string;
  caps: number | null;
  wct: number | null;
  estimate: boolean;
  accomplishments: string;
  bio: string;
  bioUrl: string;
  cardStatus: "official" | "placeholder";
}

export interface CountryMeta {
  flag: string;
  mapId: number;
}

export interface HallData {
  source: string;
  wct: string;
  countries: Record<string, CountryMeta>;
  inductees: Inductee[];
}

export const data = raw as HallData;
export const inductees: Inductee[] = data.inductees;

export const ERAS: Era[] = ["1990s", "2000s", "2010s", "2020s"];

export function eraOf(year: number): Era {
  if (year < 2000) return "1990s";
  if (year < 2010) return "2000s";
  if (year < 2020) return "2010s";
  return "2020s";
}

export function eraRange(era: Era): string {
  if (era === "1990s") return "1990–1999";
  if (era === "2000s") return "2000–2009";
  if (era === "2010s") return "2010–2019";
  return "2020–2025";
}

/** Display label for an era. The 1990s era is shown as "Pioneers". */
export function eraLabel(era: Era): string {
  return era === "1990s" ? "Pioneers" : era;
}

export function byEra(era: Era): Inductee[] {
  return inductees.filter((k) => eraOf(k.year) === era);
}

export function findKeeper(year: number): Inductee | undefined {
  return inductees.find((k) => k.year === year);
}

/** Card number is the induction year minus 1989: 1990 is ES-HOF-01. */
export function cardFile(year: number, back = false): string {
  const n = String(year - 1989).padStart(2, "0");
  return `${import.meta.env.BASE_URL}cards/ES-HOF-${n}${back ? "b" : ""}.webp`;
}

export function stat(n: number | null, estimate: boolean): string {
  if (n == null) return "—";
  return estimate ? `${n}*` : String(n);
}

export function countryNames(): string[] {
  const names = new Set(inductees.map((k) => k.country));
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * Official website bios, paragraph by paragraph, copied verbatim from the four
 * Everybody Soccer GKHOF bio pages (each inductee's bioUrl). The bio field in
 * inductees.json is the printed card-back text, which is shorter and differs.
 */
const WEBSITE_BIOS = websiteBios as Record<string, string[]>;

/** Website bio paragraphs for an induction year; falls back to the card bio only if missing. */
export function websiteBioParagraphs(keeper: Inductee): string[] {
  return WEBSITE_BIOS[String(keeper.year)] ?? [keeper.bio];
}

/** Real goalkeeper photos from the Everybody Soccer GKHOF bio pages, keyed by induction year. */
export interface HofBioPhoto {
  src: string;
  w: number;
  h: number;
  alt: string;
  caption?: string;
}
const HOF_BIO_PHOTOS = hofBioPhotos as Record<string, HofBioPhoto[]>;

/** Everybody Soccer photos for an inductee's "flip to bio" view (empty if the website has none). */
export function hofBioPhotosFor(keeper: Inductee): HofBioPhoto[] {
  return HOF_BIO_PHOTOS[String(keeper.year)] ?? [];
}
