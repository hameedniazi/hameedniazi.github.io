"use strict";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Ask my CV: matches the words of a question against the lines of the CV,
   then moves the highlighter over the lines it found. No model, no network. */
{
  const cv = $("#cv"), ink = $("#ink"), pen = $("#pen"), form = $("#ask"), input = $("#q"), out = $("#out");

  const skip = new Set(("a about all an and any anything are as at be been being but by can could did do does done ever " +
    "familiar for from get give good got had has have he her him his how i in into is it its know knowledge known learn " +
    "learned let like me much my of ok on or our please really she should skill skills so some tell that the their them " +
    "then there they this to us use used using very was we well were what which who why will many with work worked working " +
    "would write you your team player person people hameed niazi hi hello").split(" "));

  // words people use, and the words my CV uses for the same thing
  const same = {
    gpt: "openai", chatgpt: "openai", llms: "llm", genai: "llm", bot: "chat", chatbot: "chat", chatbots: "chat",
    build: "built", made: "built", make: "built", project: "built", projects: "built", law: "legal", lawyer: "legal",
    contracts: "contract", db: "database", databases: "database", postgres: "postgresql", queries: "sql", query: "sql",
    js: "javascript", ts: "typescript", node: "nodejs", next: "nextjs", ml: "learning", ai: "ai", android: "kotlin",
    app: "mobile", apps: "mobile", frontend: "web", websites: "web", website: "web", api: "apis", endpoints: "apis",
    websocket: "websockets", realtime: "websockets", vector: "embeddings", embedding: "embeddings", retrieval: "rag",
    pdf: "documents", pdfs: "documents", document: "documents", cloud: "azure", github: "git", cache: "redis",
    caching: "redis", spend: "cost", costs: "cost", token: "tokens", logging: "logged", logs: "logged",
    start: "available", join: "available", joining: "available", notice: "available", availability: "available",
    free: "available", hire: "available", when: "available", begin: "available", soon: "available", relocate: "remote", remotely: "remote", home: "remote", wfh: "remote", location: "islamabad",
    live: "islamabad", based: "islamabad", where: "islamabad", city: "islamabad", onsite: "islamabad", office: "islamabad",
    study: "bs", studied: "bs", degree: "bs", university: "bs", graduate: "bs", graduated: "bs", graduation: "bs",
    education: "bs", bachelor: "bs", bachelors: "bs", bsc: "bs", company: "machknowsoft", employer: "machknowsoft",
    job: "machknowsoft", jobs: "machknowsoft", years: "machknowsoft", long: "machknowsoft", experience: "machknowsoft",
    reach: "gmail", contact: "gmail", email: "gmail", mail: "gmail", image: "cnns", images: "cnns", vision: "cnns",
    neural: "cnns", cnn: "cnns", deep: "cnns", explainable: "shap", heatmaps: "shap", languages: "python", language: "python",
    programming: "python", prompts: "prompt", prompting: "prompt", schemas: "schema", integrate: "openai", integration: "openai"
  };

  // things people ask for by name that are not on my CV
  const named = { angular: "Angular", aws: "AWS", "c#": "C#", django: "Django", docker: "Docker", flutter: "Flutter", gcp: "GCP",
    gemini: "Gemini", golang: "Go", graphql: "GraphQL", ios: "iOS", java: "Java", kafka: "Kafka", kubernetes: "Kubernetes",
    langchain: "LangChain", langgraph: "LangGraph", laravel: "Laravel", llama: "Llama", mcp: "MCP", mistral: "Mistral", mysql: "MySQL",
    n8n: "n8n", numpy: "NumPy", pandas: "pandas", php: "PHP", pinecone: "Pinecone", pytorch: "PyTorch", ruby: "Ruby", rust: "Rust",
    scala: "Scala", spark: "Spark", svelte: "Svelte", swift: "Swift", terraform: "Terraform", vue: "Vue", wordpress: "WordPress" };

  const words = s => s.toLowerCase().replace(/(node|next)\.js/g, "$1js").replace(/(full|real)[- ]time/g, "$1time")
    .replace(/c\+\+/g, "cpp").match(/[a-z0-9#]+/g) || [];
  const one = w => w.length > 3 ? w.replace(/s$/, "") : w;       // "WebSockets" and "WebSocket" are the same word
  const textOf = el => { const t = document.createTreeWalker(el, 4); let s = ""; while (t.nextNode()) s += t.currentNode.data + " "; return s; };
  const lines = $$(".l", cv).map(el => ({ el, id: el.dataset.id, has: new Set(words(textOf(el)).map(one)) }))
    .sort((a, b) => (a.id === "sum") - (b.id === "sum"));          // the summary only wins when nothing else fits

  const search = question => {
    const raw = words(question);
    let left = [...new Set(raw.filter(w => !skip.has(w)).map(w => one(same[w] || same[one(w)] || w)))].filter(w => lines.some(l => l.has.has(w)));
    const missing = [...new Set(raw)].filter(w => named[w] && !lines.some(l => l.has.has(one(w)))).map(w => named[w]);
    const found = [];
    while (left.length && found.length < 3) {
      const best = lines.map(l => [left.filter(w => l.has.has(w)).length, l]).reduce((a, b) => b[0] > a[0] ? b : a);
      found.push(best[1].el);
      left = left.filter(w => !best[1].has.has(w));
    }
    return { found, missing };
  };

  // one box per printed row of text, measured against the sheet
  const rows = el => {
    const box = cv.getBoundingClientRect(), text = document.createTreeWalker(el, 4), list = [];
    while (text.nextNode()) {
      const r = document.createRange();
      r.selectNodeContents(text.currentNode);
      for (const c of r.getClientRects()) {
        if (c.width < 2) continue;
        const mid = c.top + c.height / 2, row = list.find(o => Math.abs(o.mid - mid) < 8);
        if (row) { row.a = Math.min(row.a, c.left); row.b = Math.max(row.b, c.right); }
        else list.push({ a: c.left, b: c.right, mid });
      }
    }
    return list.map(o => ({ x: o.a - box.left - 3, y: o.mid - box.top, w: o.b - o.a + 6 }));
  };

  // While it draws, the pen leans. When it's done, it lies along the edge of the sheet, below the photo.
  const photo = $(".print", cv);
  const at = ({ x, y, r = 32 }, up = 0) => `translate(${x}px,${y - up}px) rotate(${r - up * .25}deg)`;
  const rest = y => {
    const room = document.documentElement.clientWidth - cv.getBoundingClientRect().left - parseFloat(getComputedStyle(pen).width) * .2;
    return { x: Math.min(cv.offsetWidth - 4, room), y: Math.max(y - 8, photo.offsetTop + photo.offsetHeight + 26), r: 86 };
  };
  const now = () => { const m = new DOMMatrix(getComputedStyle(pen).transform); return { x: m.e, y: m.f, r: Math.atan2(m.b, m.a) * 180 / Math.PI }; };
  const between = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: ((a.r ?? 32) + (b.r ?? 32)) / 2 });
  let marked = [];

  const strokes = els => els.flatMap(rows).map(o => {
    const i = document.createElement("i");
    i.style.cssText = `left:${o.x}px;top:${o.y - 10}px;width:${o.w}px;height:20px;transform:rotate(-.3deg)`;
    ink.append(i);
    return { ...o, i };
  });

  const draw = (els, quick) => {
    let from = now(), time = 0;
    marked = els;
    ink.replaceChildren();
    pen.getAnimations().forEach(a => a.cancel());
    const list = strokes(els), home = rest(list.length ? list[list.length - 1].y : 0);
    pen.style.transform = at(home);
    if (quick || still.matches) return;

    // one timeline for the pen, and each stroke starts at the moment the pen touches the paper
    const path = [{ transform: at(from), time }];
    const go = (to, ms, up) => { time += ms; path.push({ transform: at(to, up), time }); };
    for (const o of list) {
      const far = Math.hypot(from.x - o.x, from.y - o.y), travel = Math.min(430, 130 + far * .45), ms = 140 + o.w * .8;
      go(between(from, o), travel / 2, 18);
      go(o, travel / 2);
      o.i.animate([{ transform: "rotate(-.3deg) scaleX(0)" }, { transform: "rotate(-.3deg) scaleX(1)" }], { delay: time, duration: ms, easing: "ease-in-out", fill: "backwards" });
      from = { x: o.x + o.w, y: o.y };
      go(from, ms);
    }
    go(between(from, home), 280, 14);
    go(home, 280);
    pen.animate(path.map(p => ({ transform: p.transform, offset: p.time / time, easing: "ease-in-out" })), time);
  };

  const show = els => {
    const a = els[0].getBoundingClientRect(), b = els[els.length - 1].getBoundingClientRect();
    const top = Math.min(a.top, b.top), bottom = Math.max(a.bottom, b.bottom);
    if (top < 90 || bottom > innerHeight - 60)
      scrollBy({ top: (top + bottom) / 2 - innerHeight / 2, behavior: still.matches ? "auto" : "smooth" });
  };

  const say = (text, question) => {
    out.textContent = text;
    if (question === undefined) return;
    const a = document.createElement("a");
    a.href = "mailto:hameedniazi521@gmail.com?subject=" + encodeURIComponent("A question your CV doesn't answer") + "&body=" + encodeURIComponent(question);
    a.textContent = "Ask me by email";
    out.append(" ", a, ".");
  };

  const ask = question => {
    const { found, missing } = search(question);
    const names = new Intl.ListFormat("en-GB", { type: "disjunction" }).format(missing);
    draw(found);
    if (found.length) {
      show(found);
      say(missing.length ? `Marked what's there. My CV doesn't mention ${names}.` : found.length > 1 ? `Marked it in ${found.length} places.` : "Marked it on my CV.");
      const read = document.createElement("span");
      read.className = "sr";
      read.textContent = " " + found.map(textOf).join(" ").replace(/\s+/g, " ");
      out.append(read);
    } else say(missing.length ? `My CV doesn't mention ${names}.` : "My CV doesn't say, so I won't make something up.", question);
  };

  form.hidden = false;
  pen.removeAttribute("hidden");
  const buttons = $$("li button", form);
  const press = b => buttons.forEach(o => o.setAttribute("aria-pressed", o === b));
  buttons.forEach(b => b.addEventListener("click", () => { input.value = ""; touched = true; press(b); ask(b.textContent); }));
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (!input.value.trim()) return input.focus();
    touched = true; press(null); ask(input.value.trim());
  });

  let touched = false;
  const first = [lines.find(l => l.id === "built").el];
  document.fonts.ready.then(() => {
    pen.style.transform = at(rest(0));
    setTimeout(() => { if (!touched) draw(first); }, still.matches ? 0 : 900);
    let w = cv.offsetWidth;
    new ResizeObserver(() => { if (cv.offsetWidth !== w) { w = cv.offsetWidth; draw(marked, true); } }).observe(cv);
  });
}

/* The heatmap sheet over the X-ray film */
{
  const film = $("#film"), slide = $("#slide"), cv = $("#heat"), box = $("#methods"), why = $("#why");
  const W = cv.width, H = cv.height, g = cv.getContext("2d");
  const text = {
    gradcam: "Grad-CAM looks at the last convolutional layer. It's coarse, but you see at a glance where the answer came from.",
    lime: "LIME hides patches of the film, asks the network again, and keeps the patches that changed its mind.",
    shap: "SHAP gives every pixel a share of the answer. Red pushed it towards abnormal, blue pulled it back."
  };
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2) / 2);
  const heat = (x, y) => Math.min(1, bump(x, y, 98, 270, 38, 34) + .5 * bump(x, y, 142, 232, 34, 42) + .3 * bump(x, y, 262, 300, 40, 34) + .2 * bump(x, y, 60, 120, 60, 40));
  const jet = t => [1.5 - Math.abs(4 * t - 3), 1.5 - Math.abs(4 * t - 2), 1.5 - Math.abs(4 * t - 1)].map(v => 255 * Math.min(1, Math.max(0, v)));

  const paint = kind => {
    seed = 11;
    const img = g.createImageData(W, H), d = img.data;
    const put = (x, y, r, gr, b, a) => { const k = (y * W + x) * 4; d[k] = r; d[k + 1] = gr; d[k + 2] = b; d[k + 3] = a; };
    if (kind === "gradcam") {
      const n = 13, m = 16, cell = Array.from({ length: (n + 1) * (m + 1) }, (_, i) => Math.min(1, Math.max(0, heat((i % (n + 1)) * W / n, Math.floor(i / (n + 1)) * H / m) + (rnd() - .5) * .09)));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = x / W * n, v = y / H * m, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = t => t * t * (3 - 2 * t);
        const at = (p, q) => cell[(j + q) * (n + 1) + i + p];
        const t = (at(0, 0) * (1 - s(a)) + at(1, 0) * s(a)) * (1 - s(b)) + (at(0, 1) * (1 - s(a)) + at(1, 1) * s(a)) * s(b);
        put(x, y, ...jet(.1 + .82 * t), 96 + 74 * t);
      }
    } else if (kind === "lime") {
      const pts = [];
      for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) {
        const x = (i + .5 + (rnd() - .5) * .8) * W / 9, y = (j + .5 + (rnd() - .5) * .8) * H / 11;
        const v = heat(x, y); pts.push([x, y, v > .3 ? 1 : v > .13 && rnd() < .4 ? -1 : 0]);
      }
      const own = new Int16Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const X = x + 7 * Math.sin(y / 13) + 4 * Math.sin(y / 5 + x / 21), Y = y + 7 * Math.sin(x / 15) + 4 * Math.sin(x / 6 + y / 17);
        let best = 1e9, k = 0; pts.forEach((p, i) => { const q = (p[0] - X) ** 2 + (p[1] - Y) ** 2; if (q < best) { best = q; k = i; } }); own[y * W + x] = k;
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = own[y * W + x], v = pts[k][2];
        const edge = [[1, 0], [0, 1], [2, 0], [0, 2]].some(([a, b]) => x + a < W && y + b < H && pts[own[(y + b) * W + x + a]][2] !== v);
        if (edge) put(x, y, 255, 232, 60, 255); else if (v > 0) put(x, y, 60, 214, 96, 104); else if (v < 0) put(x, y, 236, 70, 56, 104);
      }
    } else {
      for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) {
        const v = heat(x, y), r = rnd(), s = rnd() < .5 + .42 * v ? 1 : -1, a = r ** 2.2 * (18 + 420 * v);
        for (let j = 0; j < 3 && y + j < H; j++) for (let i = 0; i < 3 && x + i < W; i++) put(x + i, y + j, s > 0 ? 255 : 48, s > 0 ? 34 : 130, s > 0 ? 92 : 255, Math.min(235, a));
      }
    }
    g.putImageData(img, 0, 0);
  };

  const move = () => film.style.setProperty("--x", slide.value + "%");
  slide.hidden = box.hidden = why.hidden = false;
  slide.addEventListener("input", move);
  box.addEventListener("change", e => { paint(e.target.value); why.textContent = text[e.target.value]; });
  move();
  paint("gradcam");
}
