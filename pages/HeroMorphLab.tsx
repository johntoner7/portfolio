import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, MapPin } from "lucide-react";

import { About } from "@/components/About";
import { ButtonLink } from "@/components/Button";
import { Contact } from "@/components/Contact";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Projects } from "@/components/Projects";
import { siteData, type Project } from "@/lib/data";
import { getCloudinaryUrl } from "@/utils/cloudinary";

/*
 * Prototype for the homepage: a pinned hero whose full-bleed photo becomes the
 * middle card of three project cards, after the pattern on revolut.com's
 * homepage, followed by the homepage's own Projects, About and Contact
 * sections. Lives at /lab/hero-morph and is not linked from anywhere.
 *
 * The page answers, in order: who this is (the photo and name), what he has
 * built (the cards, then the projects in full with their live demos), his
 * background (About), and how to reach him (Contact).
 *
 * Motion values follow Revolut's own tokens: reveals run 300ms on
 * cubic-bezier(0.15, 0.5, 0.5, 1); the hero itself has no duration because
 * scroll position drives it.
 */

const HERO_PHOTO = "travel/img-3282";
const HERO_PLACE = "Donegal, Ireland"; // as captioned on the Photos page
const EASE_DEFAULT = [0.15, 0.5, 0.5, 1] as const;
/* darkens the hero photo for the copy; the card window repeats it so the two match */
const HERO_SHADE = "absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/30";
const FOCUS = "rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current";
/* the main nav's own gutters, so the mark on the photo sits where the bar's wordmark will */
const GUTTER = "px-4 sm:px-6 lg:px-16";

/*
 * The photo is landscape (about 4:3) and covers the screen, so on a portrait
 * screen it is drawn far wider than the screen: about 134vh.
 */
const HERO_WIDTHS = [960, 1440, 1920, 2560];
const HERO_IMAGE = {
  src: getCloudinaryUrl(HERO_PHOTO, 1920),
  srcSet: HERO_WIDTHS.map((w) => `${getCloudinaryUrl(HERO_PHOTO, w)} ${w}w`).join(", "),
  sizes: "(orientation: portrait) 134vh, 100vw",
};
type HeroImage = typeof HERO_IMAGE;
/* React 18 doesn't know fetchPriority yet, so pass the DOM attribute through as is */
const EAGER = { fetchpriority: "high", loading: "eager" } as const;
/* takes a faded-out layer out of the tab order and away from the pointer (React 18 needs the string form) */
const inert = (on: boolean) => (on ? { inert: "" } : {});


const CARD_W = 300; // px, before the group shrinks
const CARD_GAP = 20; // matches the 107% side offsets at the default card width
const SIDE_OFFSET = 1.07; // side cards sit 107% of a card width from the middle one
/* the cards sit a little below the middle of the screen, under the hero copy */
const CARD_DROP_SVH = 10;
/* below this width the three cards can't share the screen legibly */
const NARROW_MAX = 640;
/* how far the group drops as it shrinks; narrow screens need more room above for the panel copy */
const SETTLE_DROP_SVH = { wide: 3, narrow: 12 };
/*
 * The pinned section is 240svh, so the morph takes 140svh of scrolling: about
 * one and a half screens. "View projects" lands at 92% of that, past the point
 * where swiping turns on. The site-wide scroll-padding-top (for the main nav)
 * is added back so the jump isn't short.
 */
const PIN_SVH = 240;
const SCROLL_SVH = PIN_SVH - 100;
const WORK_ANCHOR = `calc(${0.92 * SCROLL_SVH}svh + var(--nav-h) + 1rem)`;

/**
 * Final scale for the card group. Wide screens fit all three side by side;
 * narrow ones keep the middle card readable, let the other two peek in from
 * the edges, and get a swipe step so the visitor can bring them to the middle.
 * Either way the cards stay short enough to clear the panel copy above them.
 */
function useGroupLayout() {
  const scale = useMotionValue(0.8);
  const [layout, setLayout] = useState({ narrow: false, step: 0 });
  useEffect(() => {
    const fit = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const cardW = Math.min(CARD_W, width * 0.62);
      const cardH = (cardW * 4) / 3;
      const narrow = width < NARROW_MAX;
      const end = narrow
        ? Math.min(0.85, (height * 0.3) / cardH)
        : Math.min(0.8, (width * 0.92) / (3 * cardW + 2 * CARD_GAP), (height * 0.33) / cardH);
      scale.set(end);
      setLayout({ narrow, step: cardW * SIDE_OFFSET * end });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [scale]);
  return { scale, ...layout };
}

type CardProps = {
  project: Project;
  /** 0 → 1: how far the card has turned from a hero window into a project card */
  settle: MotionValue<number>;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** the middle card starts as a window onto the hero photo */
  windowPhoto?: { image: HeroImage; top: MotionValue<string>; counter: MotionValue<number>; zoom: MotionValue<number> };
  highlight?: boolean;
};

/**
 * A teaser: the project's headline figure, and a link down to its detail (the
 * write-up, stack, live demo and links) in the Projects section below.
 */
function ProjectCard({ project, settle, onClick, windowPhoto: win, highlight }: CardProps) {
  const contentOpacity = useTransform(settle, [0.55, 1], [0, 1]);
  const windowOpacity = useTransform(settle, [0.45, 0.9], [1, 0]);
  /* no outline at rest: the page opens as just the photo, and the frame grows in on scroll */
  const borderWidth = useTransform(settle, [0, 0.3], [0, highlight ? 6 : 0]);
  /* a fixed shadow faded in, rather than a shadow string rebuilt every frame */
  const shadowOpacity = useTransform(settle, [0.3, 0.8], [0, 1]);

  return (
    <a
      href={`#${project.slug}`}
      draggable={false}
      onClick={onClick}
      aria-label={`${project.title}: ${project.signal.value} ${project.signal.label}. See how it works and try the live demo.`}
      className="group pointer-events-auto relative block aspect-[3/4] w-full rounded-[28px] [container-type:inline-size] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink"
    >
      <motion.div
        className="absolute inset-0 rounded-[28px] shadow-[0_8px_16px_rgba(0,0,0,0.12),0_14px_28px_rgba(0,0,0,0.12)]"
        style={{ opacity: shadowOpacity }}
      />
      <motion.div
        className="relative h-full w-full overflow-hidden rounded-[28px]"
        style={{ borderWidth, borderColor: "#fff", borderStyle: "solid" }}
      >
        <motion.img
          src={project.preview?.src}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          style={{ opacity: win ? contentOpacity : 1 }}
        />
        {win && (
          /*
           * The hero as it looks behind the card: same photo, same shade, sized
           * to the viewport and centred on it, so the card reads as a cut-out
           * window rather than a picture. The frame's top and scale undo the
           * group's own drop and shrink; the photo inside follows the hero's
           * zoom while the shade, like the hero's, doesn't. Together they stay
           * locked to the backdrop until the window fades.
           */
          <motion.div
            className="absolute left-1/2 h-[100svh] w-[100vw] overflow-hidden"
            style={{ opacity: windowOpacity, top: win.top, x: "-50%", y: "-50%", scale: win.counter }}
          >
            <motion.img
              {...win.image}
              {...EAGER}
              alt=""
              draggable={false}
              className="absolute inset-0 h-full w-full max-w-none object-cover"
              style={{ scale: win.zoom }}
            />
            <div className={HERO_SHADE} />
          </motion.div>
        )}
        <motion.div
          className="absolute inset-0 flex flex-col bg-gradient-to-b from-black/65 via-black/40 to-black/55 p-[6cqw] text-white"
          style={{ opacity: contentOpacity }}
        >
          {/* the category tag, as on the homepage's project cards. Sizes are in cqw (card widths) so the card reads the same at any size */}
          <span className="self-start whitespace-nowrap rounded-[2.5cqw] bg-black/40 px-[3cqw] py-[1.8cqw] font-mono text-[4cqw] uppercase tracking-[0.14em]">
            {project.signal.category}
          </span>
          <div className="mt-[12cqw] flex flex-col items-center gap-[2cqw] text-center">
            <span className="text-[5cqw] font-semibold">{project.title}</span>
            <span className="font-display text-[18.5cqw] font-semibold leading-none tracking-[-0.02em]">{project.signal.value}</span>
            <span className="text-[5cqw] opacity-90">{project.signal.label}</span>
            <span className="mt-[3cqw] inline-flex items-center gap-[1cqw] whitespace-nowrap rounded-full bg-white px-[5cqw] py-[2.6cqw] text-[4.7cqw] font-semibold text-neutral-900 transition-colors group-hover:bg-neutral-200">
              See the project <ArrowDown className="h-[5cqw] w-[5cqw]" aria-hidden />
            </span>
          </div>
        </motion.div>
      </motion.div>
    </a>
  );
}

function HeroCopy() {
  return (
    <div className={`mx-auto max-w-site pt-[calc(var(--nav-h)+6svh)] sm:pt-[calc(var(--nav-h)+9svh)] ${GUTTER}`}>
      <h1 className="font-display text-[clamp(3rem,8vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.03em] drop-shadow-[0_2px_24px_rgba(0,0,0,0.25)]">
        {siteData.hero.title}
      </h1>
      <p className="mt-5 max-w-sm text-base leading-relaxed text-white/90 sm:text-lg">{siteData.hero.copy}</p>
      <ButtonLink href="#work" variant="solid" size="lg" className={`mt-6 ${FOCUS}`}>
        View projects <ArrowRight className="h-4 w-4" />
      </ButtonLink>
    </div>
  );
}

/** The photo is one of the Photos page's prints, so its caption is the way there. */
function PhotoCaption() {
  return (
    <Link
      to="/photos"
      className={`hidden items-center gap-1.5 text-xs font-medium text-white/85 transition-colors hover:text-white sm:inline-flex ${FOCUS}`}
    >
      <MapPin className="h-3.5 w-3.5" aria-hidden /> {HERO_PLACE}
      <span aria-hidden className="text-white/50">·</span> More photos <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </Link>
  );
}

function PanelCopy() {
  return (
    <>
      <h2 className="font-display text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-tight tracking-[-0.02em] text-ink">Data, made usable</h2>
      <p className="mt-3 text-base leading-relaxed text-muted">
        Open data tools on emissions, rivers and football, built end to end and live on the web.
      </p>
      <ButtonLink href="#projects" variant="solid" size="lg" className={`mt-6 ${FOCUS}`}>
        Try the live demos <ArrowRight className="h-4 w-4" />
      </ButtonLink>
    </>
  );
}

function MorphHero() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scale: groupScale, narrow, step } = useGroupLayout();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [climate, rivers, unmarked] = siteData.projects;

  /*
   * What can be clicked or tabbed to at each point of the scroll. React skips
   * the re-render when nothing has changed, so this is cheap per frame.
   */
  const [stage, setStage] = useState({ copyGone: false, barShown: false, cardsLive: false, settled: false });
  useMotionValueEvent(p, "change", (v) => {
    const next = { copyGone: v > 0.1, barShown: v > 0.7, cardsLive: v > 0.75, settled: v > 0.9 };
    setStage((prev) => (Object.keys(next).every((k) => prev[k as keyof typeof next] === next[k as keyof typeof next]) ? prev : next));
  });

  /*
   * Narrow screens: once everything has settled (and the window has fully
   * faded, so moving the cards can't break it) the row can be swiped.
   * -1, 0 and 1 are the left, middle and right cards.
   */
  const trackX = useMotionValue(0);
  const [active, setActive] = useState(0);
  const lastDragEnd = useRef(0);
  const canSwipe = narrow && stage.settled;
  useEffect(() => {
    if (!canSwipe) {
      setActive(0);
      animate(trackX, 0, { duration: 0.3, ease: EASE_DEFAULT });
    }
  }, [canSwipe, trackX]);
  const goTo = (index: number) => {
    setActive(index);
    animate(trackX, -index * step, { type: "spring", stiffness: 380, damping: 38 });
  };
  /* a swipe isn't a click, and tapping a side card brings it to the middle first */
  const onCardClick = (index: number) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (performance.now() - lastDragEnd.current < 300) {
      event.preventDefault();
    } else if (canSwipe && index !== active) {
      event.preventDefault();
      goTo(index);
    }
  };

  // 1. hero copy and nav lift away
  const copyOpacity = useTransform(p, [0, 0.14], [1, 0]);
  const copyY = useTransform(p, [0, 0.14], [0, -48]);
  const photoScale = useTransform(p, [0, 0.6], [1, 1.08]);
  // 2. the window turns into a card, siblings arrive
  const settle = useTransform(p, [0.08, 0.55], [0, 1]);
  const sideOpacity = useTransform(p, [0.16, 0.34], [0, 1]);
  /* animated blur is the costliest thing here, so phones get the fade and slide alone */
  const sideBlur = useTransform(p, [0.16, 0.4], ["blur(14px)", "blur(0px)"]);
  const leftX = useTransform(p, [0.16, 0.4], ["-135%", "-107%"]);
  const rightX = useTransform(p, [0.16, 0.4], ["135%", "107%"]);
  // 3. the group shrinks and drops into the rising panel
  const scale = useTransform([p, groupScale], ([v, end]: number[]) => {
    const t = Math.min(1, Math.max(0, (v - 0.3) / 0.38));
    return 1 + (end - 1) * (1 - Math.pow(1 - t, 3));
  });
  const groupYSvh = useTransform(p, [0.3, 0.68], [0, narrow ? SETTLE_DROP_SVH.narrow : SETTLE_DROP_SVH.wide]);
  const groupY = useTransform(groupYSvh, (v) => `${v}svh`);
  /* keeps the middle card's window locked to the hero photo behind it */
  const windowTop = useTransform([groupYSvh, scale], ([y, s]: number[]) => `calc(50% - ${(CARD_DROP_SVH + y) / s}svh)`);
  const windowCounter = useTransform(scale, (s) => 1 / s);
  // 4. a panel in the page colour rises over the photo and widens to the edges
  const panelY = useTransform(p, [0.32, 0.7], ["100%", "0%"]);
  const panelInset = useTransform(p, [0.45, 0.8], ["min(14vw, 12rem)", "0.75rem"]);
  const panelCopyOpacity = useTransform(p, [0.62, 0.8], [0, 1]);
  const panelCopyY = useTransform(p, [0.62, 0.8], [24, 0]);
  const sideSettle = useTransform(p, [0.16, 0.5], [0.55, 1]);
  // 5. once the panel has reached the top (stage.barShown), the nav turns from white type into its bar

  if (reduce) {
    return <StaticHero />;
  }

  /* always set: leaving filter out on narrow screens would strand whatever blur the wide layout last applied */
  const sideStyle = (x: MotionValue<string>) => ({ x, opacity: sideOpacity, filter: narrow ? "none" : sideBlur });

  return (
    <div ref={ref} className="relative" style={{ height: `${PIN_SVH}svh` }}>
      {/* "View projects" lands here: the cards settled, the panel copy in */}
      <div id="work" aria-hidden className="absolute inset-x-0" style={{ top: WORK_ANCHOR }} />

      {/*
        One nav, the homepage's, the whole way down. On the photo it is white
        with no bar, and shows the mark while the name is large below it; once
        the panel has risen it becomes the usual frosted bar with the wordmark.
        Fixed, so it stays once the hero unpins.
      */}
      <div className="fixed inset-x-0 top-0 z-50">
        <Nav sectionsHere overPhoto={!stage.barShown} mark={!stage.copyGone} />
      </div>

      <div className="sticky top-0 h-[100svh] overflow-hidden bg-[#0d1b2a]">
        <motion.img {...HERO_IMAGE} {...EAGER} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ scale: photoScale }} />
        <div className={HERO_SHADE} />

        {/* hero copy: above the cards, as on phones the window overlaps the copy */}
        <motion.div className="absolute inset-x-0 top-0 z-40 text-white" style={{ opacity: copyOpacity, y: copyY }} {...inert(stage.copyGone)}>
          <HeroCopy />
        </motion.div>

        {/* frames the opening screen: a scroll cue in the middle, the photo's place on the right */}
        <motion.div className="absolute inset-x-0 bottom-0 z-40 text-white" style={{ opacity: copyOpacity }} {...inert(stage.copyGone)}>
          <div className={`relative mx-auto flex max-w-site items-end justify-end pb-6 sm:pb-8 ${GUTTER}`}>
            <div aria-hidden className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 text-xs font-medium tracking-wide text-white/85 sm:bottom-8">
              <span>Scroll</span>
              <motion.span animate={{ y: [0, 4, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
                <ChevronDown className="h-4 w-4" />
              </motion.span>
            </div>
            <PhotoCaption />
          </div>
        </motion.div>

        {/* the rising panel */}
        <motion.div
          className="absolute bottom-0 top-[9svh] z-10 rounded-t-[32px] bg-page"
          style={{ y: panelY, left: panelInset, right: panelInset }}
        >
          <motion.div
            className="mx-auto flex max-w-xl flex-col items-center px-6 pt-[7svh] text-center max-sm:pt-[4svh]"
            style={{ opacity: panelCopyOpacity, y: panelCopyY }}
            {...inert(!stage.cardsLive)}
          >
            <PanelCopy />
          </motion.div>
        </motion.div>

        {/* the three cards; the middle one starts as a window onto the photo */}
        {/*
          pointer-events-none: this box keeps the cards' full, unshrunk size,
          so once they settle it overlaps the panel's button above them. Only
          the cards take taps (and swipes, which start on a card).
        */}
        <div
          className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
          style={{ top: `calc(50% + ${CARD_DROP_SVH}svh)`, width: `min(${CARD_W}px, 62vw)` }}
          {...inert(!stage.cardsLive)}
        >
          {/* the swipe track: screen pixels, outside the group's scale */}
          <motion.div
            style={{ x: trackX }}
            drag={canSwipe ? "x" : false}
            dragConstraints={{ left: -step, right: step }}
            dragElastic={0.12}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              lastDragEnd.current = performance.now();
              const projected = trackX.get() + info.velocity.x * 0.2;
              goTo(Math.max(-1, Math.min(1, Math.round(-projected / step))));
            }}
          >
            {/* written left, middle, right so the tab order matches the screen */}
            <motion.div className="relative" style={{ scale, y: groupY }}>
              <motion.div className="absolute inset-0" style={sideStyle(leftX)}>
                <div className="translate-y-[4%] scale-[0.94]">
                  <ProjectCard project={climate} settle={sideSettle} onClick={onCardClick(-1)} />
                </div>
              </motion.div>
              <ProjectCard
                project={rivers}
                settle={settle}
                onClick={onCardClick(0)}
                windowPhoto={{ image: HERO_IMAGE, top: windowTop, counter: windowCounter, zoom: photoScale }}
                highlight
              />
              <motion.div className="absolute inset-0" style={sideStyle(rightX)}>
                <div className="translate-y-[4%] scale-[0.94]">
                  <ProjectCard project={unmarked} settle={sideSettle} onClick={onCardClick(1)} />
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        </div>

        {/* narrow screens: which card is in the middle, and a way to get to the others */}
        {narrow && (
          <motion.div
            className="absolute inset-x-0 bottom-[4svh] z-30 flex justify-center gap-1"
            initial={false}
            animate={{ opacity: canSwipe ? 1 : 0 }}
            transition={{ duration: 0.3, ease: EASE_DEFAULT }}
            {...inert(!canSwipe)}
          >
            {[climate, rivers, unmarked].map((project, i) => (
              <button
                key={project.title}
                type="button"
                aria-label={`Show ${project.title}`}
                aria-current={active === i - 1}
                onClick={() => goTo(i - 1)}
                className="flex h-6 w-6 items-center justify-center"
              >
                <span className={`h-1.5 rounded-full bg-ink transition-all duration-300 ${active === i - 1 ? "w-5" : "w-1.5 opacity-30"}`} />
              </button>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

/** Reduced motion: the same content as the end of the scroll, laid out normally, with no pinning. */
function StaticHero() {
  const settled = useMotionValue(1);
  /* the nav sits on the photo until the photo has scrolled up under it */
  const [onPhoto, setOnPhoto] = useState(true);
  useEffect(() => {
    const update = () => setOnPhoto(window.scrollY < window.innerHeight * 0.85 - 84);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const [climate, rivers, unmarked] = siteData.projects;
  return (
    <>
      <div className="sticky top-0 z-50">
        <Nav sectionsHere overPhoto={onPhoto} mark={onPhoto} />
      </div>
      <section className="relative -mt-[var(--nav-h)] h-[85svh] min-h-[560px] overflow-hidden text-white">
        <img {...HERO_IMAGE} {...EAGER} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className={HERO_SHADE} />
        <div className="relative pt-[var(--nav-h)]">
          <HeroCopy />
        </div>
        <div className={`absolute inset-x-0 bottom-6 mx-auto flex max-w-site justify-end ${GUTTER}`}>
          <PhotoCaption />
        </div>
      </section>
      <section id="work" className="px-5 pb-4 pt-20">
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          <PanelCopy />
        </div>
        <div className="mx-auto mt-12 grid max-w-[300px] gap-5 sm:max-w-4xl sm:grid-cols-3">
          {[climate, rivers, unmarked].map((project) => (
            <ProjectCard key={project.slug} project={project} settle={settled} highlight={project === rivers} />
          ))}
        </div>
      </section>
    </>
  );
}

export function HeroMorphLab() {
  return (
    <div className="home-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:text-ink focus:outline-none"
      >
        Skip to content
      </a>
      <MorphHero />
      {/*
        The homepage's own sections, each a layer deeper than the last: the
        hero's cards said what he has built; About says who he is and where he
        has worked, which is what most readers want next; Projects then gives
        the detail (without the stills the cards just showed) for those who
        want to dig in. The cards link straight to their detail, past About.
      */}
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-site flex-col gap-20 px-3 pb-10 pt-16 sm:px-6 lg:gap-28 lg:px-16 lg:pb-14"
      >
        <About />
        <Projects previews={false} />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
