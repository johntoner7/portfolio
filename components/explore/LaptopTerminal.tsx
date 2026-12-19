"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { X } from "lucide-react";
import { siteData } from "@/lib/data";

/*
 * The laptop on the desk, opened as a small shell. Everything it prints comes
 * from lib/data.ts, the same as the homepage, so the two never disagree. It is
 * for people who like to poke around: the suggestions under the prompt mean
 * nobody has to know a command to get something out of it.
 */

type Line =
  | { kind: "in"; text: string }
  | { kind: "out"; text: string; tone?: "muted" | "accent" | "error" }
  | { kind: "link"; text: string; href: string };

const { about, projects, contact, hero, identity } = siteData;

const FILES = ["about.txt", "skills.txt", "contact.txt", "projects/"];
const COMMANDS = [
  "help",
  "ls",
  "cat",
  "whoami",
  "projects",
  "open",
  "skills",
  "contact",
  "lights",
  "sit",
  "site",
  "clear",
  "exit",
];

const HELP: [string, string][] = [
  ["whoami", "who owns this laptop"],
  ["ls", "list the files here"],
  ["cat <file>", "print a file, e.g. cat about.txt"],
  ["projects", "the tools I have built"],
  ["open <n>", "open project n's live site"],
  ["skills", "languages, frameworks and tools"],
  ["contact", "how to reach me"],
  ["lights", "flick the room's lights"],
  ["sit", "go and sit on the sofa"],
  ["site", "back to the main site"],
  ["clear", "clear the screen"],
  ["exit", "close the laptop"],
];

const START_SUGGESTIONS = ["help", "whoami", "projects", "cat about.txt"];

const PALETTE = {
  ground: "rgba(17, 16, 13, 0.95)",
  ink: "#e8e2d4",
  muted: "#a39c8e",
  accent: "#a8c46a",
  error: "#e39a7c",
  rule: "rgba(232, 226, 212, 0.14)",
};

const MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

export function LaptopTerminal({
  open,
  onClose,
  onSite,
  onLights,
  onSit,
}: {
  open: boolean;
  onClose: () => void;
  onSite: () => void;
  onLights: () => void;
  onSit: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]);
  const [value, setValue] = useState("");
  const [suggestions, setSuggestions] = useState(START_SUGGESTIONS);
  const history = useRef<string[]>([]);
  const historyAt = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches, []);

  // each time the lid opens, the session starts fresh with the hint up top
  useEffect(() => {
    if (!open) return;
    setLines([
      { kind: "out", text: `${identity.name.toLowerCase().replace(" ", "")}@laptop`, tone: "accent" },
      { kind: "out", text: "Type help to see what this can do, or tap a suggestion below.", tone: "muted" },
    ]);
    setSuggestions(START_SUGGESTIONS);
    setValue("");
    // on a phone, focusing would throw the keyboard up over the room before
    // anyone has asked for it; the suggestions are there to tap instead
    if (!touch) {
      window.requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
    }
  }, [open, touch]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // keep the newest output in view
  useEffect(() => {
    const el = screen.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const out = (text: string, tone?: "muted" | "accent" | "error"): Line => ({ kind: "out", text, tone });

  const projectList = (): Line[] => [
    ...projects.flatMap((p, i) => [out(`${i + 1}  ${p.title}`, "accent"), out(`   ${p.hook}`)]),
    out("open 1, open 2 or open 3 opens one.", "muted"),
  ];

  /** Runs one command line; returns what it prints, and what to suggest next. */
  const evaluate = (raw: string): { print: Line[]; next: string[] } => {
    const [command = "", ...args] = raw.trim().split(/\s+/);
    const arg = args.join(" ");
    switch (command.toLowerCase()) {
      case "":
        return { print: [], next: suggestions };
      case "help":
        return {
          print: HELP.map(([name, what]) => out(`${name.padEnd(12)} ${what}`)),
          next: ["ls", "projects", "skills", "sit"],
        };
      case "ls":
        if (arg.replace(/\/$/, "") === "projects") return { print: projectList(), next: ["open 1", "open 2", "open 3"] };
        return { print: [out(FILES.join("   "))], next: ["cat about.txt", "ls projects", "cat contact.txt"] };
      case "cat":
        return cat(arg);
      case "whoami":
        return { print: [out(identity.name, "accent"), out(hero.copy)], next: ["cat about.txt", "projects"] };
      case "projects":
        return { print: projectList(), next: ["open 1", "open 2", "open 3"] };
      case "open": {
        const n = Number(arg);
        const project = Number.isInteger(n) ? projects[n - 1] : undefined;
        const live = project?.links.find((l) => l.label === "Live site");
        if (!project || !live) {
          return { print: [out("open needs a project number: open 1, open 2 or open 3.", "error")], next: ["projects"] };
        }
        window.open(live.href, "_blank", "noopener,noreferrer");
        return {
          print: [out(`Opening ${project.title} in a new tab.`), { kind: "link", text: live.href, href: live.href }],
          next: ["projects", "contact"],
        };
      }
      case "skills":
        return cat("skills.txt");
      case "contact":
        return cat("contact.txt");
      case "lights":
        onLights();
        return { print: [out("Click.", "muted")], next: ["sit", "help"] };
      case "sit":
        onSit();
        return { print: [], next: suggestions };
      case "site":
      case "cd":
        if (command === "cd" && arg && arg !== "~" && arg !== "/") {
          return { print: [out("No folders to wander into. Try ls projects instead.", "muted")], next: ["ls projects"] };
        }
        onSite();
        return { print: [out("Back to the main site...", "muted")], next: [] };
      case "clear":
        return { print: [], next: START_SUGGESTIONS };
      case "exit":
        onClose();
        return { print: [], next: START_SUGGESTIONS };
      case "sudo":
        return { print: [out("Nice try. This is my laptop.", "error")], next: ["help"] };
      case "coffee":
        return { print: [out("The mug next to the laptop is already full.", "muted")], next: ["help"] };
      default:
        return {
          print: [out(`command not found: ${command}. Type help to see the commands.`, "error")],
          next: ["help"],
        };
    }
  };

  const cat = (file: string): { print: Line[]; next: string[] } => {
    switch (file.toLowerCase()) {
      case "about.txt":
        return { print: about.body.map((p) => out(p.replace(/\s+/g, " "))), next: ["skills", "projects"] };
      case "skills.txt":
        return {
          print: about.skills.flatMap((group) => [out(group.title, "accent"), out(`   ${group.items.join(", ")}`)]),
          next: ["projects", "contact"],
        };
      case "contact.txt":
        return {
          print: [
            out(contact.copy),
            { kind: "link", text: contact.email, href: `mailto:${contact.email}` },
            { kind: "link", text: contact.github, href: contact.github },
            { kind: "link", text: contact.linkedin, href: contact.linkedin },
          ],
          next: ["projects", "site"],
        };
      case "projects":
      case "projects/":
        return { print: [out("projects/ is a folder. Try ls projects.", "muted")], next: ["ls projects"] };
      case "":
        return { print: [out("cat needs a file name, e.g. cat about.txt", "error")], next: ["ls"] };
      default:
        return { print: [out(`cat: ${file}: no such file. Type ls to see the files.`, "error")], next: ["ls"] };
    }
  };

  const run = (raw: string) => {
    const typed = raw.trim();
    if (typed) {
      history.current.push(typed);
      historyAt.current = history.current.length;
    }
    const { print, next } = evaluate(typed);
    const cleared = typed.toLowerCase() === "clear";
    setLines((current) => (cleared ? [] : [...current, { kind: "in", text: typed }, ...print]));
    setSuggestions(next.length ? next : START_SUGGESTIONS);
    setValue("");
  };

  /** Tab finishes a command, or a file name after cat. */
  const complete = () => {
    const parts = value.split(" ");
    const pool = parts.length > 1 ? (parts[0] === "ls" ? ["projects"] : FILES) : COMMANDS;
    const word = parts[parts.length - 1];
    const matches = pool.filter((option) => option.startsWith(word));
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0];
      setValue(parts.join(" ") + (parts.length === 1 ? " " : ""));
    } else if (matches.length > 1) {
      setLines((current) => [...current, out(matches.join("   "), "muted")]);
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      run(value);
    } else if (e.key === "Tab") {
      e.preventDefault();
      complete();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const past = history.current;
      if (!past.length) return;
      historyAt.current = Math.min(
        past.length,
        Math.max(0, historyAt.current + (e.key === "ArrowUp" ? -1 : 1)),
      );
      setValue(past[historyAt.current] ?? "");
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Laptop terminal"
      style={{
        position: "absolute",
        left: "50%",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        transform: "translateX(-50%)",
        zIndex: 40,
        width: "min(680px, calc(100vw - 24px))",
        height: "min(56vh, 440px)",
        display: "flex",
        flexDirection: "column",
        borderRadius: 14,
        border: `1px solid ${PALETTE.rule}`,
        background: PALETTE.ground,
        boxShadow: "0 18px 50px rgba(0, 0, 0, 0.45)",
        color: PALETTE.ink,
        fontFamily: MONO,
        fontSize: 13,
        lineHeight: 1.55,
        // the room turns selection off; output here is worth copying
        userSelect: "text",
        WebkitUserSelect: "text",
      }}
      // a click anywhere on the screen goes back to the prompt, as in a real terminal
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button") || window.getSelection()?.toString()) return;
        input.current?.focus({ preventScroll: true });
      }}
    >
      {/* title bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 8px 8px 14px",
          borderBottom: `1px solid ${PALETTE.rule}`,
          color: PALETTE.muted,
          fontSize: 12,
        }}
      >
        <span>terminal</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the laptop"
          style={{
            display: "grid",
            placeItems: "center",
            width: 32,
            height: 32,
            borderRadius: 8,
            border: "none",
            background: "transparent",
            color: PALETTE.muted,
            cursor: "pointer",
          }}
        >
          <X style={{ width: 16, height: 16 }} />
        </button>
      </div>

      <div ref={screen} aria-live="polite" style={{ flex: 1, overflowY: "auto", padding: "12px 14px 4px" }}>
        {lines.map((line, i) => {
          if (line.kind === "in") {
            return (
              <div key={i} style={{ marginTop: 8 }}>
                <span style={{ color: PALETTE.accent }}>$ </span>
                {line.text}
              </div>
            );
          }
          if (line.kind === "link") {
            return (
              <div key={i}>
                <a
                  href={line.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: PALETTE.accent, textUnderlineOffset: 3 }}
                >
                  {line.text}
                </a>
              </div>
            );
          }
          const colour =
            line.tone === "muted"
              ? PALETTE.muted
              : line.tone === "accent"
                ? PALETTE.accent
                : line.tone === "error"
                  ? PALETTE.error
                  : PALETTE.ink;
          return (
            <div key={i} style={{ color: colour, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {line.text}
            </div>
          );
        })}

        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <span aria-hidden style={{ color: PALETTE.accent }}>
            $
          </span>
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            Command
          </span>
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            style={{
              flex: 1,
              minWidth: 0,
              border: "none",
              outline: "none",
              background: "transparent",
              color: PALETTE.ink,
              caretColor: PALETTE.accent,
              fontFamily: MONO,
              // on a phone, 16px stops iOS zooming the page when the field takes focus
              fontSize: touch ? 16 : 13,
              padding: "4px 0",
            }}
          />
        </label>
      </div>

      {/* the hints: a few likely next commands, one tap each */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
          padding: "8px 12px 12px",
          borderTop: `1px solid ${PALETTE.rule}`,
        }}
      >
        <span style={{ color: PALETTE.muted, fontSize: 12, marginRight: 2 }}>Try</span>
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => {
              run(suggestion);
              input.current?.focus({ preventScroll: true });
            }}
            style={{
              minHeight: 32,
              padding: "0 10px",
              borderRadius: 8,
              border: `1px solid ${PALETTE.rule}`,
              background: "rgba(232, 226, 212, 0.06)",
              color: PALETTE.ink,
              fontFamily: MONO,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
