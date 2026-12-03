import * as cheerio from "cheerio";
import { extractFinnSearchData } from "./finn-search-data.js";

export const WORK_EXPERIENCE = { 455: "Ingen erfaring", 456: "Junior", 457: "Erfaren", 458: "Leder" };
export const EDUCATION = {
  459: "Doktorgrad",
  461: "Fagbrev",
  462: "Fagskole",
  463: "Høyskole/universitet, høyere nivå",
  464: "Høyskole/universitet, lavere nivå",
  465: "Ingen utdanning",
  466: "Videregående (studieforberedende)",
  467: "Videregående (yrkesfaglig)",
};

const isoDate = (ms) => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : null);
const clean = (text) => text.replace(/\s+/g, " ").trim();

function extraValues(doc, id, names) {
  const extra = Array.isArray(doc.extras) ? doc.extras.find((e) => e?.id === id) : null;
  if (!Array.isArray(extra?.values)) return [];
  return extra.values.map((v) => names[v] || String(v));
}

export function parseJobSearchResults(html) {
  const data = extractFinnSearchData(html);
  if (!data) throw new Error("Cannot parse FINN job search: expected search data is missing or malformed");

  return data.docs.map((doc) => {
    const finnCode = String(doc.ad_id ?? doc.id);
    const result = {
      finn_code: finnCode,
      heading: doc.heading ?? null,
      job_title: doc.job_title ?? null,
      company: doc.company_name ?? null,
      location: doc.location ?? null,
      published: isoDate(doc.published),
      deadline: isoDate(doc.deadline),
      positions: Number.isSafeInteger(doc.no_of_positions) ? doc.no_of_positions : null,
      work_experience: extraValues(doc, "work_experience", WORK_EXPERIENCE),
      education: extraValues(doc, "education", EDUCATION),
      url: doc.canonical_url || `https://www.finn.no/job/ad/${finnCode}`,
    };

    if (Array.isArray(doc.labels)) {
      const labels = doc.labels.map((l) => l?.text).filter(Boolean);
      if (labels.length > 0) result.labels = labels;
    }
    const logo = doc.logo?.url || doc.image?.url;
    if (logo) result.logo = logo;

    return result;
  });
}

function findJobPosting($) {
  let posting = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (posting) return;
    try {
      const raw = JSON.parse($(el).text());
      const data = raw?.["script:ld+json"] ?? raw;
      if (data?.["@type"] === "JobPosting") posting = data;
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  });
  return posting;
}

function htmlToText(html) {
  if (!html) return null;
  const $ = cheerio.load(`<div id="root">${html}</div>`);
  $("br").replaceWith("\n");
  $("li").each((_, el) => {
    $(el).prepend("- ").append("\n");
  });
  $("p, h1, h2, h3, h4, ul, ol").each((_, el) => {
    $(el).append("\n\n");
  });
  const text = $("#root")
    .text()
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || null;
}

function sectionByHeading($, pattern) {
  return $("section")
    .filter((_, el) => pattern.test(clean($(el).children("h2").first().text())))
    .first();
}

function parseKeyInfo($) {
  const info = {};
  $("main li").each((_, li) => {
    const label = $(li).children("span, strong").first();
    if (label.length === 0 || label.children().length > 0) return;
    const name = clean(label.text()).replace(/:$/, "");
    if (!name || name.length > 40 || name in info) return;
    const value = clean($(li).text().slice(label.text().length))
      .replace(/Se på Brønnøysundregistrene.*$/, "")
      .replace(/,\s*$/, "")
      .trim();
    if (value) info[name] = value;
  });
  return info;
}

function parseSummary($) {
  const section = $("#ad-summary-heading").closest("section");
  if (section.length === 0) return null;
  const content = section.find("#ad-summary-content").first();
  const summary = { text: clean(content.find("p").first().text()) || null };
  content.find("h3").each((_, h3) => {
    const items = $(h3)
      .nextAll("ul")
      .first()
      .find("li")
      .map((_, li) => clean($(li).text()))
      .get()
      .filter(Boolean);
    if (items.length > 0) summary[clean($(h3).text())] = items;
  });
  return summary;
}

export function parseJobDetails(html) {
  const $ = cheerio.load(html);
  const posting = findJobPosting($);
  const h1 = clean($("h1").first().text());
  if (!posting && !h1) throw new Error("Cannot parse FINN job ad: expected job data is missing or malformed");

  const address = posting?.jobLocation?.address;
  const location = address
    ? [address.streetAddress, [address.postalCode, address.addressLocality].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ")
    : null;

  const skills = sectionByHeading($, /^Ferdigheter/)
    .find("li")
    .map((_, li) => clean($(li).text()))
    .get()
    .filter(Boolean);

  const about =
    clean(
      sectionByHeading($, /^Om arbeidsgiveren/)
        .children("div")
        .first()
        .text(),
    ) || null;

  const contacts = [
    ...new Set(
      $('section[aria-label="Spørsmål om stillingen"] abbr[title]')
        .map((_, el) => clean($(el).attr("title")))
        .get()
        .filter(Boolean),
    ),
  ];

  return {
    title: posting?.title || h1 || null,
    company: posting?.hiringOrganization?.name || null,
    company_website: posting?.hiringOrganization?.url || null,
    location,
    employment_type: Array.isArray(posting?.employmentType)
      ? posting.employmentType
      : posting?.employmentType
        ? [posting.employmentType]
        : [],
    date_posted: posting?.datePosted || null,
    valid_through: posting?.validThrough || null,
    key_info: parseKeyInfo($),
    summary: parseSummary($),
    skills,
    about_employer: about,
    contacts,
    description: htmlToText(posting?.description) || clean($("h1").first().nextAll("div").first().text()) || null,
  };
}
