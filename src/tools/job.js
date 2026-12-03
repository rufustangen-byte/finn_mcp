import { z } from "zod";
import { fetchHtml } from "../fetch.js";
import { parseFinnSearchPaging } from "../finn-search-data.js";
import { parseJobDetails, parseJobSearchResults } from "../job-parse.js";

const codes = (description) => z.array(z.string()).optional().describe(description);

export function registerJobTools(server) {
  server.registerTool(
    "search_finn_jobs",
    {
      description:
        "Search job ads on FINN.no Jobb. Returns title, company, location, published date, application deadline, experience level and education. Returns total_results, page, total_pages, and results_on_page; pagination metadata is null when unavailable.",
      inputSchema: {
        query: z.string().optional().describe("Free-text search, e.g. 'forretningsutvikler' or 'produktleder'"),
        page: z.coerce.number().optional().describe("Page number"),
        sort: z.enum(["RELEVANCE", "PUBLISHED_DESC"]).optional().describe("Sort order (default RELEVANCE)"),
        location: codes(
          "Region code: 1.20001.20061=Oslo, 1.20001.20003=Akershus, 1.20001.20007=Buskerud, 1.20001.20008=Vestfold, 1.20001.20002=Østfold, 1.20001.22034=Innlandet, 1.20001.20009=Telemark, 1.20001.22042=Agder, 1.20001.20012=Rogaland, 1.20001.22046=Vestland, 1.20001.20015=Møre og Romsdal, 1.20001.20016=Trøndelag, 1.20001.20018=Nordland, 1.20001.20019=Troms, 1.20001.20020=Finnmark, 0.20534=Utlandet",
        ),
        occupation: codes(
          "Job function code, e.g. 0.12=Forretningsutvikling og strategi, 0.47=Produktledelse, 0.48=Prosjektledelse, 0.32=Ledelse, 0.53=Salg, 0.54=Salgsledelse, 0.25=Konsulent, 0.51=Rådgivning, 0.1=Analyse, 0.23=IT utvikling, 0.34=Markedsfører, 0.68=Økonomi og regnskap, 0.41=HR, 0.27=Koordinering, 0.11=Forhandling",
        ),
        industry: codes(
          "Industry code, e.g. 2=Bank, finans og forsikring, 4=Bygg og anlegg, 31=Idrett og trening, 34=Konsulent og rådgivning, 65=IT, 8=IT - programvare, 32=Internettbaserte tjenester, 19=Eiendom, 35=Kraft og energi, 66=Offentlig administrasjon, 59=Transport og logistikk, 41=Medie- og innholdsproduksjon, 39=Markedsføring og annonsering, 22=Forskning, utdanning og vitenskap, 64=Økonomi og regnskap",
        ),
        extent: codes("3947=Heltid, 3942=Deltid"),
        job_duration: codes(
          "Employment form: 3951=Fast, 3952=Engasjement, 3659=Vikariat, 8099=Prosjekt, 8098=Trainee, 8900=Lærling, 1816=Sommer/Sesong, 3954=Selvstendig næringsdrivende, 8901=Bemanningsbyrå",
        ),
        job_sector: codes(
          "1813=Privat, 1812=Offentlig, 1814=Organisasjoner, 1815=Samvirke, 1816=Franchise/Selvstendig",
        ),
        work_experience: codes("455=Ingen erfaring, 456=Junior, 457=Erfaren, 458=Leder"),
        education: codes(
          "459=Doktorgrad, 463=Høyskole/universitet høyere nivå, 464=Høyskole/universitet lavere nivå, 462=Fagskole, 461=Fagbrev, 466=Videregående (studieforberedende), 467=Videregående (yrkesfaglig), 465=Ingen utdanning",
        ),
        home_office: codes("1=Delvis hjemmekontor, 2=Kun hjemmekontor, 3=Ingen hjemmekontor"),
        working_language: codes("1=Norsk, 2=Engelsk"),
        manager_role: codes("6702=Leder, 6719=Fagleder, 6701=Direktør"),
        application_deadline: z
          .enum(["1", "3", "7"])
          .optional()
          .describe("Deadline soon: 1=Siste frist, 3=Under tre døgn, 7=Under en uke"),
        published_today: z.boolean().optional().describe("If true, only show ads published today"),
      },
    },
    async (args) => {
      try {
        const params = new URLSearchParams();
        if (args.query) params.append("q", args.query);
        if (args.page && args.page > 1) params.append("page", args.page.toString());
        if (args.sort) params.append("sort", args.sort);
        for (const name of [
          "location",
          "occupation",
          "industry",
          "extent",
          "job_duration",
          "job_sector",
          "work_experience",
          "education",
          "home_office",
          "working_language",
          "manager_role",
        ]) {
          for (const value of args[name] ?? []) params.append(name, value);
        }
        if (args.application_deadline) params.append("applicationdeadline", args.application_deadline);
        if (args.published_today) params.append("published", "1");

        const url = `https://www.finn.no/job/search?${params.toString()}`;
        const html = await fetchHtml(url);
        const results = parseJobSearchResults(html);

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { search_url: url, ...parseFinnSearchPaging(html), results_on_page: results.length, results },
                null,
                2,
              ),
            },
          ],
        };
      } catch (error) {
        return { content: [{ type: "text", text: `Error searching FINN jobs: ${error.message}` }], isError: true };
      }
    },
  );

  server.registerTool(
    "get_finn_job",
    {
      description:
        "Get a FINN.no job ad by its FINN-kode: full description, employer, location, deadline, key facts (sector, language, home office, industry, job function), FINN's short summary and skills, and contact names.",
      inputSchema: {
        finn_code: z.string().regex(/^\d+$/).describe("The FINN-kode (numeric ad ID) of the job ad"),
      },
    },
    async (args) => {
      try {
        const url = `https://www.finn.no/job/ad/${args.finn_code}`;
        const html = await fetchHtml(url);
        const details = parseJobDetails(html);
        return {
          content: [{ type: "text", text: JSON.stringify({ finn_code: args.finn_code, url, ...details }, null, 2) }],
        };
      } catch (error) {
        return { content: [{ type: "text", text: `Error fetching FINN job ad: ${error.message}` }], isError: true };
      }
    },
  );
}
