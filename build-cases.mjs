import { readdir, readFile, writeFile } from "node:fs/promises";
import { renderCase, renderDiagramPage, renderProjectCard, renderSiteHeader, renderSiteFooter } from "./case-template.mjs";

const directory = new URL("./cases/", import.meta.url);
const home = new URL("./index.html", import.meta.url);
// Основной HTTPS-адрес портфолио, включая путь, если сайт размещён в подпапке.
const siteUrl = "https://bygavrilova.ru/";
const base = siteUrl ? new URL(siteUrl) : null;
if (base) {
  if (base.protocol !== "https:" || base.search || base.hash || base.username || base.password) {
    throw new Error("Проверьте HTTPS-адрес сайта в siteUrl.");
  }
  if (!base.pathname.endsWith("/")) base.pathname += "/";
}
const publicUrls = [];
function withCanonical(html, path) {
  const marker = '<meta name="robots" content="index, follow">';
  if (!html.includes(marker)) throw new Error(`Проверьте robots на странице ${path || "index.html"}`);
  const clean = html.replace(/\r?\n  <link rel="canonical" href="[^"]+">/g, "");
  if (!base) return clean;
  const url = new URL(path, base).href.replaceAll("&", "&amp;");
  publicUrls.push(url);
  return clean.replace(marker, () => `${marker}\n  <link rel="canonical" href="${url}">`);
}
const files = (await readdir(directory)).filter((file) => file.endsWith(".json"));
const projects = await Promise.all(files.map(async (file) => {
  const project = JSON.parse(await readFile(new URL(file, directory), "utf8"));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug) || project.slug === "index" || file !== `${project.slug}.json`) {
    throw new Error(`У файла ${file} должен быть допустимый slug, совпадающий с именем файла.`);
  }
  if (!["Личный проект", "Коммерческий кейс"].includes(project.status)) {
    throw new Error(`Укажите в ${file} статус «Личный проект» или «Коммерческий кейс».`);
  }
  return project;
}));

const original = await readFile(home, "utf8");
const cards = new Map(projects.map((project) => [project.slug, renderProjectCard(project)]));
const headerSlot = /(<!-- site-header -->)\s*[\s\S]*?\s*(<!-- \/site-header -->)/g;
const footerSlot = /(<!-- site-footer -->)\s*[\s\S]*?\s*(<!-- \/site-footer -->)/g;
if ([...original.matchAll(headerSlot)].length !== 1) {
  throw new Error("В index.html должен быть один слот site-header.");
}
if ([...original.matchAll(footerSlot)].length !== 1) {
  throw new Error("В index.html должен быть один слот site-footer.");
}

// Keep the surrounding home page editable and preserve the order of its project list.
const orderedProjects = [];
const bySlug = new Map(projects.map(project => [project.slug, project]));
const updated = original.replace(
  /(<!-- case:([a-z0-9-]+) -->)\s*[\s\S]*?\s*(<!-- \/case:\2 -->)/g,
  (match, start, slug, end) => {
    if (!cards.has(slug)) throw new Error(`Нет данных или слот повторяется для ${slug}.`);
    const card = cards.get(slug);
    orderedProjects.push(bySlug.get(slug));
    cards.delete(slug);
    return `${start}\n        ${card}\n        ${end}`;
  },
).replace(headerSlot, (match, start, end) => `${start}\n  ${renderSiteHeader("", { showThemePicker: true })}\n  ${end}`)
  .replace(footerSlot, (match, start, end) => `${start}\n  ${renderSiteFooter()}\n  ${end}`);
if (cards.size) throw new Error(`В index.html нет слотов для ${[...cards.keys()].join(", ")}.`);

const homepage = withCanonical(updated, "");
const pages = orderedProjects.map((project, index) => ({
  name: `${project.slug}.html`,
  html: withCanonical(renderCase(project, orderedProjects.length > 1 ? orderedProjects[(index + 1) % orderedProjects.length] : null, base), `${project.slug}.html`),
}));
pages.push({
  name: "404.html",
  html: `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <base href="${base?.pathname || "/"}">
  <script>
    if (location.protocol === "file:") document.querySelector("base").href = "./index.html";
  </script>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#161615">
  <meta name="theme-color" content="#f4f4f2">
  <title>404 — Страница не найдена · Софья Гаврилова</title>
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <script src="theme.js?v=2"></script>
  <link rel="stylesheet" href="home.css?v=6">
  <link rel="stylesheet" href="header-concept.css">
  <link rel="stylesheet" href="theme.css">
  <link rel="stylesheet" href="404.css">
  <script src="motion.js" defer></script>
  <script src="header-concept.js" defer></script>
</head>
<body>
  ${renderSiteHeader("index.html", { showThemePicker: true })}
  <main class="frame grid missing">
    <p class="missing-code">404</p>
    <div class="missing-copy">
      <h1>Страница<br>не найдена</h1>
      <a class="hero-link" href="index.html"><span aria-hidden="true">←</span> На главную</a>
    </div>
  </main>
</body>
</html>
`,
});
const pageNames = new Set(["index.html", ...pages.map(({ name }) => name)]);
for (const project of projects) {
  for (const chapter of project.chapters.filter(({ layout }) => layout === "diagrams")) {
    for (const shot of chapter.images) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.html$/.test(shot.page) || pageNames.has(shot.page)) {
        throw new Error(`Для схемы «${shot.caption}» нужно уникальное имя HTML-страницы.`);
      }
      pageNames.add(shot.page);
      pages.push({ name: shot.page, html: renderDiagramPage(shot) });
    }
  }
}
await Promise.all(pages.map(({ name, html }) => writeFile(new URL(`./${name}`, import.meta.url), html)));
if (homepage !== original) await writeFile(home, homepage);
let robots = "User-agent: *\nAllow: /\n";
if (base) {
  const entries = publicUrls.map(url => `  <url><loc>${url}</loc></url>`).join("\n");
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
  await writeFile(new URL("./sitemap.xml", import.meta.url), sitemap);
  robots += `\nSitemap: ${new URL("sitemap.xml", base).href}\n`;
} else {
  console.warn("Укажите siteUrl в build-cases.mjs для генерации sitemap.xml и canonical.");
}
await writeFile(new URL("./robots.txt", import.meta.url), robots);
