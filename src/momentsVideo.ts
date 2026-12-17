/**
 * Iconic Moments video modal.
 *
 * Standalone module: it owns its data (ICONIC_MOMENT_VIDEOS), injects its own
 * styles, and mounts its own full-screen overlay on document.body. Nothing else
 * in the hall needs to change except the small wiring in placeMurals / openAt
 * (see the Hall Integration notes in the handoff report).
 *
 * The six existing murals are public/art/murals/moment-1..6.jpg, in wall order.
 * momentIndex 7 is the new Alyssa Naeher long-distance save vs England
 * (public/art/murals/moment-7.jpg, also copied to public/art/moment-7.jpg).
 *
 * Clips whose owner blocks embedded playback (embedBlocked) show a museum
 * preview of the mural with a Watch on YouTube button instead of the iframe.
 */

export interface MomentVideo {
  /** Stable id, also usable with getMomentVideo(). */
  id: string;
  /** 1-based position on the mural wall (moment-<n>.jpg). 7 = new Naeher entry. */
  momentIndex: number;
  /** Mural image path relative to the site root, or null if no art exists yet. */
  mural: string | null;
  keeper: string;
  /** Short moment title shown under the keeper name. */
  title: string;
  /** Match / year caption, matching the mural poster wording where one exists. */
  caption: string;
  year: number;
  /** ISO date of the match. */
  date: string;
  /** Verified YouTube watch URL, or null when no verifiable video exists. */
  youtubeUrl: string | null;
  /** YouTube video id parsed from youtubeUrl. */
  youtubeId: string | null;
  /** Real video title returned by YouTube oEmbed when verified (16 Dec 2026). */
  youtubeTitle: string | null;
  youtubeChannel: string | null;
  /** Seconds into the video where the moment begins, if it is part of a longer video. */
  startSeconds?: number;
  /** Short note about what the linked video shows. */
  videoNote?: string;
  /**
   * True when the owner blocks embedded playback (e.g. FIFA: "blocked it from display on this
   * website"), so the iframe shows YouTube's unavailable message and the Watch on YouTube link is the way to see it.
   */
  embedBlocked?: boolean;
}

export const ICONIC_MOMENT_VIDEOS: readonly MomentVideo[] = [
  {
    id: "scurry-1999",
    momentIndex: 1,
    mural: "art/murals/moment-1.jpg",
    keeper: "Briana Scurry",
    title: "Shoot-out save on Liu Ying",
    caption: "World Cup Final · USA v China PR · Shoot-out save on Liu Ying · 10 July 1999",
    year: 1999,
    date: "1999-07-10",
    youtubeUrl: "https://www.youtube.com/watch?v=arW_Rnh41cE",
    youtubeId: "arW_Rnh41cE",
    youtubeTitle: "USA v China PR: Full Penalty Shoot-out | 1999 #FIFAWWC Final",
    youtubeChannel: "FIFA",
    startSeconds: 140,
    embedBlocked: true,
    videoNote: "FIFA's full shoot-out; the chapter \"Crucial save and US lead\" starts at 2:25 and Scurry's save on Liu Ying comes at about 2:37.",
  },
  {
    id: "angerer-2007",
    momentIndex: 2,
    mural: "art/murals/moment-2.jpg",
    keeper: "Nadine Angerer",
    title: "Penalty save from Marta",
    caption: "World Cup Final · Germany v Brazil · Penalty save from Marta · 30 September 2007",
    year: 2007,
    date: "2007-09-30",
    youtubeUrl: "https://www.youtube.com/watch?v=JgUo5-Lffc0",
    youtubeId: "JgUo5-Lffc0",
    youtubeTitle: "Germany v Brazil | 2007 FIFA Women's World Cup Final | Full Match",
    youtubeChannel: "FIFA",
    startSeconds: 4170,
    embedBlocked: true,
    videoNote: "FIFA full match; the penalty is awarded around 1:08:48 and Marta takes it around 1:10:10.",
  },
  {
    id: "solo-2008",
    momentIndex: 3,
    mural: "art/murals/moment-3.jpg",
    keeper: "Hope Solo",
    title: "Reflex save against Marta",
    caption: "Olympic Final · USA v Brazil · Reflex save against Marta · 21 August 2008",
    year: 2008,
    date: "2008-08-21",
    youtubeUrl: "https://www.youtube.com/watch?v=d3N-G2-hzvE",
    youtubeId: "d3N-G2-hzvE",
    youtubeTitle: "Hope Solo Save",
    youtubeChannel: "jessers10",
    videoNote: "34-second fan upload of the save; its description says it is the 2008 Beijing Olympics gold medal match, and the commentary says \"Marta chases it ... save by Solo ... she reached back\".",
  },
  {
    id: "kaihori-2011",
    momentIndex: 4,
    mural: "art/murals/moment-4.jpg",
    keeper: "Ayumi Kaihori",
    title: "Two shoot-out saves",
    caption: "World Cup Final · Japan v USA · Two shoot-out saves · 17 July 2011",
    year: 2011,
    date: "2011-07-17",
    youtubeUrl: "https://www.youtube.com/watch?v=FNMTCT1lyhs",
    youtubeId: "FNMTCT1lyhs",
    youtubeTitle: "2011 WOMEN'S WORLD CUP FINAL: Japan 2-2 USA (3-1 PSO)",
    youtubeChannel: "FIFA",
    startSeconds: 280,
    embedBlocked: true,
    videoNote: "FIFA highlights of the final; the penalty shoot-out begins at about 4:47.",
  },
  {
    id: "van-veenendaal-2019",
    momentIndex: 5,
    mural: "art/murals/moment-5.jpg",
    keeper: "Sari van Veenendaal",
    title: "Player of the Match vs Sweden",
    caption: "World Cup Semifinal · Netherlands v Sweden · Player of the Match · 3 July 2019",
    year: 2019,
    date: "2019-07-03",
    youtubeUrl: "https://www.youtube.com/watch?v=_EIVfneICAs",
    youtubeId: "_EIVfneICAs",
    youtubeTitle: "Netherlands v Sweden | FIFA Women’s World Cup France 2019 | Match Highlights",
    youtubeChannel: "FIFA",
    startSeconds: 25,
    embedBlocked: true,
    videoNote: "FIFA highlights; her fingertip save onto the post from Nilla Fischer is at about 0:34.",
  },
  {
    id: "earps-2023",
    momentIndex: 6,
    mural: "art/murals/moment-6.jpg",
    keeper: "Mary Earps",
    title: "Penalty save from Jennifer Hermoso",
    caption: "World Cup Final · Spain v England · Penalty save from Jennifer Hermoso · 20 August 2023",
    year: 2023,
    date: "2023-08-20",
    youtubeUrl: "https://www.youtube.com/watch?v=SETklkU1G8Y",
    youtubeId: "SETklkU1G8Y",
    youtubeTitle: "Spain vs. England Highlights | 2023 FIFA Women's World Cup Final",
    youtubeChannel: "FOX Soccer",
    startSeconds: 185,
    videoNote: "FOX highlights; the chapter \"Penalty drama and save\" starts at 2:39 and \"Jenni Hermoso with the strike. Saved by Earps\" is at about 3:18.",
  },
  {
    id: "naeher-2019-walsh",
    momentIndex: 7,
    mural: "art/murals/moment-7.jpg",
    keeper: "Alyssa Naeher",
    title: "Flying save on Keira Walsh's long-range strike",
    caption: "World Cup Semifinal · USA v England · Flying save on Keira Walsh's long-range strike · 2 July 2019",
    year: 2019,
    date: "2019-07-02",
    youtubeUrl: "https://www.youtube.com/watch?v=uuSd4T074iQ",
    youtubeId: "uuSd4T074iQ",
    youtubeTitle: "England v USA | 2019 FIFA Women's World Cup | Full Match",
    youtubeChannel: "FIFA",
    startSeconds: 2428,
    embedBlocked: true,
    videoNote: "FIFA full match; at about 40:35 the commentary says \"Here's Walsh curling. Oh, great save. Alyssa Naeher really at full stretch. Great drive from Keira Walsh.\" This is the long-distance save, not the later Steph Houghton penalty save.",
  },
];

/** Look up a moment by id ("naeher-2019-walsh"), mural index (1-7), or keeper name / title text. */
export function getMomentVideo(idOrTitle: string | number): MomentVideo | undefined {
  if (typeof idOrTitle === "number") return ICONIC_MOMENT_VIDEOS.find((m) => m.momentIndex === idOrTitle);
  const key = idOrTitle.trim().toLowerCase();
  if (/^\d+$/.test(key)) return ICONIC_MOMENT_VIDEOS.find((m) => m.momentIndex === Number(key));
  const exact = ICONIC_MOMENT_VIDEOS.find((m) => m.id === key);
  if (exact) return exact;
  return ICONIC_MOMENT_VIDEOS.find(
    (m) => m.keeper.toLowerCase() === key || m.title.toLowerCase() === key || m.keeper.toLowerCase().includes(key) || m.title.toLowerCase().includes(key),
  );
}

/** Build the privacy-enhanced embed URL for a moment, honouring startSeconds. */
export function momentEmbedUrl(moment: MomentVideo): string | null {
  if (!moment.youtubeId) return null;
  const start = moment.startSeconds && moment.startSeconds > 0 ? "&start=" + Math.floor(moment.startSeconds) : "";
  return "https://www.youtube-nocookie.com/embed/" + moment.youtubeId + "?rel=0&autoplay=1&playsinline=1" + start;
}

/** Mural artwork URL for a moment, honouring the Vite base path. */
export function momentArtUrl(moment: MomentVideo): string {
  const rel = moment.mural ?? "art/murals/moment-" + moment.momentIndex + ".jpg";
  const base = import.meta.env.BASE_URL || "./";
  return (base.endsWith("/") ? base : base + "/") + rel.replace(/^\.?\//, "");
}

const BLOCKED_NOTE = "FIFA restricts embedded playback\u2014opens directly at the save on YouTube";

function buildBlockedPreview(m: MomentVideo, href: string): HTMLElement {
  const link = document.createElement("a");
  link.className = "mv-preview";
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", "Watch " + m.keeper + ": " + m.title + " on YouTube (opens in a new tab)");
  const art = document.createElement("img");
  art.className = "mv-preview-art";
  art.src = momentArtUrl(m);
  art.alt = "";
  art.decoding = "async";
  const shade = document.createElement("div");
  shade.className = "mv-preview-shade";
  const body = document.createElement("div");
  body.className = "mv-preview-body";
  const play = document.createElement("span");
  play.className = "mv-play";
  play.setAttribute("aria-hidden", "true");
  play.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';
  const cta = document.createElement("span");
  cta.className = "mv-preview-cta";
  cta.innerHTML = "Watch on YouTube &#8599;";
  const note = document.createElement("p");
  note.className = "mv-preview-note";
  note.textContent = m.youtubeChannel === "FIFA" || !m.youtubeChannel
    ? BLOCKED_NOTE
    : m.youtubeChannel + " restricts embedded playback\u2014opens directly at the save on YouTube";
  body.append(play, cta, note);
  link.append(art, shade, body);
  return link;
}

/** Watch URL including the start time, for the fallback link. */
export function momentWatchUrl(moment: MomentVideo): string | null {
  if (!moment.youtubeUrl) return null;
  const start = moment.startSeconds && moment.startSeconds > 0 ? "&t=" + Math.floor(moment.startSeconds) + "s" : "";
  return moment.youtubeUrl + start;
}

const STYLE_ID = "mv-style";
const CSS = [
  ".mv-root{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;padding:clamp(12px,3vw,40px);background:rgba(42,30,22,.86);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .22s ease;font-family:Montserrat,sans-serif;color:#2a1e16}",
  ".mv-root.is-open{opacity:1}",
  ".mv-root[hidden]{display:none}",
  ".mv-panel{position:relative;width:min(1040px,100%);max-height:100%;overflow:auto;background:#f7f1e6;border:1px solid #2a1e16;border-top:6px solid #c4551a;box-shadow:0 30px 80px rgba(0,0,0,.45);padding:clamp(16px,2.4vw,30px) clamp(16px,2.6vw,34px) clamp(18px,2.4vw,28px);transform:translateY(10px) scale(.985);transition:transform .24s ease}",
  ".mv-root.is-open .mv-panel{transform:none}",
  ".mv-kicker{margin:0 0 6px;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:20px;letter-spacing:.16em;text-transform:uppercase;color:#c4551a}",
  ".mv-keeper{margin:0;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:700;font-size:clamp(38px,5.4vw,64px);line-height:.95;letter-spacing:.02em;text-transform:uppercase;color:#2a1e16}",
  ".mv-title{margin:6px 0 0;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:clamp(22px,2.6vw,30px);line-height:1.05;text-transform:uppercase;letter-spacing:.03em;color:#2a1e16}",
  ".mv-caption{margin:6px 0 16px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#6d5c4e}",
  ".mv-frame{position:relative;width:100%;aspect-ratio:16/9;background:#1a120d;border:1px solid #2a1e16}",
  ".mv-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}",
  ".mv-novideo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#f4efe4;font-size:15px;text-align:center;padding:20px}",
  ".mv-preview{position:absolute;inset:0;display:block;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#3a2a1e 0%,#1a120d 72%);text-decoration:none;color:#f7f1e6}",
  ".mv-preview-art{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center center;display:block;transition:transform .5s ease}",
  ".mv-preview:hover .mv-preview-art,.mv-preview:focus-visible .mv-preview-art{transform:scale(1.015)}",
  ".mv-preview-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,18,13,0) 0%,rgba(26,18,13,.12) 45%,rgba(26,18,13,.62) 100%)}",
  ".mv-preview-body{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:clamp(18px,4vw,34px)!important;gap:clamp(10px,2vw,18px);padding:16px;text-align:center}",
  ".mv-play{width:clamp(58px,8vw,84px);height:clamp(58px,8vw,84px);border-radius:50%;background:rgba(247,241,230,.94);border:2px solid #2a1e16;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.35)}",
  ".mv-play svg{width:42%;height:42%;margin-left:6%;fill:#c4551a;display:block}",
  ".mv-preview-cta{display:inline-flex;align-items:center;gap:8px;background:#c4551a;color:#f7f1e6;padding:12px 26px 10px;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:clamp(24px,3vw,32px);letter-spacing:.06em;text-transform:uppercase;line-height:1;border:1px solid #2a1e16;box-shadow:0 6px 18px rgba(0,0,0,.3)}",
  ".mv-preview:hover .mv-preview-cta,.mv-preview:focus-visible .mv-preview-cta{background:#f69b48;color:#2a1e16}",
  ".mv-preview:focus-visible{outline:3px solid #f69b48;outline-offset:-3px}",
  ".mv-preview-note{margin:0;max-width:520px;font-size:clamp(11px,1.3vw,13px);font-weight:600;letter-spacing:.04em;color:#f4efe4;text-shadow:0 1px 3px rgba(0,0,0,.6)}",
  "@media (prefers-reduced-motion:reduce){.mv-preview-art{transition:none}}",
  ".mv-foot[hidden]{display:none!important}",
  ".mv-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-top:16px}",
  ".mv-watch{display:inline-flex;align-items:center;gap:8px;background:#c4551a;color:#f7f1e6;text-decoration:none;padding:10px 20px 8px;font-family:\"Barlow Condensed\",Teko,\"Arial Narrow\",sans-serif;font-weight:600;font-size:24px;letter-spacing:.06em;text-transform:uppercase;line-height:1;border:1px solid #2a1e16}",
  ".mv-watch:hover,.mv-watch:focus-visible{background:#f69b48;color:#2a1e16}",
  ".mv-note{margin:0;flex:1 1 220px;font-size:12px;color:#6d5c4e;text-align:right}",
  ".mv-close{position:absolute;top:10px;right:10px;width:42px;height:42px;border:1px solid #2a1e16;background:#f4efe4;color:#2a1e16;font-size:26px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}",
  ".mv-close:hover,.mv-close:focus-visible{background:#f69b48}",
  "@media (max-width:640px){.mv-note{text-align:left}.mv-close{top:6px;right:6px}}",
  "@media (prefers-reduced-motion:reduce){.mv-root,.mv-panel{transition:none}}",
].join("\n");

let root: HTMLElement | null = null;
let open = false;
let lastFocus: HTMLElement | null = null;

function ensureFont(): void {
  if (document.querySelector('link[data-mv-font]')) return;
  if (document.fonts && document.fonts.check('700 32px "Barlow Condensed"')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.dataset.mvFont = "1";
  link.href = "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&display=swap";
  document.head.appendChild(link);
}

function ensureRoot(): HTMLElement {
  if (root) return root;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  ensureFont();
  const el = document.createElement("div");
  el.className = "mv-root";
  el.hidden = true;
  el.innerHTML =
    '<div class="mv-panel" role="dialog" aria-modal="true" aria-labelledby="mv-keeper">' +
    '<button type="button" class="mv-close" aria-label="Close video">&times;</button>' +
    '<p class="mv-kicker">Iconic Moment</p>' +
    '<h2 class="mv-keeper" id="mv-keeper"></h2>' +
    '<p class="mv-title"></p>' +
    '<p class="mv-caption"></p>' +
    '<div class="mv-frame"></div>' +
    '<div class="mv-foot">' +
    '<a class="mv-watch" target="_blank" rel="noopener noreferrer">Watch on YouTube &#8599;</a>' +
    '<p class="mv-note">If the video will not play here, use the YouTube link.</p>' +
    "</div></div>";
  el.addEventListener("pointerdown", (event) => event.stopPropagation());
  el.addEventListener("pointerup", (event) => event.stopPropagation());
  el.addEventListener("click", (event) => {
    event.stopPropagation();
    if (event.target === el) closeMomentVideo();
  });
  el.querySelector(".mv-close")!.addEventListener("click", (event) => {
    event.stopPropagation();
    closeMomentVideo();
  });
  document.body.appendChild(el);
  root = el;
  return el;
}

function onKey(event: KeyboardEvent): void {
  if (!open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    closeMomentVideo();
    return;
  }
  // Keep movement keys from reaching the hall while the video is open.
  if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(event.key.toLowerCase())) {
    event.stopPropagation();
  }
}

function resolve(moment: MomentVideo | string | number): MomentVideo | undefined {
  if (typeof moment === "object") return moment;
  return getMomentVideo(moment);
}

/**
 * Open the video modal for a moment. Accepts a MomentVideo, an id, a mural index (1-7),
 * or a keeper name. Returns true if a moment was found and the modal opened.
 */
export function openMomentVideo(moment: MomentVideo | string | number): boolean {
  const m = resolve(moment);
  if (!m) return false;
  const el = ensureRoot();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  el.querySelector(".mv-keeper")!.textContent = m.keeper;
  el.querySelector(".mv-title")!.textContent = m.title;
  el.querySelector(".mv-caption")!.textContent = m.caption;
  const frame = el.querySelector<HTMLElement>(".mv-frame")!;
  frame.replaceChildren();
  const embed = momentEmbedUrl(m);
  const href = momentWatchUrl(m);
  if (m.embedBlocked && href) {
    frame.appendChild(buildBlockedPreview(m, href));
  } else if (embed) {
    const iframe = document.createElement("iframe");
    iframe.src = embed;
    iframe.title = m.keeper + ": " + m.title;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allowFullscreen = true;
    frame.appendChild(iframe);
  } else {
    const none = document.createElement("div");
    none.className = "mv-novideo";
    none.textContent = "No video is available for this moment yet.";
    frame.appendChild(none);
  }
  const watch = el.querySelector<HTMLAnchorElement>(".mv-watch")!;
  const foot = el.querySelector<HTMLElement>(".mv-foot")!;
  // Embed-blocked clips already carry the single Watch on YouTube button on the preview card.
  foot.hidden = !!(m.embedBlocked && href);
  if (href) {
    watch.href = href;
    watch.hidden = false;
  } else {
    watch.hidden = true;
  }
  if (!open) {
    if (document.pointerLockElement) document.exitPointerLock();
    window.addEventListener("keydown", onKey, true);
  }
  open = true;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("is-open"));
  el.querySelector<HTMLButtonElement>(".mv-close")!.focus({ preventScroll: true });
  return true;
}

export function closeMomentVideo(): void {
  if (!root || !open) return;
  open = false;
  const el = root;
  el.classList.remove("is-open");
  window.removeEventListener("keydown", onKey, true);
  const frame = el.querySelector<HTMLElement>(".mv-frame");
  // Removing the iframe stops playback and audio.
  if (frame) frame.replaceChildren();
  window.setTimeout(() => {
    if (!open) el.hidden = true;
  }, 240);
  if (lastFocus && lastFocus !== document.body) lastFocus.focus({ preventScroll: true });
  lastFocus = null;
}

export function isMomentVideoOpen(): boolean {
  return open;
}
