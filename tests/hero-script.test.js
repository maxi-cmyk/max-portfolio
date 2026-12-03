import assert from "node:assert/strict";
import test from "node:test";
import { allProjects } from "../src/data/projects.js";
import { parseRoute } from "../src/navigation/routes.js";
import {
  LED_MAX,
  getHeroCandidates,
  heroCommand,
} from "../src/terminal/hero-script.js";

test("common typed commands run and print something", () => {
  for (const command of ["about", "skills", "projects", "contact", "resume"]) {
    const result = heroCommand(command);
    assert.ok(result.output, `${command} printed nothing`);
    assert.notEqual(result.kind, "error", command);
  }
});

test("navigation commands go to routes that exist", () => {
  for (const word of [
    "projects",
    "work",
    "skills",
    "certs",
    "credentials",
    "open contact",
    "open terminal",
  ]) {
    const result = heroCommand(word);
    assert.equal(result.kind, "nav", word);
    assert.notEqual(parseRoute(result.navTarget).kind, "missing", word);
  }
});

test("every featured project can be read with cat and opened with open", () => {
  for (const project of allProjects) {
    const read = heroCommand(`cat ${project.slug}`);
    assert.match(read.output, new RegExp(project.name.replace(/[()]/g, "")));
    assert.ok(read.output.includes(project.hook), project.slug);
    assert.deepEqual(read.links, project.links);
    const go = heroCommand(`open ${project.slug}`);
    assert.equal(go.navTarget, `#work/${project.slug}`);
    assert.equal(parseRoute(go.navTarget).slug, project.slug);
  }
});

test("unknown names are errors that say what to try, never guesses", () => {
  assert.equal(heroCommand("cat nothing-here").kind, "error");
  assert.equal(heroCommand("open nowhere").kind, "error");
  assert.match(heroCommand("open nowhere").output, /ls/);
  assert.equal(heroCommand("frobnicate").kind, "error");
});

test("led accepts what the matrix can draw and refuses the rest", () => {
  const ok = heroCommand("led hello, world!");
  assert.equal(ok.kind, "led");
  assert.equal(ok.led, "HELLO, WORLD!");
  assert.equal(heroCommand("led").kind, "error");
  assert.equal(heroCommand("led héllo").kind, "error");
  assert.equal(heroCommand(`led ${"a".repeat(LED_MAX + 1)}`).kind, "error");
  assert.equal(heroCommand(`led ${"a".repeat(LED_MAX)}`).kind, "led");
});

test("the old terminal's commands still work in the hero", () => {
  assert.equal(heroCommand("contact").kind, "contact");
  assert.equal(heroCommand("resume").kind, "resume");
  assert.equal(heroCommand("clear").kind, "clear");
  assert.equal(heroCommand("thebananachip").kind, "panda");
  assert.equal(heroCommand("sudo rm -rf /").kind, "sudo");
});

test("help lists every command the hero adds", () => {
  const help = heroCommand("help").output;
  for (const word of [
    "whoami",
    "ls",
    "cat <project>",
    "open <name>",
    "led <text>",
  ]) {
    assert.ok(help.includes(word), word);
  }
});

test("the arcade commands are gone and the Asteroids project still opens", () => {
  for (const command of ["play", "asteroids"]) {
    assert.equal(heroCommand(command).kind, "error");
    assert.ok(!getHeroCandidates().includes(command));
  }
  assert.doesNotMatch(heroCommand("help").output, /^\s*play\b/m);
  assert.equal(heroCommand("open asteroids").navTarget, "#work/asteroids");
});

test("tab completion knows the hero's words and the project names", () => {
  const words = getHeroCandidates();
  for (const word of [
    "whoami",
    "ls",
    "ls -la",
    "pwd",
    "tree",
    "neofetch",
    "motion",
    "sound",
    "exit",
    "led ",
    "cat music-leds",
    "open echo",
  ]) {
    assert.ok(words.includes(word), word);
  }
  for (const hidden of ["nmap", "nc", "curl", "ps", "netstat", "sudo"]) {
    assert.ok(!words.includes(hidden), `should stay hidden: ${hidden}`);
  }
});

test("ls supports flags and targets including ls . and dotfiles", () => {
  const dot = heroCommand("ls .");
  assert.equal(dot.kind, "help");
  assert.match(dot.output, /\bwork\b/);
  assert.match(dot.output, /\bresume\b/);

  const all = heroCommand("ls -a");
  assert.match(all.output, /\.bashrc/);
  assert.match(all.output, /\.well-known/);
  assert.match(all.output, /robots\.txt/);

  const long = heroCommand("ls -la");
  assert.match(long.output, /^total \d+/);
  assert.match(long.output, /drwxr-xr-x/);
  assert.match(long.output, /\.bashrc/);

  const work = heroCommand("ls work");
  assert.match(work.output, /timing-attack-lab/);
  assert.match(work.output, /network-sniffer/);

  assert.match(heroCommand("ls focus").output, /focus\/applied-ai/);
  assert.match(heroCommand("ls .well-known").output, /security\.txt/);
  assert.match(heroCommand("ls /etc").output, /passwd/);
  assert.equal(heroCommand("ls -z").kind, "error");
});

test("cd navigates scenes and returns home for bare cd, ~, ., ..", () => {
  for (const cmd of ["cd", "cd ~", "cd .", "cd ..", "cd /"]) {
    const res = heroCommand(cmd);
    assert.equal(res.kind, "nav", cmd);
    assert.equal(res.navTarget, "#home", cmd);
  }
  assert.equal(heroCommand("cd work").navTarget, "#work");
  assert.equal(heroCommand("cd skills").navTarget, "#skills");
  assert.equal(heroCommand("cd credentials").navTarget, "#certificates");
  assert.equal(heroCommand("cd contact").navTarget, "#contact");
  assert.equal(
    heroCommand("cd focus/applied-ai").navTarget,
    "#work?categories=applied-ai",
  );
  assert.equal(heroCommand("cd music-leds").navTarget, "#work/music-leds");
  assert.equal(heroCommand("cd nowhere").kind, "error");
});

test("cat and open handle focus paths, dotfiles, and profile shortcuts", () => {
  assert.equal(
    heroCommand("cat focus/applied-ai").navTarget,
    "#work?categories=applied-ai",
  );
  assert.match(heroCommand("cat ./music-leds").output, /music_LEDs/);
  assert.match(heroCommand("cat .bashrc").output, /alias panda='th\*+ip'/);
  assert.match(heroCommand("cat README.md").output, /SMU CS student/i);
  assert.match(heroCommand("cat /etc/hosts").output, /127\.0\.0\.1/);
  assert.equal(heroCommand("cat robots.txt").kind, "hunt");
  assert.equal(heroCommand("cat .well-known/security.txt").kind, "hunt");

  assert.equal(heroCommand("open cv").kind, "resume");
  assert.equal(heroCommand("open about").navTarget, "#home");
  assert.equal(heroCommand("open ./echo").navTarget, "#work/echo");
  const gh = heroCommand("open github");
  assert.equal(gh.kind, "contact");
  assert.equal(gh.links[0].label, "github");
});

test("everyday shell, utility, and flavor commands work cleanly", () => {
  assert.equal(heroCommand("pwd").output, "/home/max");
  assert.equal(heroCommand("hostname").output, "portfolio");
  assert.equal(heroCommand("groups").output, "visitor curious");
  assert.equal(heroCommand("echo hi $USER at $HOME").output, "hi visitor at /home/max");
  assert.match(heroCommand("env").output, /USER=visitor/);
  assert.equal(heroCommand("printenv HOST").output, "max");
  assert.match(heroCommand("history", { history: ["ls", "pwd"] }).output, /1\s+ls/);
  assert.ok(heroCommand("date").output.length > 0);
  assert.match(heroCommand("uptime").output, /load average/);
  assert.match(heroCommand("which panda").output, /aliased/);
  assert.equal(heroCommand("which nmap").output, "/usr/bin/nmap");
  assert.match(heroCommand("which ls").output, /built-in/);
  assert.match(heroCommand("tree").output, /timing-attack-lab/);
  assert.match(heroCommand("grep esp32").output, /music-leds/);
  assert.match(heroCommand("find python").output, /Python/);
  assert.equal(heroCommand("base64 hello").output, "aGVsbG8=");
  assert.equal(heroCommand("base64 -d aGVsbG8=").output, "hello");
  assert.equal(heroCommand("base64 -d !!!").kind, "error");
  assert.match(heroCommand("neofetch").output, /PandaOS/);
  assert.equal(heroCommand("exit").kind, "exit");
  assert.equal(heroCommand("quit").kind, "exit");
  assert.equal(heroCommand("cls").kind, "clear");
  assert.equal(heroCommand("please").kind, "sudo");
  assert.equal(heroCommand("vim notes.txt").kind, "error");
  assert.match(heroCommand("mkdir test").output, /Read-only file system/);

  assert.equal(heroCommand("motion off").kind, "toggle");
  assert.equal(heroCommand("motion off").value, "off");
  assert.equal(heroCommand("sound on").kind, "toggle");
  assert.equal(heroCommand("sound on").value, "on");

  assert.match(heroCommand("help --all").output, /Shell & utilities:/);
  assert.match(heroCommand("help ls").output, /ls \[-a\]/);
  assert.match(heroCommand("ls --help").output, /ls \[-a\]/);
  assert.match(heroCommand("man max").output, /PandaOS Manual/);
});
