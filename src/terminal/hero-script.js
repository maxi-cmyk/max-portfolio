// The commands of the hero console. Pure: no DOM. A result has the same shape the
// terminal runner already prints ({ kind, output, links?, navTarget? }), plus
// `led` for text sent to the desk's LED matrix, `exit` to shrink the console,
// and `toggle` for motion/sound settings. Everything printed comes from the
// data files; an unknown name is an error, never a guess.
import { allProjects, focusCategories } from "../data/projects.js";
import { desktopIcons } from "../data/icons.js";
import { focusTechnologyGroups } from "../data/focus-tools.js";
import { foundFlags, FLAGS } from "../data/flags.js";
import { getAutocompleteCandidates } from "./autocomplete.js";
import { resolveCommand } from "./commands/index.js";
import { contactCommand } from "./commands/contact.js";

export const LED_MAX = 40;
// What the 5x7 matrix font can draw (led-matrix.js).
export const LED_CHARS = /^[A-Z0-9 ,.!?:'\-]+$/;

const WHOAMI =
  "Max Leong\nSMU CS student · low-level logic, hardware, cybersecurity & applied AI";

// Where each name goes. Keys are what a visitor might type.
const SCENES = {
  work: { hash: "#work", name: "Selected work" },
  projects: { hash: "#work", name: "Selected work" },
  skills: { hash: "#skills", name: "Skills" },
  certs: { hash: "#certificates", name: "Credentials" },
  certificates: { hash: "#certificates", name: "Credentials" },
  credentials: { hash: "#certificates", name: "Credentials" },
  terminal: { hash: "#terminal", name: "Terminal" },
};

const ENV_VARS = {
  USER: "visitor",
  HOST: "max",
  HOSTNAME: "portfolio",
  HOME: "/home/max",
  SHELL: "/bin/zsh",
  EDITOR: "vim",
  TERM: "xterm-256color",
  LANG: "en_SG.UTF-8",
  PATH: "/usr/local/bin:/usr/bin:/bin",
};

const open = ({ hash, name }) => ({
  kind: "nav",
  output: `Opening ${name}…`,
  navTarget: hash,
});

const findProject = (word) =>
  allProjects.find(
    (p) => p.slug === word || p.name.toLowerCase() === word.toLowerCase(),
  );

const HELP = `Commands:
  about                 Who I am, in two lines
  whoami                Name and role
  ls [flags] [path]     List desktop, work, focus, or dotfiles (-a, -l)
  projects              Open Selected work
  skills                Open Skills
  contact               Email, GitHub and LinkedIn
  resume                Download the PDF
  cat <project>         Read a project summary or file
  open <name>           Open a window, or a project (e.g. open timing-attack-lab)
  led <text>            Write on the LED matrix lying on the desk
  clear                 Clear this screen

  flags                 6 flags are hidden on this site. Find them.
  hint [n]              A nudge on flag n. Ask again for a stronger one.
  submit flag{...}      Check a flag you found

Type help --all for shell & recon commands, or man <cmd>.`;

const HELP_ALL = `${HELP}

Shell & utilities:
  pwd                   Print working directory
  cd <target>           Navigate to a window, focus, or home
  tree                  Show desktop and project tree
  grep / find <term>    Search projects and skills
  echo <text>           Print text (expands $USER, $HOME, ...)
  env / printenv        Show environment variables
  history               Show commands run this session
  date / uptime         Local Singapore time and system uptime
  which / type <cmd>    Locate a command or alias
  base64 [-d] <str>     Encode or decode base64
  neofetch              System and profile overview
  motion [on|off]       Pause or resume animations
  sound [on|off]        Toggle retro buzzer sound
  exit / quit           Close the expanded console

Recon & network:
  id / groups / uname   User identity and PandaOS info
  ps / netstat / ss     Running processes and listening ports
  ping / ssh <host>     Reachability checks on this host
  nmap / nc / curl      Network recon and local HTTP fetch`;

const COMMAND_HELP = {
  about: "about — short introduction to Max Leong.",
  whoami: "whoami — print name and role.",
  ls: "ls [-a] [-l] [-1] [path] — list desktop items, work, focus, or .well-known.",
  cd: "cd [work|skills|credentials|contact|focus/<cat>|~|..] — open a window or return home.",
  pwd: "pwd — print the current working directory (/home/max).",
  cat: "cat <project|file> — print a project summary, resume, .bashrc, or local file.",
  open: "open <window|project|github|linkedin|email|resume> — open an item.",
  led: `led <text> — scroll up to ${LED_MAX} characters on the desk LED matrix.`,
  grep: "grep <term> — search projects and skills for a keyword.",
  find: "find <term> — search projects and skills for a keyword.",
  tree: "tree — display the desktop and Selected work as a tree.",
  echo: "echo <text> — print text, expanding $USER, $HOME, $HOST, $SHELL, $PATH.",
  env: "env [VAR] — print environment variables.",
  history: "history — list commands entered in this console session.",
  date: "date — show current Singapore time (SGT).",
  uptime: "uptime — show simulated PandaOS uptime.",
  which: "which <cmd> — show how a command or alias is resolved.",
  base64: "base64 [-d] <string> — encode or decode base64 text.",
  neofetch: "neofetch — print PandaOS system and profile summary.",
  motion: "motion [on|off|toggle] — resume, pause, or toggle animations.",
  sound: "sound [on|off|toggle] — enable, mute, or toggle retro buzzer sound.",
  exit: "exit — close the expanded terminal window.",
  clear: "clear (aliases: cls, reset) — clear terminal output.",
  flags: "flags — list the 6 hidden flags and your progress.",
  hint: "hint [1-6] — show the next hint for a flag.",
  submit: "submit flag{...} — verify a flag you found.",
  nmap: "nmap [flags] <host> — scan ports on this host (e.g. nmap max).",
  nc: "nc [flags] <host> <port> — connect to a TCP port on this host.",
  curl: "curl [flags] <path> — fetch a local path (e.g. curl /robots.txt).",
  ping: "ping <host> — send ICMP echo probes to this host.",
  ssh: "ssh <host> — attempt an SSH connection.",
  ps: "ps [aux] — list running PandaOS processes.",
  netstat: "netstat / ss — show listening TCP ports.",
  uname: "uname [-a|-s|-r|-m|-n|-o|-v] — print PandaOS kernel info.",
  max: `MAX(1)                     PandaOS Manual                     MAX(1)

NAME
  max — SMU CS student (hardware, low-level logic, security, applied AI)

SYNOPSIS
  max [--hardware] [--security] [--applied-ai] [--coffee]

DESCRIPTION
  Builds ESP32 DSP visualizers, timing-attack labs, packet sniffers,
  and applied AI prototypes. Based in Singapore.

SEE ALSO
  about(1), projects(1), skills(1), contact(1), flags(1)`,
};

// The easter egg hunt & network recon (terminal/hunt.js, loaded lazily).
const HUNT =
  /^(flags|submit( .*)?|hints?( .*)?|alias|id|uname( .*)?|nmap( .*)?|nc( .*)?|telnet( .*)?|login( .*)?|ping( .*)?|ssh( .*)?|ps( .*)?|netstat( .*)?|ss( .*)?|curl( .*)?|wget( .*)?|cat (\/etc\/(passwd|shadow)|\/?robots\.txt|\/?\.well-known\/security\.txt))$/;

const READ_ONLY_CMDS = new Set([
  "mkdir",
  "touch",
  "chmod",
  "chown",
  "mv",
  "cp",
  "rmdir",
]);

const EDITORS = new Set(["vim", "vi", "nano", "emacs"]);

const BUILTINS = new Set([
  "about",
  "whoami",
  "ls",
  "cd",
  "pwd",
  "cat",
  "open",
  "led",
  "help",
  "man",
  "clear",
  "cls",
  "reset",
  "projects",
  "work",
  "skills",
  "stack",
  "tech",
  "matrix",
  "certs",
  "certificates",
  "credentials",
  "contact",
  "resume",
  "cv",
  "echo",
  "env",
  "printenv",
  "history",
  "date",
  "uptime",
  "which",
  "type",
  "tree",
  "grep",
  "find",
  "groups",
  "hostname",
  "base64",
  "neofetch",
  "fastfetch",
  "motion",
  "sound",
  "exit",
  "quit",
  "logout",
]);

const BINARIES = new Set([
  "nmap",
  "nc",
  "telnet",
  "curl",
  "wget",
  "ping",
  "ssh",
  "ps",
  "netstat",
  "ss",
  "id",
  "uname",
  "login",
  "sudo",
  "vim",
  "nano",
  "base64",
]);

const ALIASES = {
  ll: "ls -l",
  please: "sudo",
  panda: "th*********ip",
};

function handleLs(args) {
  let showAll = false;
  let longFmt = false;
  let onePerLine = false;
  const targets = [];

  for (const token of args) {
    if (token.startsWith("-") && token.length > 1) {
      for (const ch of token.slice(1)) {
        if (ch === "a") showAll = true;
        else if (ch === "l") longFmt = true;
        else if (ch === "1") onePerLine = true;
        else if (ch === "h" || ch === "F") {
          // Accepted formatting flags.
        } else {
          return {
            kind: "error",
            output: `ls: invalid option -- '${ch}'\nTry ls -a, ls -l, or ls -la.`,
          };
        }
      }
    } else {
      targets.push(token);
    }
  }

  const target = (targets[0] ?? ".").replace(/^\.\//, "").replace(/\/+$/, "");

  if (target === "focus") return resolveCommand("ls focus");
  if (target.startsWith("focus/")) return resolveCommand(`ls ${target}`);

  const formatEntries = (entries) => {
    if (longFmt) {
      return [
        `total ${entries.length}`,
        ...entries.map(
          (e) =>
            `${e.dir ? "drwxr-xr-x" : "-rw-r--r--"}  1 max  staff  ${String(e.size).padStart(5)}  Nov 29  ${e.name}${e.dir ? "/" : ""}`,
        ),
      ].join("\n");
    }
    if (onePerLine) return entries.map((e) => e.name).join("\n");
    return entries.map((e) => e.name).join("  ");
  };

  if (
    target === "" ||
    target === "." ||
    target === "~" ||
    target === "/" ||
    target === "/home/max"
  ) {
    const entries = [];
    if (showAll) {
      entries.push(
        { name: ".", dir: true, size: 512 },
        { name: "..", dir: true, size: 512 },
        { name: ".bashrc", dir: false, size: 184 },
        { name: ".well-known", dir: true, size: 64 },
      );
    }
    for (const item of desktopIcons) {
      const name = item.label.toLowerCase().replace(/ /g, "-");
      entries.push({
        name,
        dir: item.key !== "resume" && item.key !== "terminal",
        size: item.key === "resume" ? 84210 : 256,
      });
    }
    if (showAll) {
      entries.push({ name: "robots.txt", dir: false, size: 42 });
    }
    return { kind: "help", output: formatEntries(entries) };
  }

  if (target === "work" || target === "projects") {
    const entries = allProjects.map((p) => ({
      name: p.slug,
      dir: false,
      size: 1024 + p.description.length * 4,
    }));
    return { kind: "help", output: formatEntries(entries) };
  }

  if (target === "skills") {
    const entries = focusTechnologyGroups.map((g) => ({
      name: g.id,
      dir: false,
      size: 512,
    }));
    return { kind: "help", output: formatEntries(entries) };
  }

  if (target === ".well-known" || target === "/.well-known") {
    return {
      kind: "help",
      output: formatEntries([
        { name: "security.txt", dir: false, size: 320 },
      ]),
    };
  }

  if (target === "/etc" || target === "etc") {
    return {
      kind: "help",
      output: formatEntries([
        { name: "hosts", dir: false, size: 128 },
        { name: "passwd", dir: false, size: 204 },
        { name: "shadow", dir: false, size: 0 },
      ]),
    };
  }

  return {
    kind: "error",
    output: `ls: cannot access '${targets[0]}': No such file or directory`,
  };
}

function handleCd(arg) {
  const target = (arg ?? "").trim().replace(/^\.\//, "").replace(/\/+$/, "");

  if (
    !target ||
    target === "~" ||
    target === "." ||
    target === ".." ||
    target === "/" ||
    target === "-" ||
    target === "/home/max" ||
    target === "home"
  ) {
    return {
      kind: "nav",
      output: "Returning to /home/max…",
      navTarget: "#home",
    };
  }

  if (target === "focus" || target.startsWith("focus/")) {
    return resolveCommand(`cd ${target}`);
  }
  if (Object.hasOwn(SCENES, target)) return open(SCENES[target]);
  if (target === "contact") return open({ hash: "#contact", name: "Contact" });

  const project = findProject(target);
  if (project) {
    return {
      kind: "nav",
      output: `Opening ${project.name}…`,
      navTarget: `#work/${project.slug}`,
    };
  }

  return {
    kind: "error",
    output: `cd: no such directory: ${arg}\nTry cd work, cd skills, cd focus/applied-ai, or cd ~.`,
  };
}

function handleEcho(rawArg) {
  let text = rawArg.trim();
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'"))
  ) {
    text = text.slice(1, -1);
  }
  const expanded = text.replace(/\$([A-Z_?]+)/g, (match, name) => {
    if (name === "?") return "0";
    return Object.hasOwn(ENV_VARS, name) ? ENV_VARS[name] : "";
  });
  return { kind: "about", output: expanded };
}

function handleSearch(term) {
  const q = term.trim().toLowerCase();
  if (!q) {
    return {
      kind: "error",
      output: "usage: grep <term>   e.g. grep esp32  or  find python",
    };
  }
  const matchedProjects = allProjects.filter((p) => {
    const haystack = [
      p.name,
      p.slug,
      p.meta,
      p.hook,
      p.description,
      ...(p.tags ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
  const matchedSkills = focusTechnologyGroups.flatMap((g) =>
    [...g.languages, ...g.tools]
      .filter((item) => item.toLowerCase().includes(q))
      .map((item) => `${g.title}: ${item}`),
  );

  if (!matchedProjects.length && !matchedSkills.length) {
    return { kind: "help", output: `No matches for "${term.trim()}".` };
  }

  const lines = [];
  if (matchedProjects.length) {
    lines.push("Projects:");
    for (const p of matchedProjects) {
      lines.push(`  ${p.slug.padEnd(22)} ${p.meta}`);
    }
  }
  if (matchedSkills.length) {
    if (lines.length) lines.push("");
    lines.push("Skills:");
    for (const s of matchedSkills) lines.push(`  ${s}`);
  }
  if (matchedProjects.length) {
    lines.push("", `Tip: open ${matchedProjects[0].slug}`);
  }
  return { kind: "help", output: lines.join("\n") };
}

function handleTree() {
  const lines = [
    "/home/max",
    "├── work/",
    ...allProjects.map(
      (p, i) =>
        `│   ${i === allProjects.length - 1 ? "└──" : "├──"} ${p.slug}`,
    ),
    "├── focus/",
    ...Object.keys(focusCategories).map(
      (k, i, arr) => `│   ${i === arr.length - 1 ? "└──" : "├──"} ${k}`,
    ),
    "├── skills/",
    "├── credentials/",
    "├── contact/",
    "├── terminal",
    "└── resume.pdf",
  ];
  return { kind: "help", output: lines.join("\n") };
}

function handleBase64(rest) {
  const decode = rest[0] === "-d" || rest[0] === "--decode";
  const payload = (decode ? rest.slice(1) : rest).join(" ").trim();
  if (!payload) {
    return {
      kind: "error",
      output: "usage: base64 [-d] <string>",
    };
  }
  if (decode) {
    try {
      return { kind: "about", output: atob(payload) };
    } catch {
      return { kind: "error", output: "base64: invalid input" };
    }
  }
  try {
    return { kind: "about", output: btoa(payload) };
  } catch {
    return { kind: "error", output: "base64: input must be ASCII text" };
  }
}

function handleNeofetch() {
  const found = foundFlags().length;
  const output = `   ʕ•ᴥ•ʔ        max@portfolio
  /|   |\\       -------------------------
 (_|   |_)      OS: PandaOS 1.3.37 (System 7)
                Host: nfc-portfolio-card
                School: SMU Computer Science
                Focus: Hardware · Security · Applied AI
                Shell: /bin/zsh
                Projects: ${allProjects.length} selected
                Flags: ${found} of ${FLAGS.length} captured`;
  return { kind: "about", output };
}

function handleToggle(target, arg) {
  const normalized = (arg ?? "").trim().toLowerCase();
  let value = "toggle";
  if (["on", "resume", "play", "unmute", "1", "true"].includes(normalized)) {
    value = "on";
  } else if (["off", "pause", "mute", "0", "false"].includes(normalized)) {
    value = "off";
  } else if (normalized && normalized !== "toggle") {
    return {
      kind: "error",
      output: `usage: ${target} [on|off|toggle]`,
    };
  }
  const verb =
    value === "toggle"
      ? `Toggling ${target}…`
      : target === "motion"
        ? value === "on"
          ? "Animations resumed."
          : "Animations paused."
        : value === "on"
          ? "Sound enabled."
          : "Sound muted.";
  return { kind: "toggle", target, value, output: verb };
}

export function heroCommand(raw, context = {}) {
  const command = raw.trim().replace(/\s+/g, " ");
  const lower = command.toLowerCase();
  const parts = command ? command.split(" ") : [];
  const lowerParts = lower ? lower.split(" ") : [];
  const head = lowerParts[0] ?? "";
  const rest = parts.slice(1);
  const lowerRest = lowerParts.slice(1);

  if (lower === "help" || lower === "?") return { kind: "help", output: HELP };
  if (lower === "help --all" || lower === "help -a" || lower === "help all") {
    return { kind: "help", output: HELP_ALL };
  }
  if (
    (head === "help" || head === "man") &&
    lowerRest.length === 1 &&
    Object.hasOwn(COMMAND_HELP, lowerRest[0])
  ) {
    return { kind: "help", output: COMMAND_HELP[lowerRest[0]] };
  }
  if (
    lowerRest.length === 1 &&
    (lowerRest[0] === "--help" || lowerRest[0] === "-h") &&
    Object.hasOwn(COMMAND_HELP, head)
  ) {
    return { kind: "help", output: COMMAND_HELP[head] };
  }
  if (head === "man") {
    const topic = lowerRest[0];
    return {
      kind: "error",
      output: topic
        ? `No manual entry for ${topic}`
        : "What manual page do you want? Try man max or man ls.",
    };
  }

  if (HUNT.test(lower)) return { kind: "hunt", output: "", command };

  // Aliases listed by `alias`.
  if (lower === "please" || lower.startsWith("please ")) {
    return resolveCommand(`sudo ${command.slice(6).trim()}`);
  }
  if (head === "ll") return handleLs(["-l", ...rest]);
  if (head === "ls") return handleLs(rest);
  if (head === "cd") return handleCd(rest.join(" "));

  if (lower === "whoami") return { kind: "about", output: WHOAMI };
  if (lower === "pwd") return { kind: "about", output: ENV_VARS.HOME };
  if (lower === "hostname") return { kind: "about", output: ENV_VARS.HOSTNAME };
  if (lower === "groups") return { kind: "about", output: "visitor curious" };
  if (lower === "tree") return handleTree();
  if (lower === "neofetch" || lower === "fastfetch") return handleNeofetch();
  if (lower === "exit" || lower === "quit" || lower === "logout") {
    return { kind: "exit", output: "Closing console…" };
  }

  if (head === "echo") return handleEcho(command.slice(4));
  if (head === "env" || head === "printenv") {
    if (rest[0]) {
      const key = rest[0].toUpperCase();
      return Object.hasOwn(ENV_VARS, key)
        ? { kind: "about", output: ENV_VARS[key] }
        : { kind: "error", output: `${head}: ${rest[0]}: not set` };
    }
    return {
      kind: "about",
      output: Object.entries(ENV_VARS)
        .map(([k, v]) => `${k}=${v}`)
        .join("\n"),
    };
  }

  if (lower === "history") {
    const entries = context.history ?? [];
    if (!entries.length) {
      return { kind: "about", output: "No commands in history yet." };
    }
    return {
      kind: "about",
      output: entries
        .map((entry, i) => `${String(i + 1).padStart(4)}  ${entry}`)
        .join("\n"),
    };
  }

  if (lower === "date") {
    const formatted = new Intl.DateTimeFormat("en-SG", {
      timeZone: "Asia/Singapore",
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).format(new Date());
    return { kind: "about", output: formatted };
  }

  if (lower === "uptime") {
    const sgt = new Intl.DateTimeFormat("en-SG", {
      timeZone: "Asia/Singapore",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date());
    return {
      kind: "about",
      output: `${sgt} up 13 days, 37 min, 1 user, load average: 0.08, 0.12, 0.10`,
    };
  }

  if (head === "which" || head === "type") {
    const name = lowerRest[0];
    if (!name) return { kind: "error", output: `usage: ${head} <command>` };
    if (Object.hasOwn(ALIASES, name)) {
      return {
        kind: "about",
        output: `${name}: aliased to '${ALIASES[name]}'`,
      };
    }
    if (BINARIES.has(name)) {
      return { kind: "about", output: `/usr/bin/${name}` };
    }
    if (BUILTINS.has(name)) {
      return { kind: "about", output: `${name}: shell built-in command` };
    }
    return { kind: "error", output: `${name} not found` };
  }

  if (head === "grep" || head === "find") {
    return handleSearch(rest.join(" "));
  }

  if (head === "base64") return handleBase64(rest);
  if (head === "motion" || head === "sound") {
    return handleToggle(head, rest[0]);
  }

  if (EDITORS.has(head)) {
    return {
      kind: "error",
      output:
        head === "vim" || head === "vi"
          ? `${head}: read-only filesystem (and you'd never escape :q! anyway).`
          : `${head}: cannot edit files on a read-only portfolio.`,
    };
  }

  if (READ_ONLY_CMDS.has(head)) {
    return {
      kind: "error",
      output: `${head}: cannot modify '${rest[0] ?? "."}': Read-only file system`,
    };
  }

  if (Object.hasOwn(SCENES, lower)) return open(SCENES[lower]);

  if (lower.startsWith("open ")) {
    const what = lower.slice(5).trim().replace(/^\.\//, "");
    if (what === "home" || what === "about") {
      return open({ hash: "#home", name: "About Max" });
    }
    if (Object.hasOwn(SCENES, what)) return open(SCENES[what]);
    if (what === "contact") return open({ hash: "#contact", name: "Contact" });
    if (what === "resume" || what === "cv" || what === "resume.pdf") {
      return resolveCommand("resume");
    }
    const profileLink = contactCommand.links.find((l) => l.label === what);
    if (profileLink) {
      return {
        kind: "contact",
        output: `Open ${profileLink.label}:`,
        links: [profileLink],
      };
    }
    const project = findProject(what);
    if (project) {
      return {
        kind: "nav",
        output: `Opening ${project.name}…`,
        navTarget: `#work/${project.slug}`,
      };
    }
    return {
      kind: "error",
      output: `open: no such item: ${what}\nTry ls, or cat <project>.`,
    };
  }

  if (lower.startsWith("cat ") && !lower.startsWith("cat resume")) {
    const word = lower.slice(4).trim().replace(/^\.\//, "");
    if (word.startsWith("focus/")) return resolveCommand(`cat ${word}`);
    if (word === "readme" || word === "readme.md" || word === "about") {
      return resolveCommand("about");
    }
    if (word === "contact") return resolveCommand("contact");
    if (word === ".bashrc") {
      return {
        kind: "about",
        output: `export PS1="max@portfolio:\\w$ "\nalias ll='ls -l'\nalias please='sudo'\nalias panda='th*********ip'`,
      };
    }
    if (word === "/etc/hosts") {
      return {
        kind: "about",
        output: "127.0.0.1  localhost max portfolio\n::1        localhost",
      };
    }
    const project = findProject(word);
    if (!project) {
      return {
        kind: "error",
        output: `cat: ${word}: no such project\nProjects: ${allProjects.map((p) => p.slug).join(" · ")}`,
      };
    }
    return {
      kind: "contact",
      output: `${project.name} · ${project.meta}\n\n${project.hook}\n\nopen ${project.slug} to see it.`,
      links: project.links,
    };
  }

  if (lower === "led" || lower.startsWith("led ")) {
    const text = command.slice(3).trim().toUpperCase();
    if (!text) {
      return {
        kind: "error",
        output: "usage: led <text>   e.g. led hello world",
      };
    }
    if (text.length > LED_MAX) {
      return {
        kind: "error",
        output: `led: at most ${LED_MAX} characters on the matrix.`,
      };
    }
    if (!LED_CHARS.test(text)) {
      return {
        kind: "error",
        output: "led: the matrix draws A to Z, 0 to 9, space and , . ! ? : ' -",
      };
    }
    return {
      kind: "led",
      output: `led: "${text}" is scrolling on the desk.`,
      led: text,
    };
  }

  return resolveCommand(raw);
}

// Tab completion: the old terminal's words plus this console's everyday commands
// (CTF/easter-egg commands stay hidden from Tab completion).
export function getHeroCandidates() {
  return Array.from(
    new Set([
      ...getAutocompleteCandidates(),
      "whoami",
      "ls",
      "ls -a",
      "ls -l",
      "ls -la",
      "ls work",
      "pwd",
      "tree",
      "echo ",
      "env",
      "history",
      "date",
      "uptime",
      "which ",
      "grep ",
      "find ",
      "neofetch",
      "motion",
      "sound",
      "exit",
      "work",
      "certs",
      "led ",
      "flags",
      "submit flag{",
      "hint ",
      ...allProjects.flatMap((p) => [`cat ${p.slug}`, `open ${p.slug}`]),
      ...Object.keys(SCENES).map((name) => `open ${name}`),
    ]),
  );
}
