// Prints /resume to public/Herwin-Ian-Quadras-Resume.pdf with the Chrome that's already installed.
// Start the site first (npm run build, npm start), then: npm run resume
// To keep a copy with a phone number, which never goes on the site:
//   npm run resume -- --phone "+91 00000 00000"      saved in private/
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { url: { type: "string", default: "http://localhost:3000" }, phone: { type: "string" } } });
const chromePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error("Chrome not found. Set CHROME_PATH.");

const out = values.phone ? "private/Herwin-Ian-Quadras-Resume-with-phone.pdf" : "public/Herwin-Ian-Quadras-Resume.pdf";
const profile = mkdtempSync(join(tmpdir(), "resume-"));
const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"]);
try {
  const port = await new Promise((resolve, reject) => {
    chrome.stderr.on("data", (d) => {
      const m = /ws:\/\/[^:]+:(\d+)/.exec(String(d));
      if (m) resolve(m[1]);
    });
    chrome.on("exit", () => reject(new Error("Chrome closed early")));
  });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d.result ?? d.error);
  };
  const cdp = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression) => (await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;

  await cdp("Page.navigate", { url: `${values.url}/resume` });
  for (let i = 0; i < 60 && !(await js("!!document.querySelector('.cv-sheet img')?.complete && document.readyState === 'complete'")); i++) await new Promise((r) => setTimeout(r, 250));
  await js("document.fonts.ready.then(() => 1)");
  if (values.phone) {
    await js(`(() => { const li = document.createElement("li"); li.textContent = ${JSON.stringify(values.phone)}; document.querySelector(".cv-contact").append(li); })()`);
  }
  await js(`document.title = "Herwin Ian Quadras, résumé"`);
  // Measure at the width of A4, or lines wrap here that don't wrap on paper.
  await cdp("Emulation.setDeviceMetricsOverride", { width: 794, height: 1123, deviceScaleFactor: 1, mobile: true });
  await cdp("Emulation.setEmulatedMedia", { media: "print" });
  // The empty space at the foot of the page, beyond its margin. Below zero means the text runs over.
  const spare = await js("(() => { const s = document.querySelector('.cv-sheet'); const r = s.getBoundingClientRect(); return Math.floor(r.bottom - parseFloat(getComputedStyle(s).paddingBottom) - s.lastElementChild.getBoundingClientRect().bottom); })()");
  if (typeof spare !== "number") throw new Error("No résumé found. Is the site running?");
  if (spare < 0) throw new Error(`The résumé is ${-spare}px too long for one page. Shorten something in src/content/resume.ts.`);
  const pdf = Buffer.from((await cdp("Page.printToPDF", { preferCSSPageSize: true, printBackground: true })).data, "base64");
  mkdirSync("private", { recursive: true });
  writeFileSync(out, pdf);
  console.log(`${out} (${Math.round(pdf.length / 1024)} KB, ${spare}px to spare)`);
  await cdp("Browser.close");
} finally {
  chrome.kill();
  await new Promise((r) => setTimeout(r, 400));
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exit(0);
