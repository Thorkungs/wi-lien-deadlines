/**
 * Statutory citations, quoted operative text, and links to the official
 * Wisconsin Legislature source for every rule this library applies.
 *
 * Every deadline and every notice determination the library returns carries a
 * citation key from this file. If you cannot trace an output back to a line
 * here, treat it as a bug.
 *
 * Text quoted from the Wisconsin Statutes, which are published by the State of
 * Wisconsin and are not subject to copyright.
 */

const BASE = "https://docs.legis.wisconsin.gov/document/statutes";

/** @param {string} section */
function url(section) {
  return `${BASE}/${section}`;
}

export const CITATIONS = {
  "779.01(2)": {
    cite: "Wis. Stat. s. 779.01(2)",
    url: url("779.01"),
    summary: "Creates the construction lien on the improvement and the land it sits on.",
  },

  "779.02(1)(a)": {
    cite: "Wis. Stat. s. 779.02(1)(a)",
    url: url("779.02"),
    summary: "Notice exception — laborers and mechanics.",
    text: "By any laborer or mechanic employed by any prime contractor or subcontractor.",
  },
  "779.02(1)(b)": {
    cite: "Wis. Stat. s. 779.02(1)(b)",
    url: url("779.02"),
    summary: "Notice exception — claimants who contracted directly with the owner.",
    text:
      "By any lien claimant who has contracted directly with the owner for the labor, " +
      "services, materials, plans, or specifications performed, furnished, or procured, " +
      "unless the claimant is a prime contractor subject to the notice requirement of sub. (2)(a).",
  },
  "779.02(1)(c)": {
    cite: "Wis. Stat. s. 779.02(1)(c)",
    url: url("779.02"),
    summary:
      "Notice exception — more than 4 family living units, or any project that is partly or wholly nonresidential.",
    text:
      "By any lien claimant performing, furnishing, or procuring labor, services, materials, " +
      "plans, or specifications for an improvement in any case where more than 4 family living " +
      "units are to be provided or added by such work of improvement, if the improvement is " +
      "wholly residential in character, or in any case where the improvement is partly or " +
      "wholly nonresidential in character.",
  },
  "779.02(1)(d)": {
    cite: "Wis. Stat. s. 779.02(1)(d)",
    url: url("779.02"),
    summary: "Notice exception — prime contractor who is also an owner of the land.",
    text:
      "By any prime contractor who is personally an owner of the land to be improved, by any " +
      "corporate prime contractor of which an owner of the land is an officer or controlling " +
      "shareholder, by any prime contractor who is an officer or controlling shareholder of a " +
      "corporation which is an owner of the land or by any corporate prime contractor managed " +
      "or controlled by substantially the same persons who manage or control a corporation " +
      "which is an owner of the land.",
  },
  "779.02(1)(e)": {
    cite: "Wis. Stat. s. 779.02(1)(e)",
    url: url("779.02"),
    summary:
      "Notice exception — non-prime claimants on a project where the prime owed no notice.",
    text:
      "By any lien claimant, other than a prime contractor, who performs, furnishes, or procures " +
      "labor, services, materials, plans, or specifications for an improvement on a project on " +
      "which the prime contractor is not required to give notice under this section.",
  },

  "779.02(2)(a)": {
    cite: "Wis. Stat. s. 779.02(2)(a)",
    url: url("779.02"),
    summary:
      "Prime contractor's notice to the owner — in the written contract, or within 10 days of first furnishing if there is no written contract.",
    deadline: "10 days after first furnishing (only if there is no written contract with the owner)",
  },
  "779.02(2)(b)": {
    cite: "Wis. Stat. s. 779.02(2)(b)",
    url: url("779.02"),
    summary: "Everyone other than the prime contractor — serve the owner within 60 days of first furnishing.",
    text:
      "Every person other than a prime contractor who performs, furnishes, or procures labor, " +
      "materials, plans, or specifications for an improvement shall have the lien and remedy " +
      "under this subchapter only if within 60 days after performing, furnishing, or procuring " +
      "the first labor, services, materials, plans, or specifications the person serves a written " +
      "notice, in 2 signed copies, on the owner or authorized agent at the last-known post-office address.",
    deadline: "60 days after first furnishing",
  },
  "779.02(2)(c)": {
    cite: "Wis. Stat. s. 779.02(2)(c)",
    url: url("779.02"),
    summary:
      "Consequence for a prime contractor who fails to give the required notice — lien rights are lost unless the subcontractor and supplier obligations are paid and no subcontractor notices were given.",
  },

  "779.06(1)": {
    cite: "Wis. Stat. s. 779.06(1)",
    url: url("779.06"),
    summary:
      "The lien claim must be filed within 6 months of last furnishing; a copy served on the owner within 30 days after filing; and the foreclosure action started within 2 years of filing.",
    text:
      "No lien under s. 779.01 shall exist and no action to enforce a lien under s. 779.01 shall " +
      "be maintained unless within 6 months from the date the lien claimant performed, furnished, " +
      "or procured the last labor, services, materials, plans, or specifications, a claim for the " +
      "lien is filed in the office of the clerk of circuit court of the county in which the lands " +
      "affected by the lien lie, and unless within 2 years from the date of filing a claim for lien " +
      "an action is brought and summons and complaint filed. A lien claimant shall serve a copy of " +
      "the claim for lien on the owner of the property on which the lien is placed within 30 days " +
      "after filing the claim.",
  },
  "779.06(2)": {
    cite: "Wis. Stat. s. 779.06(2)",
    url: url("779.06"),
    summary:
      "Notice of intent to file a lien claim — served on the owner at least 30 days before the claim is filed, and required even if a s. 779.02 notice was already given.",
    text:
      "No lien claim may be filed or action brought thereon unless, at least 30 days before timely " +
      "filing of the lien claim, the lien claimant serves on the owner a written notice of intent " +
      "to file a lien claim. The notice is required to be given whether or not the claimant has been " +
      "required to and has given a previous notice pursuant to s. 779.02. Such notice shall briefly " +
      "describe the nature of the claim, its amount and the land and improvement to which it relates.",
  },
  "779.06(3)": {
    cite: "Wis. Stat. s. 779.06(3)",
    url: url("779.06"),
    summary:
      "Required contents of the lien claim, including copies of the s. 779.02 and s. 779.06(2) notices.",
  },

  "990.001(4)(a)": {
    cite: "Wis. Stat. s. 990.001(4)(a)",
    url: url("990.001"),
    summary: "Exclude the first day, include the last.",
    text:
      "The time within which an act is to be done or proceeding had or taken shall be computed by " +
      "excluding the first day and including the last; and when any such time is expressed in hours " +
      "the whole of Sunday and of any legal holiday, from midnight to midnight, shall be excluded.",
  },
  "990.001(4)(b)": {
    cite: "Wis. Stat. s. 990.001(4)(b)",
    url: url("990.001"),
    summary: "A deadline landing on a Sunday or legal holiday moves to the next secular day.",
    text:
      "If the last day within which an act is to be done or proceeding had or taken falls on a Sunday " +
      "or legal holiday the act may be done or the proceeding had or taken on the next secular day.",
  },
  "990.001(4)(c)": {
    cite: "Wis. Stat. s. 990.001(4)(c)",
    url: url("990.001"),
    summary:
      "A filing with a government office that lands on a Saturday when the office has no Saturday hours moves to the next day that is not a Sunday or legal holiday.",
  },
  "990.001(4)(d)": {
    cite: "Wis. Stat. s. 990.001(4)(d)",
    url: url("990.001"),
    summary: "The day the triggering event occurred is excluded from the computation.",
    text:
      "Regardless of whether the time limited in any statute for the taking of any proceeding or the " +
      "doing of an act is measured from an event or from the date or day on which such event occurs, " +
      "the day on which such event took place shall be excluded in the computation of such time.",
  },

  "995.20": {
    cite: "Wis. Stat. s. 995.20",
    url: url("995.20"),
    summary: "The list of Wisconsin legal holidays.",
  },
};

/**
 * Look up a citation by key.
 * @param {keyof typeof CITATIONS} key
 */
export function cite(key) {
  const entry = CITATIONS[key];
  if (!entry) throw new RangeError(`Unknown citation key: ${key}`);
  return { key, ...entry };
}
