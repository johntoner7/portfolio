import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Eraser,
  Info,
  Pencil,
  RotateCw,
  Send,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useBelfastWeather } from "@/hooks/useBelfastWeather";
import { exploreItems } from "@/components/explore/exploreItems";
import { ExplorePanel } from "@/components/explore/ExplorePanel";
import { ExploreCredits } from "@/components/explore/ExploreCredits";
import { PhotoScrapbook } from "@/components/photos/PhotoScrapbook";
import { ColourWheel } from "@/components/explore/ColourWheel";
// types only: the scene itself is lazy-loaded below
import type { Lamps, PlayerHandle, Seat } from "@/components/explore/ExploreScene";
import type { BallEvent } from "@/components/explore/footballPhysics";
import { LaptopTerminal } from "@/components/explore/LaptopTerminal";
import { features } from "@/lib/features";
import {
  BOARD_INKS,
  BOARD_NIBS,
  BOARD_NOTE_COLOURS,
  DEFAULT_TOOL,
  NOTE_MAX_CHARS,
  type BoardMode,
  type BoardTool,
} from "@/components/explore/boardTools";

const ExploreScene = lazy(() =>
  import("@/components/explore/ExploreScene").then((m) => ({ default: m.ExploreScene })),
);

const overlayButton: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 44, // thumb-sized rather than cursor-sized
  touchAction: "manipulation",
  padding: "0 14px",
  borderRadius: 999,
  border: "1px solid rgb(var(--color-divider))",
  background: "rgb(var(--color-surface) / 0.8)",
  backdropFilter: "blur(8px)",
  color: "rgb(var(--color-ink))",
  fontSize: 13,
  textDecoration: "none",
  cursor: "pointer",
};

/** A floating group of whiteboard controls. */
const toolRail: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "6px 10px",
  borderRadius: 999,
  border: "1px solid rgb(var(--color-divider))",
  background: "rgb(var(--color-surface) / 0.88)",
  backdropFilter: "blur(10px)",
};

const railDivider: React.CSSProperties = {
  width: 1,
  height: 22,
  background: "rgb(var(--color-divider))",
};

/** Shorter than `overlayButton` — several of these share one row. */
const compactButton: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  height: 36,
  touchAction: "manipulation",
  padding: "0 12px",
  borderRadius: 999,
  border: "1px solid rgb(var(--color-divider))",
  background: "rgb(var(--color-surface) / 0.9)",
  color: "rgb(var(--color-ink))",
  fontSize: 13,
  cursor: "pointer",
};

const toolChip = (active: boolean, touch = false): React.CSSProperties => ({
  display: "inline-grid",
  placeItems: "center",
  // 44px is the thumb-sized target the rest of the room's controls use
  height: touch ? 44 : 34,
  width: touch ? 44 : 34,
  touchAction: "manipulation",
  borderRadius: 999,
  cursor: "pointer",
  color: "rgb(var(--color-ink))",
  border: active ? "1px solid rgb(var(--color-ink))" : "1px solid transparent",
  background: active ? "rgb(var(--color-ink) / 0.10)" : "transparent",
});

const sendField: React.CSSProperties = {
  height: 38,
  padding: "0 10px",
  borderRadius: 10,
  border: "1px solid rgb(var(--color-divider))",
  background: "rgb(var(--color-surface))",
  color: "rgb(var(--color-ink))",
  fontSize: 13,
  fontFamily: "inherit",
  width: "100%",
  boxSizing: "border-box",
  // the container turns selection off wholesale; typed text needs it back
  userSelect: "text",
  WebkitUserSelect: "text",
};

/** the football's little challenges, ticked off as they happen */
const NO_GOALS = { switch: false, ceiling: false, sofa: false, books: 0, booksTotal: 5 };
const BEST_KEY = "explore-keepy-uppies-best";
const readBest = () => {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

export function Explore() {
  const theme = useThemeMode();
  const isMobile = useIsMobile();
  // the window looks out on the real Belfast; null until it lands, and on failure
  const weather = useBelfastWeather();
  // below 900px the panel is a bottom sheet and sits over the walk button;
  // above it, the panel is a side rail and the room stays usable behind it
  const panelIsSheet = useIsMobile(900);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hintVisible, setHintVisible] = useState(true);
  const [pressed, setPressed] = useState(false);

  const navigate = useNavigate();
  const walking = useRef(false);
  const recentre = useRef<(() => void) | null>(null);
  const sitDown = useRef<((done: () => void) => void) | null>(null);
  const standAtBoard = useRef<((done: () => void, bandPx?: number) => void) | null>(null);
  const leaveBoard = useRef<(() => void) | null>(null);
  const reframeBoard = useRef<((bandPx: number) => void) | null>(null);
  const clearBoard = useRef<(() => void) | null>(null);
  const boardImage = useRef<(() => string | null) | null>(null);
  const setBoardTool = useRef<((tool: BoardTool) => void) | null>(null);
  const setNoteText = useRef<((text: string) => void) | null>(null);
  const deselectNote = useRef<(() => void) | null>(null);
  const deleteNote = useRef<(() => void) | null>(null);
  const sitOnSofa = useRef<(() => void) | null>(null);
  const sitAtLaptop = useRef<((done: () => void) => void) | null>(null);
  const standUp = useRef<(() => void) | null>(null);
  const handle: PlayerHandle = useMemo(
    () => ({
      walking,
      recentre,
      sitDown,
      standAtBoard,
      leaveBoard,
      reframeBoard,
      clearBoard,
      boardImage,
      setBoardTool,
      setNoteText,
      deselectNote,
      deleteNote,
      sitOnSofa,
      sitAtLaptop,
      standUp,
    }),
    [],
  );
  // the desk lamp, fairy lights and floor lamp, each clicked on and off by itself
  const [lamps, setLamps] = useState<Lamps>({ desk: true, fairy: true, floor: true });
  // sat on the sofa or at the desk; the scene reports it once the camera has settled
  const [seated, setSeated] = useState<Seat | null>(null);
  // the laptop, opened as a terminal
  const [terminalOpen, setTerminalOpen] = useState(false);
  // the football, off its shelf and being kicked about
  const [football, setFootball] = useState(false);
  // keepy-uppies mode: a run's count, the best ever, the last call ("Perfect", "Too early"), and whether it's over
  const [keepy, setKeepy] = useState(false);
  const [serve, setServe] = useState(0);
  const [keepyRun, setKeepyRun] = useState({ count: 0, best: readBest(), over: false, touched: false });
  const [keepyCall, setKeepyCall] = useState<{ text: string; at: number } | null>(null);
  const [ballGoals, setBallGoals] = useState(NO_GOALS);
  const [hasKicked, setHasKicked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [arriving, setArriving] = useState(true);
  // the controls stay out of the way until the stand-up move has finished
  const [introDone, setIntroDone] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  // which page the fade-out is heading for, which decides what it fades to
  const [exitTo, setExitTo] = useState<"site" | "photos">("site");
  const exitTimer = useRef<number | null>(null);
  // the scrapbook opens in place, over the room, rather than navigating away
  const [photosOpen, setPhotosOpen] = useState(false);
  // docked at the whiteboard, drawing on it
  const [drawingOpen, setDrawingOpen] = useState(false);
  // the note the wall clock gives when it's clicked, shown for a few seconds
  const [clockNote, setClockNote] = useState(false);
  const clockTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (clockTimer.current) window.clearTimeout(clockTimer.current);
  }, []);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [tool, setTool] = useState<BoardTool>(DEFAULT_TOOL);
  // null when no sticky note is selected; otherwise that note's text
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const noteField = useRef<HTMLTextAreaElement>(null);
  // how much of the viewport the on-screen keyboard is covering
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [isPortrait, setIsPortrait] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  /*
   * `useIsMobile` is a width test, so a phone turned sideways (844px) reads
   * as desktop. Touch sizing has to follow the input device, and the toolbar
   * layout has to follow the height that is actually left.
   */
  const [isTouch, setIsTouch] = useState(false);
  const [isShort, setIsShort] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  /*
   * Whether the tool rows are folded away, leaving only the actions. Touch
   * only: sideways on a phone the viewport is ~390px tall and the rails eat a
   * third of it, and the board is framed inside whatever is left — so folding
   * them is worth real board rather than just tidiness. Starts open, because
   * a first-time visitor has to see that there are tools at all.
   */
  const [toolsCollapsed, setToolsCollapsed] = useState(false);
  /*
   * The fold, mirrored so `toggleTools` can read it without a dep on it. The
   * effect below is what keeps it honest when the fold stops being offered at
   * all — a tablet crossing out of a coarse pointer resets to open.
   */
  const collapsedRef = useRef(false);
  /*
   * The toolbar element, so the board can be framed against its real height.
   * It wraps — the tool rail alone is 891px of controls inside a 620px cap on
   * a phone — and how many rows that comes to is not something the scene can
   * work out from the viewport.
   */
  const toolbar = useRef<HTMLDivElement>(null);
  /*
   * The gap the toolbar sits above the bottom, plus any keyboard inset. Held
   * in a ref because `bandPx` is called from callbacks memoised on other
   * things, which would otherwise close over the first render's values —
   * before the media queries have even reported.
   */
  const bandExtra = useRef(16);
  const bandPx = () => (toolbar.current?.offsetHeight ?? 0) + bandExtra.current;
  // colours mixed on the wheel this session, so a shade can be picked twice
  const [recentColours, setRecentColours] = useState<string[]>([]);

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)");
    const short = window.matchMedia("(max-height: 539px)");
    const measure = () => {
      setIsTouch(coarse.matches);
      setIsShort(short.matches);
    };
    measure();
    coarse.addEventListener("change", measure);
    short.addEventListener("change", measure);
    return () => {
      coarse.removeEventListener("change", measure);
      short.removeEventListener("change", measure);
    };
  }, []);

  /*
   * A 2.06 x 1.11 board is width-bound in portrait, so it can only ever be a
   * quarter of a tall screen. Turned sideways it becomes height-bound and
   * fills most of the viewport. iOS Safari cannot be told to rotate, so this
   * is a nudge rather than a lock — drawing stays available either way.
   */
  useEffect(() => {
    const portrait = window.matchMedia("(orientation: portrait)");
    const measure = () => setIsPortrait(portrait.matches);
    measure();
    portrait.addEventListener("change", measure);
    return () => portrait.removeEventListener("change", measure);
  }, []);

  /*
   * On a touch screen the board gets one short rail: pen or eraser, the four
   * ink colours, clear and done. Sticky notes, the colour wheel, nib sizes,
   * download and send all stay on desktop, where there is room for them.
   */
  const simpleBoard = isTouch;
  const showRotateHint = drawingOpen && isMobile && isPortrait && !rotateHintDismissed && !simpleBoard;

  /*
   * How much of the bottom of the fixed container is not actually visible.
   * `innerHeight - visualViewport.height` measures anything covering the page,
   * which on a phone is two different things and the toolbar has to clear
   * both: the on-screen keyboard when a field is open, and — in landscape on
   * iOS — Safari's own chrome, which overlays the layout viewport that
   * `position: fixed` resolves against. Without this the controls sit under
   * the browser bar, where they are visible but every tap goes to Safari.
   *
   * The clamp is the important part. The two measurements desync across a
   * rotation, where innerHeight can still be reporting the portrait height
   * against a landscape visual viewport — an inset bigger than the screen,
   * which would throw the toolbar off the top instead. Bounding it by what is
   * left after the toolbar's own height keeps it on screen whatever is
   * reported, rather than trusting the numbers.
   */
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      const room = viewport.height - (toolbar.current?.offsetHeight ?? 0) - 24;
      setKeyboardInset(Math.min(Math.max(0, covered), Math.max(0, room)));
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, []);

  // Send opens a small form first, so the drawing only ever leaves the
  // browser on a second, deliberate press.
  const [sendOpen, setSendOpen] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [senderNote, setSenderNote] = useState("");

  // the scene reads these mid-stroke, so push every change straight through
  useEffect(() => {
    setBoardTool.current?.(tool);
  }, [tool]);

  const pickTool = useCallback((patch: Partial<BoardTool>) => {
    setTool((current) => {
      // leaving note mode drops the selection, so the editor closes with it
      if (patch.mode && patch.mode !== "note" && current.mode === "note") {
        deselectNote.current?.();
        setNoteDraft(null);
      }
      return { ...current, ...patch };
    });
  }, []);

  /** The scene reports which note was just tapped, so the field can open. */
  const handleNoteSelect = useCallback((text: string | null) => {
    setNoteDraft(text);
    if (text !== null) {
      // focus without scrolling the fixed room container around
      window.requestAnimationFrame(() => noteField.current?.focus({ preventScroll: true }));
    }
  }, []);

  const selected = useMemo(
    () => exploreItems.find((item) => item.id === selectedId) ?? null,
    [selectedId],
  );

  const dismissHint = useCallback(() => setHintVisible(false), []);
  // a fresh mark re-arms Send, so a redraw after sending can be sent again
  const markDrawn = useCallback(() => {
    setHasDrawing(true);
    setSendStatus("idle");
  }, []);
  /*
   * The wall switch works the room's lights, which is the site's own
   * light/dark theme. Setting the class is enough on its own — `useThemeMode`
   * watches it — and localStorage is what makes the choice stick across
   * pages, matching the nav's toggle.
   */
  const flickLights = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("light", next === "light");
    window.localStorage.setItem("theme", next);
  }, [theme]);

  // sit right down at the laptop and the site comes up
  const goToSite = useCallback(() => {
    walking.current = false;
    setTerminalOpen(false);
    setExitTo("site");
    setLeaving(true);
    sitDown.current?.(() => {
      // land at the top of the site, not deep-linked into a section
      window.scrollTo(0, 0);
      navigate("/");
      window.requestAnimationFrame(() => window.scrollTo(0, 0));
    });
  }, [navigate]);

  const handleSelect = useCallback(
    (id: string) => {
      setHintVisible(false);
      /*
       * The whiteboard is a bespoke prop rather than a data-driven exhibit,
       * so it has no exploreItems entry — the camera docks square-on to it
       * and the pointer becomes a marker until you're done. The pan itself
       * is the transition; no fade cover, the same as Recentre.
       */
      if (id === "whiteboard") {
        walking.current = false;
        setPressed(false);
        setHasDrawing(false);
        setSendStatus("idle");
        // the fold survives leaving and coming back, so dock framed for it
        standAtBoard.current?.(() => setDrawingOpen(true), bandPx());
        return;
      }
      if (id === "clock") {
        setClockNote(true);
        if (clockTimer.current) window.clearTimeout(clockTimer.current);
        clockTimer.current = window.setTimeout(() => setClockNote(false), 4000);
        return;
      }
      if (id === "lightswitch") {
        flickLights();
        return;
      }
      if (id === "desklamp" || id === "fairylights" || id === "floorlamp") {
        const which = id === "desklamp" ? "desk" : id === "fairylights" ? "fairy" : "floor";
        setLamps((current) => ({ ...current, [which]: !current[which] }));
        return;
      }
      if (id === "sofa") {
        walking.current = false;
        setPressed(false);
        sitOnSofa.current?.();
        return;
      }
      const item = exploreItems.find((entry) => entry.id === id);
      // the laptop: pull up the chair and it opens as a terminal (whose `site` is the way back)
      if (item?.exitsToSite) {
        walking.current = false;
        setPressed(false);
        sitAtLaptop.current?.(() => setTerminalOpen(true));
        return;
      }
      /*
       * The pinboard opens the same scrapbook the real gallery uses, but in
       * place over the room rather than navigating to /photos — clicking an
       * object already walks the camera up to it, so the fade runs over
       * that approach: you step up to the board, it dissolves, and the
       * scrapbook is what you land on, with the room still right behind it.
       */
      if (item?.opensPhotos) {
        walking.current = false;
        setExitTo("photos");
        setLeaving(true);
        if (exitTimer.current) window.clearTimeout(exitTimer.current);
        exitTimer.current = window.setTimeout(() => {
          setPhotosOpen(true);
          document.body.style.overflow = "";
          window.scrollTo(0, 0);
          setLeaving(false);
        }, 820);
        return;
      }
      setSelectedId(id);
    },
    [flickLights],
  );

  // the switch the ball hits is the one on the wall, so it needs today's theme, not the first render's
  const flickRef = useRef(flickLights);
  flickRef.current = flickLights;

  const startFootball = useCallback(() => {
    setSelectedId(null);
    setHintVisible(false);
    setBallGoals(NO_GOALS);
    setFootball(true);
  }, []);

  const call = (text: string) => setKeepyCall({ text, at: Date.now() });

  const handleBall = useCallback((event: BallEvent) => {
    switch (event.type) {
      case "kick":
        setHasKicked(true);
        break;
      case "switch":
        flickRef.current();
        setBallGoals((current) => ({ ...current, switch: true }));
        break;
      case "ceiling":
        setBallGoals((current) => (current.ceiling ? current : { ...current, ceiling: true }));
        break;
      case "sofa":
        setBallGoals((current) => (current.sofa ? current : { ...current, sofa: true }));
        break;
      case "books":
        setBallGoals((current) => ({ ...current, books: event.knocked, booksTotal: event.total }));
        break;
      case "keepy-touch":
        if (event.perfect) call("Perfect");
        setKeepyRun((current) => ({ ...current, count: event.count, touched: true }));
        break;
      case "keepy-early":
        call("Too early");
        break;
      case "keepy-drop":
        setKeepyRun((current) => {
          const best = Math.max(current.best, event.count);
          if (best > current.best) {
            try {
              window.localStorage.setItem(BEST_KEY, String(best));
            } catch {
              // private browsing: the best just doesn't outlive the visit
            }
          }
          return { ...current, count: event.count, best, over: true };
        });
        break;
    }
  }, []);

  const startKeepy = useCallback(() => {
    // Space is the touch: it must not land on the button that started the run and start it again
    (document.activeElement as HTMLElement | null)?.blur();
    standUp.current?.();
    setKeepyCall(null);
    setKeepyRun((current) => ({ ...current, count: 0, over: false, touched: false }));
    setServe((n) => n + 1);
    setKeepy(true);
  }, []);

  const stopKeepy = useCallback(() => {
    setKeepy(false);
    setKeepyCall(null);
  }, []);

  // the call fades after a moment
  useEffect(() => {
    if (!keepyCall) return;
    const timer = window.setTimeout(() => setKeepyCall(null), 700);
    return () => window.clearTimeout(timer);
  }, [keepyCall]);

  // Esc leaves keepy-uppies
  useEffect(() => {
    if (!keepy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stopKeepy();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keepy, stopKeepy]);

  const closeTerminal = useCallback(() => {
    setTerminalOpen(false);
    standUp.current?.();
  }, []);

  // the terminal's `sit`: get up from the desk and go and sit on the sofa instead
  const sitFromTerminal = useCallback(() => {
    setTerminalOpen(false);
    standUp.current?.();
    sitOnSofa.current?.();
  }, []);

  // Esc gets you up off the sofa
  useEffect(() => {
    if (seated !== "sofa") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") standUp.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seated]);

  const leaveDrawing = useCallback(() => {
    leaveBoard.current?.();
    setDrawingOpen(false);
    setHasDrawing(false);
    setSendStatus("idle");
    setSendOpen(false);
    setWheelOpen(false);
    setSenderName("");
    setSenderNote("");
    setNoteDraft(null);
  }, []);

  /** Explicit opt-in: the board is only ever sent by confirming this form. */
  const sendDrawing = useCallback(async () => {
    const image = boardImage.current?.();
    if (!image) return;
    setSendStatus("sending");
    try {
      const res = await fetch("/api/send-whiteboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, name: senderName, message: senderNote }),
      });
      setSendStatus(res.ok ? "sent" : "error");
      if (res.ok) setSendOpen(false);
    } catch {
      setSendStatus("error");
    }
  }, [senderName, senderNote]);

  /** Takes the drawing away without sending it anywhere. */
  const downloadDrawing = useCallback(() => {
    const image = boardImage.current?.();
    if (!image) return;
    const link = document.createElement("a");
    link.href = image;
    link.download = "whiteboard.png";
    link.click();
  }, []);

  const closePhotos = useCallback(() => {
    setLeaving(true);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => {
      setPhotosOpen(false);
      document.body.style.overflow = "hidden";
      window.scrollTo(0, 0);
      setLeaving(false);
    }, 820);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setHintVisible(false), 9000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(
    () => () => {
      if (exitTimer.current) window.clearTimeout(exitTimer.current);
    },
    [],
  );

  // The arrival glow fades off as you stand up from the laptop.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setArriving(false));
    const timer = window.setTimeout(() => setIntroDone(true), 1300);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  // Full-bleed scene: stop the document scrolling, and stop mobile pull-to-refresh
  // and rubber-banding fighting the drag-to-look gesture.
  useEffect(() => {
    const { overflow, overscrollBehavior } = document.body.style;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.overscrollBehavior = overscrollBehavior;
    };
  }, []);

  // thumb-sized controls and the fields' own selection rules, both of which
  // only matter once the whiteboard toolbar is on screen
  const actionStyle: React.CSSProperties = {
    ...compactButton,
    height: isTouch ? 44 : 36,
    padding: "0 12px",
  };
  const fieldStyle: React.CSSProperties = { ...sendField, height: isTouch ? 44 : 38 };
  /*
   * Sideways on a phone the board is framed to fill the height, so the
   * controls get one short icon-only row along the bottom rather than two
   * stacked rails — every extra row comes straight off the board.
   */
  const oneRow = isShort;
  const iconOnly = isTouch || oneRow;
  /*
   * Folding is offered on touch only. On a desktop the rails cost a strip of a
   * tall window and the pointer is precise, so hiding the tools behind a press
   * would be worse than leaving them out.
   */
  /*
   * What the toolbar occupies along the bottom, for framing the board inside
   * what is left. Its own height plus the gap it sits above — measuring the
   * element alone would miss the gap, which is the larger of the two sideways.
   * Not read off a rect because this is also called at dock time, while the
   * toolbar is still parked off-screen and a rect would be meaningless.
   */
  const boardBottomGap = isShort ? 34 : 16;
  useEffect(() => {
    bandExtra.current = boardBottomGap + keyboardInset;
  }, [boardBottomGap, keyboardInset]);

  const canCollapse = isTouch && !simpleBoard;
  const toolsHidden = canCollapse && toolsCollapsed;
  useEffect(() => {
    collapsedRef.current = toolsHidden;
  }, [toolsHidden]);
  /*
   * Reads the ref rather than state so the callback needs no deps, and does
   * its work outside the updater — StrictMode calls updaters twice, and
   * re-framing the board twice per press would fire two cinematics.
   */
  const toggleTools = useCallback(() => {
    const next = !collapsedRef.current;
    collapsedRef.current = next;
    setToolsCollapsed(next);
    // the wheel is a tool row too, and the tallest of them
    if (next) setWheelOpen(false);
    /*
     * Measured on the next frame, once the fold has actually laid out —
     * reading offsetHeight now would return the height being left behind.
     */
    requestAnimationFrame(() => reframeBoard.current?.(bandPx()));
  }, []);
  /** which tool groups the current mode can actually use */
  const showColours = tool.mode !== "eraser";
  const showNibs = tool.mode !== "note";
  /** the colour the wheel is currently editing, by mode */
  const activeColour = tool.mode === "note" ? tool.noteColour : tool.colour;
  const setActiveColour = useCallback(
    (hex: string) => pickTool(tool.mode === "note" ? { noteColour: hex } : { colour: hex }),
    [pickTool, tool.mode],
  );
  const presets: readonly string[] =
    tool.mode === "note" ? BOARD_NOTE_COLOURS : BOARD_INKS;

  /*
   * Recents are banked on close rather than on every change, so dragging
   * across the wheel doesn't fill the row with the shades passed through
   * on the way to the one actually wanted.
   */
  const closeWheel = useCallback(() => {
    setWheelOpen(false);
    const hex = activeColour.toLowerCase();
    if (presets.some((preset) => preset.toLowerCase() === hex)) return;
    setRecentColours((current) =>
      current.includes(hex) ? current : [hex, ...current].slice(0, 8),
    );
  }, [activeColour, presets]);

  const ActiveToolIcon = { pen: Pencil, eraser: Eraser, note: StickyNote }[tool.mode];
  /** the eraser has no colour of its own, so it stays neutral */
  const activeToolTint = tool.mode === "eraser" ? "rgb(var(--color-muted))" : activeColour;

  const foldButton = canCollapse && (
    <button
      type="button"
      aria-label={toolsHidden ? "Show drawing tools" : "Hide drawing tools"}
      aria-expanded={!toolsHidden}
      onClick={toggleTools}
      style={{ ...toolChip(false, isTouch), flexShrink: 0 }}
    >
      {toolsHidden ? (
        /* the tool in use, so the folded rail still says what the marker does */
        <ActiveToolIcon style={{ height: 16, width: 16, color: activeToolTint }} />
      ) : (
        <ChevronDown style={{ height: 16, width: 16 }} />
      )}
    </button>
  );

  const actionButtons = (
    <>
          <button
            type="button"
            aria-label="Clear the board"
            onClick={() => {
              clearBoard.current?.();
              setNoteDraft(null);
            }}
            style={actionStyle}
          >
            <Trash2 style={{ height: 15, width: 15 }} />
            {!iconOnly && "Clear"}
          </button>
          <button
            type="button"
            aria-label="Download the drawing"
            onClick={downloadDrawing}
            disabled={!hasDrawing}
            style={{ ...actionStyle, opacity: hasDrawing ? 1 : 0.45 }}
          >
            <Download style={{ height: 15, width: 15 }} />
            {!iconOnly && "Download"}
          </button>
          <button
            type="button"
            aria-label="Send the drawing to John"
            onClick={() => {
              // the note editor and the send form share the same space
              deselectNote.current?.();
              setNoteDraft(null);
              setSendOpen((open) => !open);
            }}
            disabled={!hasDrawing}
            style={{
              ...actionStyle,
              opacity: hasDrawing ? 1 : 0.45,
              borderColor:
                sendStatus === "error" ? "rgb(var(--color-clay))" : "rgb(var(--color-divider))",
            }}
          >
            <Send style={{ height: 15, width: 15 }} />
            {sendStatus === "sent" && !iconOnly ? "Sent, thanks" : iconOnly ? "" : "Send to John"}
          </button>
          <button type="button" aria-label="Done" onClick={leaveDrawing} style={actionStyle}>
            <Check style={{ height: 15, width: 15 }} />
            {!iconOnly && "Done"}
          </button>
    </>
  );

  const overlaysHidden = photosOpen || drawingOpen || terminalOpen || keepy;
  const overlayHits: React.CSSProperties["pointerEvents"] = overlaysHidden ? "none" : "auto";

  const setWalking = (value: boolean) => {
    walking.current = value;
    setPressed(value);
  };

  return (
    <>
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--background)",
        overflow: "hidden",
        overscrollBehavior: "none",
        // the room is a scene to drag around, not a document to select;
        // the text fields opt back in individually
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
    >
      <Suspense
        fallback={
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              color: "rgb(var(--color-muted))",
              fontSize: 13,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
            }}
          >
            Loading room…
          </div>
        }
      >
        <ExploreScene
          theme={theme}
          handle={handle}
          onSelect={handleSelect}
          onMove={dismissHint}
          onDrawStart={markDrawn}
          onNoteSelect={handleNoteSelect}
          onSeatChange={setSeated}
          quality={isMobile ? "mobile" : "desktop"}
          weather={weather}
          lamps={lamps}
          football={football}
          keepy={football && keepy}
          serve={serve}
          onBall={handleBall}
        />
      </Suspense>

      {/* Top overlay */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding:
            "calc(14px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) 0 calc(14px + env(safe-area-inset-left))",
          // the children set pointerEvents themselves, so hiding the strip has
          // to reach them too or a faded-out Back link stays clickable
          pointerEvents: overlaysHidden ? "none" : "auto",
          opacity: overlaysHidden ? 0 : 1,
          transition: "opacity 200ms ease",
        }}
      >
        <Link to="/" style={{ ...overlayButton, pointerEvents: overlayHits }}>
          <ArrowLeft style={{ height: 15, width: 15 }} />
          Back
        </Link>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            style={{ ...overlayButton, pointerEvents: overlayHits }}
            aria-label="Model credits"
          >
            <Info style={{ height: 15, width: 15 }} />
            <span className="hidden-mobile">Credits</span>
          </button>
          <button
            type="button"
            onClick={() => recentre.current?.()}
            style={{ ...overlayButton, pointerEvents: overlayHits }}
            aria-label="Return to the entrance"
          >
            <Compass style={{ height: 15, width: 15 }} />
            <span className="hidden-mobile">Recentre</span>
          </button>
        </div>
      </div>

      {/* Controls hint */}
      <div
        style={{
          position: "absolute",
          top: "42%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "min(90vw, 420px)",
          textAlign: "center",
          pointerEvents: "none",
          opacity: hintVisible && !leaving && !overlaysHidden && introDone ? 1 : 0,
          transition: "opacity 500ms ease",
          color: "rgb(var(--color-ink))",
          textShadow: "0 2px 12px rgba(0,0,0,0.5)",
          fontSize: 13,
          lineHeight: 1.9,
          letterSpacing: "0.1em",
        }}
      >
        {isMobile ? (
          <>
            Drag to look around
            <br />
            Tap the floor to walk there
            <br />
            Tap an object to open it
          </>
        ) : (
          <>
            Drag to look around · WASD to walk
            <br />
            Click the floor to walk there
            <br />
            Click an object to open it
          </>
        )}
      </div>

      {/* Hold-to-walk button */}
      <button
        type="button"
        aria-label="Hold to walk forward"
        aria-pressed={pressed}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          dismissHint();
          setWalking(true);
          // a short tick confirms the press on devices that support it
          navigator.vibrate?.(12);
        }}
        onPointerUp={() => setWalking(false)}
        onPointerCancel={() => setWalking(false)}
        onPointerLeave={() => setWalking(false)}
        onLostPointerCapture={() => setWalking(false)}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          position: "absolute",
          bottom:
            (selected && panelIsSheet) || leaving || overlaysHidden || !introDone
              ? "-120px"
              : "calc(24px + env(safe-area-inset-bottom))",
          left: "50%",
          height: 76,
          width: 76,
          borderRadius: 999,
          border: `1px solid ${pressed ? "rgb(var(--color-ocean))" : "rgb(var(--color-divider))"}`,
          background: pressed ? "rgb(var(--color-ocean) / 0.22)" : "rgb(var(--color-surface) / 0.8)",
          boxShadow: pressed
            ? "0 0 0 8px rgb(var(--color-ocean) / 0.12)"
            : "0 6px 18px rgba(0,0,0,0.22)",
          backdropFilter: "blur(8px)",
          color: "rgb(var(--color-ink))",
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
          touchAction: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTapHighlightColor: "transparent",
          transform: `translateX(-50%) scale(${pressed ? 0.92 : 1})`,
          // the press reads instantly; only the slide-away on open is eased
          transition: "bottom 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 90ms ease-out, background 90ms ease-out, box-shadow 140ms ease-out",
        }}
      >
        <ChevronUp
          style={{
            height: 28,
            width: 28,
            transition: "transform 140ms ease-out",
            transform: pressed ? "translateY(-2px)" : "none",
          }}
        />
      </button>

      {/*
        Whiteboard toolbar — only while docked. Everything stacks in one
        flow column (send form, note editor, tools, actions) so a row that
        wraps on a narrow phone pushes the rest up instead of overlapping
        it, which a fixed offset could not do.
      */}
      <div
        ref={toolbar}
        style={{
          position: "absolute",
          /*
           * Above the in-world labels, which are drei <Html> and so carry a
           * z-index of their own (zIndexRange caps them at 20). The toolbar had
           * none, and z-index: auto loses to any positive value whatever the
           * DOM order — so a label near the bottom of the frame painted over
           * the controls. Still under the detail panel at 40, which never
           * shares the screen with drawing mode anyway.
           */
          zIndex: 30,
          // parked off-screen when not drawing, but it stays mounted, so it
          // must not be hit-testable from out there
          pointerEvents: drawingOpen ? "auto" : "none",
          /*
           * 16px off the bottom is fine in portrait, where the page is already
           * inset above the home indicator. Sideways it is not: the indicator
           * runs along the bottom centre — right under this toolbar — and the
           * system claims a band there for its own swipe, so taps inside it
           * never reach the page. That reads exactly as a toolbar you can see
           * and cannot press. `env(safe-area-inset-bottom)` does not save us
           * because the viewport meta has no `viewport-fit=cover`, so it
           * resolves to 0; the extra offset on a short viewport is what
           * actually clears the band.
           */
          bottom: drawingOpen
            ? `calc(${boardBottomGap}px + env(safe-area-inset-bottom) + ${keyboardInset}px)`
            : "-420px",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          width: "calc(100vw - 20px)",
          maxWidth: 620,
          transition: "bottom 320ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {showRotateHint && (
          <div
            style={{
              ...toolRail,
              gap: 10,
              padding: "8px 10px 8px 14px",
              fontSize: 13,
              color: "rgb(var(--color-ink))",
            }}
          >
            <RotateCw style={{ height: 16, width: 16, flexShrink: 0 }} />
            <span>Turn your phone sideways for a much bigger board</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setRotateHintDismissed(true)}
              style={{
                ...toolChip(false, false),
                height: 30,
                width: 30,
                flexShrink: 0,
                color: "rgb(var(--color-muted))",
              }}
            >
              <X style={{ height: 14, width: 14 }} />
            </button>
          </div>
        )}

        {simpleBoard && (
          <span
            style={{
              fontSize: 12,
              color: "rgb(var(--color-muted))",
              background: "rgb(var(--color-surface) / 0.85)",
              borderRadius: 999,
              padding: "3px 10px",
            }}
          >
            Pinch to zoom · two fingers to move
          </span>
        )}
        {simpleBoard && (
          <div style={{ ...toolRail, flexWrap: "wrap", justifyContent: "center" }}>
            {([
              ["pen", Pencil, "Pen"],
              ["eraser", Eraser, "Eraser"],
            ] as const).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                aria-label={label}
                aria-pressed={tool.mode === mode}
                onClick={() => pickTool({ mode })}
                style={toolChip(tool.mode === mode, true)}
              >
                <Icon style={{ height: 16, width: 16 }} />
              </button>
            ))}
            <span style={railDivider} />
            {BOARD_INKS.map((colour) => (
              <button
                key={colour}
                type="button"
                aria-label={`Colour ${colour}`}
                aria-pressed={tool.mode === "pen" && tool.colour === colour}
                // picking a colour means drawing, so it puts the pen back in hand
                onClick={() => pickTool({ mode: "pen", colour })}
                style={{
                  height: 36,
                  width: 36,
                  padding: 0,
                  borderRadius: 999,
                  background: colour,
                  cursor: "pointer",
                  border:
                    tool.mode === "pen" && tool.colour === colour
                      ? "2px solid rgb(var(--color-ink))"
                      : "1px solid rgb(var(--color-divider))",
                }}
              />
            ))}
            <span style={railDivider} />
            <button
              type="button"
              aria-label="Clear the board"
              onClick={() => clearBoard.current?.()}
              style={actionStyle}
            >
              <Trash2 style={{ height: 15, width: 15 }} />
            </button>
            <button type="button" aria-label="Done" onClick={leaveDrawing} style={actionStyle}>
              <Check style={{ height: 15, width: 15 }} />
            </button>
          </div>
        )}

        {/* Colour wheel — mixes a shade outside the four presets */}
        {!simpleBoard && wheelOpen && showColours && !toolsHidden && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              padding: 14,
              borderRadius: 16,
              border: "1px solid rgb(var(--color-divider))",
              background: "rgb(var(--color-surface) / 0.94)",
              backdropFilter: "blur(10px)",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            }}
          >
            <ColourWheel
              value={activeColour}
              onChange={setActiveColour}
              size={isShort ? 132 : 176}
            />

            {recentColours.length > 0 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
                {recentColours.map((colour) => (
                  <button
                    key={colour}
                    type="button"
                    aria-label={`Reuse ${colour}`}
                    onClick={() => setActiveColour(colour)}
                    style={{
                      height: 24,
                      width: 24,
                      padding: 0,
                      borderRadius: 999,
                      background: colour,
                      cursor: "pointer",
                      border:
                        activeColour.toLowerCase() === colour.toLowerCase()
                          ? "2px solid rgb(var(--color-ink))"
                          : "1px solid rgb(var(--color-divider))",
                    }}
                  />
                ))}
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
              <code
                style={{
                  fontSize: 12,
                  color: "rgb(var(--color-muted))",
                  fontFamily: "ui-monospace, monospace",
                }}
              >
                {activeColour.toUpperCase()}
              </code>
              <button
                type="button"
                onClick={closeWheel}
                style={{ ...actionStyle, marginLeft: "auto" }}
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Send form: the second, deliberate press that actually sends */}
        {!simpleBoard && sendOpen && (
          <div
            style={{
              width: "100%",
              maxWidth: 380,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              padding: 14,
              borderRadius: 16,
              border: "1px solid rgb(var(--color-divider))",
              background: "rgb(var(--color-surface) / 0.94)",
              backdropFilter: "blur(10px)",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            }}
          >
            <p style={{ margin: 0, fontSize: 12, color: "rgb(var(--color-muted))", lineHeight: 1.5 }}>
              This emails the board to John as a PNG. Both fields are optional.
            </p>
            <input
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your name"
              maxLength={80}
              style={fieldStyle}
            />
            <textarea
              value={senderNote}
              onChange={(e) => setSenderNote(e.target.value)}
              placeholder="A note to go with it"
              maxLength={600}
              rows={3}
              style={{ ...fieldStyle, resize: "vertical", paddingTop: 10, height: "auto" }}
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" onClick={() => setSendOpen(false)} style={actionStyle}>
                Cancel
              </button>
              <button
                type="button"
                onClick={sendDrawing}
                disabled={sendStatus === "sending"}
                style={{
                  ...actionStyle,
                  background: "rgb(var(--color-ink))",
                  color: "rgb(var(--color-surface))",
                  borderColor: "rgb(var(--color-ink))",
                }}
              >
                {sendStatus === "sending" ? "Sending…" : "Send it"}
              </button>
            </div>
            {sendStatus === "error" && (
              <p style={{ margin: 0, fontSize: 12, color: "rgb(var(--color-clay))" }}>
                That didn't send. Have another go in a moment.
              </p>
            )}
          </div>
        )}

        {/* Note editor — appears against the note you just tapped */}
        {!simpleBoard && noteDraft !== null && (
          <div
            style={{
              ...toolRail,
              borderRadius: 14,
              gap: 8,
              width: "100%",
              maxWidth: 340,
              alignItems: "flex-end",
            }}
          >
            <textarea
              ref={noteField}
              value={noteDraft}
              onChange={(e) => {
                setNoteDraft(e.target.value);
                setNoteText.current?.(e.target.value);
              }}
              placeholder="Write on the note…"
              maxLength={NOTE_MAX_CHARS}
              rows={2}
              aria-label="Sticky note text"
              style={{
                ...fieldStyle,
                height: "auto",
                paddingTop: 8,
                paddingBottom: 8,
                resize: "none",
                lineHeight: 1.4,
              }}
            />
            <button
              type="button"
              aria-label="Remove this note"
              onClick={() => {
                deleteNote.current?.();
                setNoteDraft(null);
              }}
              style={{ ...actionStyle, flexShrink: 0, padding: "0 10px" }}
            >
              <Trash2 style={{ height: 15, width: 15 }} />
            </button>
            <button
              type="button"
              onClick={() => {
                deselectNote.current?.();
                setNoteDraft(null);
              }}
              style={{ ...actionStyle, flexShrink: 0 }}
            >
              Done
            </button>
          </div>
        )}

        {/*
          Tools: what the marker does, then what colour, then how thick. On
          touch the whole group folds away behind the chip at its head,
          leaving the actions — which are the ones you cannot do without,
          Done above all.
        */}
        {!simpleBoard && (
        <div style={{ ...toolRail, flexWrap: "wrap", justifyContent: "center" }}>
          {foldButton}
          {toolsHidden && <span style={railDivider} />}
          {!toolsHidden && ([
            ["pen", Pencil, "Pen"],
            ["eraser", Eraser, "Eraser"],
            ["note", StickyNote, "Sticky note"],
          ] as const).map(([mode, Icon, label]) => (
            <button
              key={mode}
              type="button"
              aria-label={label}
              aria-pressed={tool.mode === mode}
              onClick={() => pickTool({ mode: mode as BoardMode })}
              style={toolChip(tool.mode === mode, isTouch)}
            >
              <Icon style={{ height: 16, width: 16 }} />
            </button>
          ))}

          {/*
            On a phone the rail is the scarcest space in the room, so a group
            the current tool cannot use is dropped rather than dimmed. On
            desktop it stays dimmed, where holding the width steady is worth
            more than the room it costs.
          */}
          {!toolsHidden && (showColours || !iconOnly) && (
            <>
              <span style={railDivider} />
              {(tool.mode === "note" ? BOARD_NOTE_COLOURS : BOARD_INKS).map((colour) => {
                const active =
                  tool.mode === "note" ? tool.noteColour === colour : tool.colour === colour;
                return (
                  <button
                    key={colour}
                    type="button"
                    aria-label={`Colour ${colour}`}
                    aria-pressed={active}
                    onClick={() =>
                      pickTool(tool.mode === "note" ? { noteColour: colour } : { colour })
                    }
                    style={{
                      // a thumb needs more than the swatch itself, so the
                      // button is padded out around a smaller dot
                      height: isTouch ? 40 : 26,
                      width: isTouch ? 40 : 26,
                      padding: 0,
                      borderRadius: 999,
                      background: colour,
                      cursor: "pointer",
                      opacity: showColours ? 1 : 0.35,
                      border: active
                        ? "2px solid rgb(var(--color-ink))"
                        : "1px solid rgb(var(--color-divider))",
                      boxShadow: active ? "0 0 0 3px rgb(var(--color-ink) / 0.12)" : "none",
                    }}
                  />
                );
              })}
              {/*
                Opens the wheel. The ring is a hue sweep so it reads as
                "more colours", with the colour actually in use in the
                middle — otherwise a mixed shade has nothing showing it.
              */}
              <button
                type="button"
                aria-label="More colours"
                aria-expanded={wheelOpen}
                disabled={!showColours}
                onClick={() => (wheelOpen ? closeWheel() : setWheelOpen(true))}
                style={{
                  height: isTouch ? 40 : 26,
                  width: isTouch ? 40 : 26,
                  padding: 0,
                  borderRadius: 999,
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                  opacity: showColours ? 1 : 0.35,
                  background:
                    "conic-gradient(#e5484d, #e2a336, #e5c500, #46a758, #3aa9c9, #3e63dd, #8e4ec6, #e5484d)",
                  border: wheelOpen
                    ? "2px solid rgb(var(--color-ink))"
                    : "1px solid rgb(var(--color-divider))",
                }}
              >
                <span
                  style={{
                    height: isTouch ? 18 : 12,
                    width: isTouch ? 18 : 12,
                    borderRadius: 999,
                    background: activeColour,
                    border: "1.5px solid rgb(var(--color-surface))",
                  }}
                />
              </button>
            </>
          )}

          {!toolsHidden && (showNibs || !iconOnly) && (
            <>
              <span style={railDivider} />
              {BOARD_NIBS.map((width) => (
                <button
                  key={width}
                  type="button"
                  aria-label={`Nib ${width}`}
                  aria-pressed={tool.width === width}
                  onClick={() => pickTool({ width })}
                  disabled={!showNibs}
                  style={{
                    ...toolChip(tool.width === width, isTouch),
                    opacity: showNibs ? 1 : 0.35,
                  }}
                >
                  <span
                    style={{
                      display: "block",
                      borderRadius: 999,
                      background: "rgb(var(--color-ink))",
                      // the swatch reads as the nib it selects, scaled to fit
                      height: Math.max(3, width * 0.55),
                      width: Math.max(3, width * 0.55),
                    }}
                  />
                </button>
              ))}
            </>
          )}
          {oneRow && !toolsHidden && <span style={railDivider} />}
          {(oneRow || toolsHidden) && actionButtons}
        </div>
        )}

        {/* Actions. Sideways on a phone, or folded, they join the row above. */}
        {!simpleBoard && !oneRow && !toolsHidden && (
          <div style={{ ...toolRail, flexWrap: "wrap", justifyContent: "center" }}>
            {actionButtons}
          </div>
        )}
      </div>

      {clockNote && (
        <div
          role="status"
          style={{
            position: "absolute",
            top: "calc(76px + env(safe-area-inset-top))",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 35,
            maxWidth: "calc(100vw - 32px)",
            padding: "12px 18px",
            borderRadius: 14,
            border: "1px solid rgb(var(--color-divider))",
            background: "rgb(var(--color-surface) / 0.94)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            color: "rgb(var(--color-ink))",
            fontSize: 15,
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          The time and weather are accurate to Belfast!
        </div>
      )}

      {/* on the sofa: the one way up that doesn't need knowing a key or a gesture */}
      {seated === "sofa" && !overlaysHidden && (
        <button
          type="button"
          onClick={() => standUp.current?.()}
          style={{
            ...overlayButton,
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            bottom: "calc(116px + env(safe-area-inset-bottom))",
            zIndex: 30,
          }}
        >
          Stand up
          {!isTouch && <span style={{ color: "rgb(var(--color-muted))", fontSize: 12 }}>Esc</span>}
        </button>
      )}

      {football && !overlaysHidden && (
        <div
          role="region"
          aria-label="Football"
          style={{
            position: "absolute",
            top: "calc(68px + env(safe-area-inset-top))",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 30,
            width: "min(300px, calc(100vw - 24px))",
            padding: "12px 14px",
            borderRadius: 14,
            border: "1px solid rgb(var(--color-divider))",
            background: "rgb(var(--color-surface) / 0.9)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 30px rgba(0,0,0,0.22)",
            color: "rgb(var(--color-ink))",
            fontSize: 13,
          }}
        >
          <strong style={{ fontSize: 14 }}>Football</strong>
          {!hasKicked && (
            <p style={{ margin: "6px 0 0", color: "rgb(var(--color-muted))", fontSize: 12, lineHeight: 1.45 }}>
              Press and hold on the ball, then let go to kick it. The longer you hold, the harder the kick. Walk
              into it to dribble.
            </p>
          )}
          <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 4, fontSize: 12 }}>
            {[
              { done: ballGoals.switch, label: "Hit the light switch" },
              { done: ballGoals.ceiling, label: "Bounce it off the ceiling" },
              { done: ballGoals.sofa, label: "Land it on the sofa" },
              {
                done: ballGoals.books >= ballGoals.booksTotal,
                label: `Hit the books ${ballGoals.books}/${ballGoals.booksTotal}`,
              },
            ].map((goal) => (
              <li
                key={goal.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  color: goal.done ? "rgb(var(--color-ink))" : "rgb(var(--color-muted))",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: 15,
                    height: 15,
                    borderRadius: 999,
                    border: `1px solid ${goal.done ? "rgb(var(--color-ocean))" : "rgb(var(--color-divider))"}`,
                    background: goal.done ? "rgb(var(--color-ocean))" : "transparent",
                    color: "rgb(var(--color-surface))",
                    fontSize: 10,
                    lineHeight: 1,
                  }}
                >
                  {goal.done ? "✓" : ""}
                </span>
                <span>
                  <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                    {goal.done ? "Done: " : "To do: "}
                  </span>
                  {goal.label}
                </span>
              </li>
            ))}
          </ul>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          <button
            type="button"
            onClick={startKeepy}
            style={{
              minHeight: 32,
              padding: "0 12px",
              borderRadius: 999,
              border: "1px solid rgb(var(--color-ocean))",
              background: "rgb(var(--color-ocean))",
              color: "rgb(var(--color-surface))",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Keepy-uppies{keepyRun.best > 0 ? ` (best ${keepyRun.best})` : ""}
          </button>
          <button
            type="button"
            onClick={() => setFootball(false)}
            style={{
              minHeight: 32,
              padding: "0 12px",
              borderRadius: 999,
              border: "1px solid rgb(var(--color-divider))",
              background: "transparent",
              color: "rgb(var(--color-ink))",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Put it back on the shelf
          </button>
          </div>
        </div>
      )}

      {/*
        Keepy-uppies: everything else is out of the way. The count sits big at
        the top, the call ("Perfect", "Too early") flashes in the middle, and
        the room itself is the board.
      */}
      {football && keepy && (
        <div style={{ position: "absolute", inset: 0, zIndex: 30, pointerEvents: "none", color: "rgb(var(--color-ink))" }}>
          <div
            style={{
              position: "absolute",
              top: "calc(16px + env(safe-area-inset-top))",
              left: 0,
              right: 0,
              textAlign: "center",
              textShadow: "0 2px 14px rgba(0,0,0,0.45)",
            }}
          >
            <div
              aria-live="polite"
              style={{ fontSize: 56, fontWeight: 700, lineHeight: 1, fontVariantNumeric: "tabular-nums", color: "#fffdf8" }}
            >
              {keepyRun.count}
            </div>
            <div style={{ marginTop: 4, fontSize: 13, color: "#f2efe9" }}>Best {keepyRun.best}</div>
          </div>

          {!keepyRun.touched && !keepyRun.over && (
            <p
              style={{
                position: "absolute",
                left: "50%",
                bottom: "calc(96px + env(safe-area-inset-bottom))",
                transform: "translateX(-50%)",
                width: "min(90vw, 380px)",
                margin: 0,
                textAlign: "center",
                fontSize: 14,
                lineHeight: 1.5,
                color: "#fffdf8",
                textShadow: "0 2px 12px rgba(0,0,0,0.6)",
              }}
            >
              {isTouch ? "Tap anywhere" : "Click anywhere or press Space"} as the ball drops into the ring. Gold is
              perfect.
            </p>
          )}

          {keepyCall && !keepyRun.over && (
            <div
              key={keepyCall.at}
              style={{
                position: "absolute",
                top: "34%",
                left: "50%",
                transform: "translateX(-50%)",
                fontSize: 22,
                fontWeight: 700,
                color: keepyCall.text === "Perfect" ? "#f0c24b" : "#f2efe9",
                textShadow: "0 2px 14px rgba(0,0,0,0.5)",
                animation: "keepy-call 700ms ease-out forwards",
              }}
            >
              {keepyCall.text}
            </div>
          )}

          {keepyRun.over && (
            <div
              role="dialog"
              aria-label="Keepy-uppies result"
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                width: "min(300px, calc(100vw - 32px))",
                padding: "20px 20px 16px",
                borderRadius: 16,
                border: "1px solid rgb(var(--color-divider))",
                background: "rgb(var(--color-surface) / 0.94)",
                backdropFilter: "blur(10px)",
                boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
                textAlign: "center",
                pointerEvents: "auto",
              }}
            >
              <div style={{ fontSize: 13, color: "rgb(var(--color-muted))" }}>Dropped it</div>
              <div style={{ fontSize: 40, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
                {keepyRun.count}
              </div>
              <div style={{ fontSize: 13, color: "rgb(var(--color-muted))" }}>
                {keepyRun.count > 0 && keepyRun.count >= keepyRun.best ? "A new best!" : `Best ${keepyRun.best}`}
              </div>
              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  onClick={startKeepy}
                  style={{
                    ...overlayButton,
                    background: "rgb(var(--color-ocean))",
                    color: "rgb(var(--color-surface))",
                    border: "1px solid rgb(var(--color-ocean))",
                  }}
                >
                  Go again
                </button>
                <button type="button" onClick={stopKeepy} style={overlayButton}>
                  Done
                </button>
              </div>
            </div>
          )}

          {!keepyRun.over && (
            <button
              type="button"
              onClick={stopKeepy}
              // a press here is leaving, not a touch: it must not reach the room underneath
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                ...overlayButton,
                position: "absolute",
                top: "calc(14px + env(safe-area-inset-top))",
                right: "calc(14px + env(safe-area-inset-right))",
                pointerEvents: "auto",
              }}
            >
              Done{!isTouch && <span style={{ color: "rgb(var(--color-muted))", fontSize: 12 }}>Esc</span>}
            </button>
          )}
        </div>
      )}

      <LaptopTerminal
        open={terminalOpen}
        onClose={closeTerminal}
        onSite={goToSite}
        onLights={flickLights}
        onSit={sitFromTerminal}
      />

      <ExplorePanel
        item={selected}
        onClose={() => setSelectedId(null)}
        // behind a flag: without it the football is only its project panel
        onPlay={features.football ? startFootball : undefined}
      />
      <ExploreCredits open={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </div>

    {/*
      Transition cover: sits above both the room and the scrapbook overlay
      (whichever is currently underneath), so stepping away from the laptop
      or the pinboard and coming back both read as one continuous move.
      Heading for the laptop it glows like a screen waking up; heading for
      the scrapbook it is a plain dissolve into its own ground, so it fades
      up in place over the room rather than arriving after a flash — and the
      same cover plays in reverse over the scrapbook on the way back.
    */}
    <div
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        pointerEvents: "none",
        background:
          (leaving || photosOpen) && exitTo === "photos"
            ? "var(--background)"
            : "radial-gradient(circle at 50% 52%, #f6f4ee 0%, #d9d5cb 45%, #14120d 100%)",
        opacity: leaving || arriving ? 1 : 0,
        transition: leaving ? "opacity 620ms ease-in 180ms" : "opacity 900ms ease-out",
      }}
    />

    {/*
      The scrapbook mounts as a normal, document-scrolling sibling rather
      than inside the fixed/overflow-hidden room container above, so the
      page can actually scroll — it just sits on top of the (still-mounted,
      paused-looking) room, and "Back to room" reverses the same fade
      instead of a route change.
    */}
    {photosOpen && (
      <div style={{ position: "relative", zIndex: 60, minHeight: "100vh", background: "var(--background)" }}>
        <button
          type="button"
          onClick={closePhotos}
          style={{
            ...overlayButton,
            position: "fixed",
            top: "calc(14px + env(safe-area-inset-top))",
            left: "calc(14px + env(safe-area-inset-left))",
            zIndex: 70,
          }}
        >
          <ArrowLeft style={{ height: 15, width: 15 }} />
          Back to room
        </button>
        <PhotoScrapbook />
      </div>
    )}
    </>
  );
}
