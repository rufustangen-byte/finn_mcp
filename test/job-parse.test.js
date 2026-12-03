import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseFinnSearchPaging } from "../src/finn-search-data.js";
import { parseJobDetails, parseJobSearchResults } from "../src/job-parse.js";

const searchHtml = readFileSync(new URL("./fixtures/job-search.html", import.meta.url), "utf-8");
const itemHtml = readFileSync(new URL("./fixtures/job-item.html", import.meta.url), "utf-8");

describe("parseJobSearchResults", () => {
  it("extracts job ads with company, dates and levels", () => {
    const results = parseJobSearchResults(searchHtml);
    assert.equal(results.length, 3);
    assert.deepEqual(results[0], {
      finn_code: "479709920",
      heading: "Business Developer",
      job_title: "Business Developer",
      company: "Homely",
      location: "Oslo - Ullern",
      published: "2026-10-27",
      deadline: "2026-12-07",
      positions: 1,
      work_experience: ["Junior"],
      education: ["Høyskole/universitet, høyere nivå", "Høyskole/universitet, lavere nivå"],
      url: "https://www.finn.no/job/ad/479709920",
      logo: "https://images.finncdn.no/dynamic/default/logo/3505085/20201217/380d251f-269a-4d68-9c06-6f46aa4c4b1d",
    });
  });

  it("keeps a missing deadline as null and keeps labels", () => {
    const [, noDeadline, labelled] = parseJobSearchResults(searchHtml);
    assert.equal(noDeadline.deadline, null);
    assert.deepEqual(labelled.labels, ["Enkel søknad", "Siste frist"]);
  });

  it("reads FINN paging counts", () => {
    assert.deepEqual(parseFinnSearchPaging(searchHtml), { total_results: 42, page: 1, total_pages: 1 });
  });

  it("rejects unrecognised HTML", () => {
    assert.throws(() => parseJobSearchResults("<html></html>"), /Cannot parse/);
  });
});

describe("parseJobDetails", () => {
  const details = parseJobDetails(itemHtml);

  it("reads the JobPosting data", () => {
    assert.equal(details.title, "Business Developer");
    assert.equal(details.company, "Homely");
    assert.equal(details.company_website, "https://www.homely.no/");
    assert.equal(details.location, "Lilleakerveien 2E, Oslo, Norway, 0283 Oslo");
    assert.deepEqual(details.employment_type, ["FULL_TIME"]);
    assert.equal(details.date_posted, "2026-10-27");
    assert.equal(details.valid_through, "2026-12-07");
  });

  it("turns the description into readable text", () => {
    assert.match(details.description, /^Ambisiøs og klar/);
    assert.match(details.description, /\n- Eie og videreutvikle kundereisen/);
    assert.doesNotMatch(details.description, /<[a-z]/);
  });

  it("collects key facts from the page", () => {
    assert.equal(details.key_info.Søknadsfrist, "snarest");
    assert.equal(details.key_info.Arbeidsspråk, "Norsk");
    assert.equal(details.key_info.Sektor, "Privat");
    assert.equal(details.key_info.Bransje, "Internettbaserte tjenester, IT");
    assert.equal(details.key_info.Stillingsfunksjon, "Forretningsutvikling og strategi");
    assert.equal(details.key_info["Org.nr."], "820227492");
    assert.ok(!("Analysere data" in details.key_info));
  });

  it("reads summary, skills, employer and contacts", () => {
    assert.match(details.summary.text, /^Selskapet søker/);
    assert.equal(details.summary.Kvalifikasjoner.length, 2);
    assert.deepEqual(details.summary["Hva vi tilbyr"], [
      "Mulighet til å vokse inn i rollen som COO",
      "Konkurransedyktige betingelser og opsjoner",
    ]);
    assert.deepEqual(details.skills, ["Analysere data", "Automatisering", "Digitalisering", "Kunstig intelligens"]);
    assert.match(details.about_employer, /^Homely leverer moderne boligalarm/);
    assert.deepEqual(details.contacts, ["Ola Nordmann"]);
  });

  it("rejects unrecognised HTML", () => {
    assert.throws(() => parseJobDetails("<html><body></body></html>"), /Cannot parse/);
  });
});
