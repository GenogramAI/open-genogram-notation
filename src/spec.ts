/**
 * Open Genogram Notation 1.0: the normative text that the /notation page, the validator
 * (validate.ts), the MCP server and the standalone package share. Rule ids are stable:
 * never renumber or reuse one; retire it instead (see VERSIONING).
 */
import { SYMBOL_LIST, NOTATION_VERSION, NOTATION_DATE, type DatasetSymbol } from './format.js';

export const SPEC_TITLE = 'Open Genogram Notation';
export const SPEC_SHORT = 'OGN';
export const LICENSE_NAME = 'CC BY 4.0';
export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const ATTRIBUTION_TEXT = 'Open Genogram Notation by GenogramAI (https://genogramai.com/notation), licensed CC BY 4.0.';
export const NON_AFFILIATION =
  'The Core level follows the conventions described by McGoldrick, Gerson and Petry in Genograms: Assessment and Treatment (W. W. Norton). ' +
  'Open Genogram Notation is a joint effort by GenogramAI and OpenGenogram, independent products that are not affiliated with or endorsed by the authors or the publisher.';

export const CORE_IDS = SYMBOL_LIST.filter(s => s.notation === 'standard').map(s => s.id);
export const EXTENDED_IDS = SYMBOL_LIST.filter(s => s.notation === 'extended').map(s => s.id);

export const CONFORMANCE = [
  {
    level: 'Core',
    summary: 'The classic genogram conventions. A chart is Core-conformant when every symbol it draws is a Core symbol, drawn as specified, and it follows the drawing rules (L), accessibility rules (A) and carries a key (K).',
    covers: 'Person shapes, life status, pregnancy and losses, marriage, separation, divorce, remarriage, cohabitation, affairs, biological, adopted and foster children, twins, the index person, the classic emotional lines (close, fused, hostile, distant, cutoff, abuse, focus, caretaking) and classic medical shading.',
  },
  {
    level: 'Extended',
    summary: 'Core plus the modern additions. A chart is Extended-conformant when it is Core-conformant except that it may also draw Extended symbols, each listed in its key.',
    covers: 'Intersex and unknown-gender symbols, sexual-orientation markers, step, surrogate and egg-donor child lines, dating, engagement, life partners, ended unmarried couples, annulment and widowhood, chosen and other family links, 26 further emotional lines, recovery and suspected shading in the quadrant view, 22 colour-coded medical categories, heritage fill patterns, religion, education, social class and immigration markers.',
  },
] as const;

export interface RuleText { id: string; title: string; text: string }

/** Layout and drawing rules (normative). */
export const LAYOUT_RULES: RuleText[] = [
  { id: 'L1', title: 'Generations in rows', text: 'Each generation sits on its own horizontal row, oldest at the top. Partners share a row. A person never appears on a row above their parent.' },
  { id: 'L2', title: 'Birth order', text: 'Siblings run oldest to youngest from left to right along the sibship line. A sibling who partners into another family drawn on the chart may move to the end of the sibship nearest that partner.' },
  { id: 'L3', title: 'Partner placement', text: 'In a male-female couple the male is usually drawn on the left. A person with two partners sits between them, earlier partner on the left. With three or more, partners run outward in date order and the longer partner lines drop below the nearer ones.' },
  { id: 'L4', title: 'Partner lines', text: 'A partner line joins the two partners at the height of the symbols. Its style (solid, dashed, dotted, thickness) gives the type; marks across its midpoint (slash, double slash, X) give separation, divorce and widowhood. Dates go on the line: m. 1975, s. 1988, d. 1990.' },
  { id: 'L5', title: 'Child lines', text: 'Children hang from a vertical line dropped from the midpoint of their parents\' partner line to a horizontal sibship line, then a vertical line to each child. A child of one parent hangs from that parent. The style of the child\'s own vertical line gives the connection (biological, adopted, foster, step, donor, surrogate).' },
  { id: 'L6', title: 'Twins', text: 'Twins share one point on the sibship line and branch to each twin in a V. Identical twins have a bar across the V.' },
  { id: 'L7', title: 'Pregnancy and losses', text: 'A pregnancy (triangle), miscarriage (small filled circle), abortion (small X) or stillbirth (small crossed symbol) hangs from the parents like a child, in birth order.' },
  { id: 'L8', title: 'Index person', text: 'Mark exactly one index person (the client, identified patient or focus person) with the index marker: a ring or double outline just outside the symbol.' },
  { id: 'L9', title: 'Names, dates and ages', text: 'The name goes below the symbol, then the birth and death years (1940-2015, or b. 1980). The current age, or the age at death, goes inside the symbol. A deceased person carries an X; when the age is written inside, the X is cut back to corner ticks.' },
  { id: 'L10', title: 'Emotional lines', text: 'Emotional relationship lines run directly between the two people, drawn over the family structure so they never replace a partner or child line. Directed lines (abuse, focus, caretaking, influence) end in an arrowhead at the person acted on.' },
  { id: 'L11', title: 'Medical shading', text: 'Classic view: a serious physical or mental illness fills the left half of the symbol and alcohol or drug abuse the bottom half (both: three quarters). Suspected conditions are striped; in recovery or remission, the lower-left quarter is filled with a line toward the empty side. Quadrant view: one corner per condition, in the order listed.' },
  { id: 'L12', title: 'Households', text: 'People who live together may be enclosed in a dashed outline (household) or a dotted outline (temporary household, such as foster care).' },
];

/** Accessibility rules (normative). */
export const ACCESSIBILITY_RULES: RuleText[] = [
  { id: 'A1', title: 'Never colour alone', text: 'Every meaning a colour carries must also be carried by shape, line pattern, mark or text: line strands, dashes, zigzags, mid-line marks and arrowheads are the meaning; colour only reinforces it. Two symbols that differ only in colour must be told apart by a label on the chart.' },
  { id: 'A2', title: 'Pattern fallbacks', text: 'Medical conditions carry a label (conditions[].label) when more than one category is drawn, because categories in the classic view differ only in colour. Heritage uses fill patterns, never colour. Suspected and recovery states use stripes and lines, not lighter tints alone.' },
  { id: 'A3', title: 'Print and greyscale safety', text: 'A chart must stay readable printed in black and white: line styles stay distinguishable without colour, fills keep at least 3:1 contrast against white, and text is at least 9 pt at print size.' },
  { id: 'A4', title: 'Minimum stroke weights', text: 'Person outlines are at least 1.5 px at a 40 px symbol (2 px recommended). Structural lines are at least 1 px, emotional lines at least 1.5 px. Scale them with the symbol.' },
  { id: 'A5', title: 'Text alternatives', text: 'A digital chart carries a title and a text description (SVG <title> and <desc>, or alt text) naming the family and the index person. The key lists symbols with words, not only pictures.' },
  { id: 'A6', title: 'Privacy by default', text: 'Charts shared outside a clinical record should use first names or initials, and leave out notes, causes of death and diagnoses that the family did not agree to share.' },
];

/** Key (legend) rules (normative). */
export const KEY_RULES: RuleText[] = [
  { id: 'K1', title: 'A key is required', text: 'Every chart that is shared, printed or published carries a key.' },
  { id: 'K2', title: 'Only what is used', text: 'The key lists every symbol, line and shading the chart uses, and only those, each with its name.' },
  { id: 'K3', title: 'Extensions are named', text: 'Extended symbols appear in the key like Core ones. A chart may add a line "Open Genogram Notation 1.0" to say which notation it follows.' },
];

export type Severity = 'error' | 'warning' | 'info';
export interface LintRule { id: string; severity: Severity; title: string; text: string; spec?: string }

/** Conformance checks run by validate_genogram (MCP) and validateGenogram(). */
export const LINT_RULES: LintRule[] = [
  { id: 'GN-100', severity: 'error', title: 'Schema', text: 'The document must match the Genogram JSON 1.0 schema.' },
  { id: 'GN-101', severity: 'error', title: 'Duplicate id', text: 'Person ids are unique.' },
  { id: 'GN-102', severity: 'error', title: 'Unknown person', text: 'Every reference (partners, parents, children, relationships, groups, triangles, indexPerson) names a person in people.' },
  { id: 'GN-103', severity: 'error', title: 'Unknown symbol id', text: 'Symbol ids exist in the notation and belong to the field they are used in (a partner line id in partnerships, a child connection id in children, and so on).' },
  { id: 'GN-104', severity: 'error', title: 'Self link', text: 'A partnership, child link or relationship joins two different people.' },
  { id: 'GN-105', severity: 'warning', title: 'Index person', text: 'A genogram marks exactly one index person (L8).', spec: 'L8' },
  { id: 'GN-201', severity: 'error', title: 'Divorce without a marriage', text: 'A divorce, annulment, remarriage or widowhood belongs to a couple that married: it cannot be an event of a dating, engaged or cohabiting couple that never married.' },
  { id: 'GN-202', severity: 'warning', title: 'Duplicate couple', text: 'Two people have one partnership. Record later changes (divorce, reconciliation, remarriage) as events of that partnership.' },
  { id: 'GN-203', severity: 'warning', title: 'Event order', text: 'Couple events are listed in date order, and none happens before both partners were born or after either died.' },
  { id: 'GN-301', severity: 'error', title: 'Child of a non-couple', text: 'A child with two parents hangs from their partner line, so the two parents must have a partnership (use relationship-unknown if their relationship is not known).', spec: 'L5' },
  { id: 'GN-302', severity: 'error', title: 'Impossible family', text: 'Nobody is their own ancestor, and a person is not a parent of their own partner\'s parent in a loop.' },
  { id: 'GN-303', severity: 'warning', title: 'Two sets of birth parents', text: 'A child has one set of biological parents; other parents are adoptive, foster, step, donor or surrogate links.' },
  { id: 'GN-304', severity: 'error', title: 'Loss with descendants', text: 'A pregnancy, miscarriage, abortion or stillbirth has no partners or children.', spec: 'L7' },
  { id: 'GN-305', severity: 'warning', title: 'Twins', text: 'A twin group has at least two people with the same parents and the same birth year.', spec: 'L6' },
  { id: 'GN-401', severity: 'error', title: 'Impossible dates', text: 'Death is not before birth; a status of deceased goes with any death date given, and a death date means the status is deceased.' },
  { id: 'GN-402', severity: 'warning', title: 'Parent age', text: 'A child is born when each parent is between 12 and 70 years old, and not more than a year after a parent died.' },
  { id: 'GN-403', severity: 'warning', title: 'Future date', text: 'No date is later than the document\'s asOf date.' },
  { id: 'GN-404', severity: 'warning', title: 'Implausible age', text: 'Ages stay under 120.' },
  { id: 'GN-501', severity: 'warning', title: 'Colour-only distinction', text: 'Two symbols on the chart that differ only in colour (several medical categories in the classic view, or emotional lines that share a pattern) need text labels to tell them apart.', spec: 'A1' },
  { id: 'GN-502', severity: 'warning', title: 'Pet without an owner', text: 'A pet is linked to its owner with link-pet-owner and has no children.' },
  { id: 'GN-503', severity: 'info', title: 'Large chart', text: 'Charts over 40 people stay valid but are easier to read split into family-of-origin views.' },
  { id: 'GN-601', severity: 'error', title: 'Missing key items', text: 'When the document lists legend.items, the list includes every symbol the chart draws.', spec: 'K2' },
  { id: 'GN-602', severity: 'warning', title: 'Key turned off', text: 'legend.show is false. A shared or printed chart must carry a key.', spec: 'K1' },
];
export const LINT_BY_ID = new Map(LINT_RULES.map(r => [r.id, r]));

export const VERSIONING = [
  'Open Genogram Notation uses MAJOR.MINOR versions. 1.x releases only add: new symbol ids, new optional Genogram JSON fields, new lint rules at warning or info level.',
  'A symbol id, once published, never changes meaning and is never reused. A symbol that should no longer be drawn is marked deprecated (legacy: true in the dataset) for at least one minor version and stays valid in documents.',
  'Removing an id, changing what an id means, or making an optional field required needs a new major version, published at a new permalink (/notation/v2) with a migration table. /notation/v1 stays online unchanged.',
  'Renderers may change how a symbol looks (stroke weight, spacing) within the drawing description in the dataset; the meaning and the description stay fixed within a major version.',
];

export const CHANGELOG = [
  { version: '1.0', date: NOTATION_DATE, notes: `First public release: ${SYMBOL_LIST.length} symbol ids in 17 categories, Core and Extended conformance levels, layout, accessibility and key rules, Genogram JSON 1.0 with a JSON Schema, ${LINT_RULES.length} conformance checks, reference renderer and MCP tools (render_genogram, validate_genogram).` },
  { version: '1.0.1', date: '2026-12-03', notes: 'Symbol drawing fixes, no id or meaning changes. Religion badges are now vector marks or short letters instead of Unicode glyphs, larger, and distinct per id (Catholic no longer repeats the Christian cross; non-practicing no longer shows a cross). Education badges are larger pills; primary is PRI instead of the US-only K5. Classic recovery and remission lines are bold cased bars, suspected stripes are heavier, and the suspected quadrant has a dashed outline, so every medical variant reads in greyscale. The immigration squiggle is a vector path.' },
  { version: '1.0.2', date: '2026-12-03', notes: 'Drawings aligned with the GenogramAI editor, no id or meaning changes. Religion is a small pale badge at the top left of the symbol with an indigo icon (the editor\'s own icons: a rounded cross, Catholic cross with a ring, Om, Khanda, sparkles and so on, all embedded as vectors); Religion: None draws no badge; non-practicing is a dashed grey ring with the icon faded. Education is a round badge at the bottom right in the editor\'s colours and codes (K5 for primary). The social class $ scale sits on the bottom left corner of the symbol. Heritage fills use the editor\'s own pattern tiles (direction, density and line weight), split left/right for two heritages and into pie sectors for three or more. Recovery lines are plain lines in the condition colour, suspected stripes use the editor\'s pattern, and the suspected quadrant has no outline. Unknown, other and pet diamonds, the pregnancy triangle, the trans inner shapes and the orientation triangle use the editor\'s sizes. Parentless siblings get the sibling bracket; a birth parent with no other ties is drawn small beside the child with a straight line; pets sit beside their owner. Labels add the editor\'s grey second line (condition, heritage, orientation, education level, class, religion) and losses are labelled like everyone else. Relationship lines run to the symbol outline.' },
];

/** Classic convention names where they differ from the editor's label (descriptive use only). */
const CLASSIC_NAME: Record<string, string> = {
  'person-male': 'Male', 'person-female': 'Female', 'person-pet': 'Pet',
  'status-deceased': 'Death', 'status-miscarriage': 'Miscarriage (spontaneous abortion)', 'status-abortion': 'Induced abortion',
  'marker-index-person': 'Index person (identified patient)', 'marker-index-person-filled': 'Index person (identified patient)',
  'marker-orientation-lgbq': 'Lesbian, gay or bisexual', 'relationship-marriage': 'Marriage', 'relationship-separation': 'Marital separation',
  'relationship-divorce': 'Divorce', 'relationship-remarriage': 'Remarriage', 'relationship-cohabitation': 'Living together (cohabitation)',
  'relationship-affair': 'Affair / secret relationship', 'relationship-reconciled': 'Reconciliation',
  'child-adopted': 'Adopted child', 'child-foster': 'Foster child', 'child-biological': 'Biological child', 'child-sperm-donor': 'Donor insemination',
  'twins-fraternal': 'Fraternal twins', 'twins-identical': 'Identical twins',
  'emotional-close': 'Close', 'emotional-fused': 'Fused', 'emotional-hostile': 'Hostile', 'emotional-close-hostile': 'Close-hostile',
  'emotional-distant': 'Distant / poor', 'emotional-estranged': 'Cutoff / estranged', 'emotional-cutoff-repaired': 'Cutoff repaired',
  'emotional-abuse-physical': 'Physical abuse', 'emotional-abuse-emotional': 'Emotional abuse', 'emotional-abuse-sexual': 'Sexual abuse',
  'emotional-focused-on': 'Focused on', 'emotional-focused-on-negatively': 'Focused on negatively', 'emotional-caretaker': 'Caretaker',
  'emotional-connected': 'Relationship line',
  'medical-shading-illness': 'Physical or mental illness', 'medical-shading-substance': 'Alcohol or drug abuse',
  'medical-shading-both': 'Illness and substance abuse', 'medical-shading-suspected': 'Suspected', 'medical-shading-remission': 'Illness in remission',
  'medical-shading-substance-recovery': 'In recovery from substance abuse', 'annotation-household': 'Household boundary',
  'annotation-emotional-triangle': 'Triangle', 'link-pet-owner': 'Pet', 'link-birth-parents': 'Birth parents', 'link-lived-with': 'Lived with',
};

/** NSGC pedigree equivalents (Bennett et al., NSGC standardized pedigree nomenclature, 2008 and 2022 update). */
const NSGC: Record<string, string> = {
  'person-male': 'Male (square)', 'person-female': 'Female (circle)', 'person-unknown': 'Sex not specified (diamond)',
  'person-nonbinary': 'Non-binary: diamond, with AMAB/AFAB/UAAB below when relevant',
  'person-trans-male': 'Square (gender identity) with AFAB below', 'person-trans-female': 'Circle (gender identity) with AMAB below',
  'person-intersex': 'Symbol for gender identity, with DSD/VSC noted', 'person-other': 'Diamond (gender not specified)',
  'status-deceased': 'Deceased: diagonal slash (never an X), d. age below', 'status-pregnancy': 'Pregnancy: P inside the symbol',
  'status-miscarriage': 'SAB: small triangle', 'status-abortion': 'TOP: small triangle with a slash', 'status-stillbirth': 'SB: symbol with a slash, SB below',
  'marker-index-person': 'Proband: arrow with P', 'marker-index-person-filled': 'Proband: arrow with P',
  'relationship-marriage': 'Relationship line', 'relationship-life-partner': 'Relationship line', 'relationship-cohabitation': 'Relationship line',
  'relationship-separation': 'Relationship no longer exists: double slash', 'relationship-divorce': 'Relationship no longer exists: double slash',
  'relationship-physical-separation': 'Relationship no longer exists: double slash', 'relationship-annulment': 'Relationship no longer exists: double slash',
  'child-biological': 'Line of descent (solid)', 'child-adopted': 'Adopted in: brackets around the symbol, dashed line to adoptive parents',
  'child-foster': 'Dashed line of descent (non-biological)', 'child-step': 'Dashed line of descent (non-biological)',
  'child-sperm-donor': 'Donor: D inside the donor\'s symbol', 'child-egg-donor': 'Donor: D inside the donor\'s symbol', 'child-surrogate': 'Gestational carrier: S inside the symbol',
  'twins-fraternal': 'Dizygotic twins: branches from one point', 'twins-identical': 'Monozygotic twins: bar between the branches',
  'link-sibling': 'Sibship line', 'link-birth-parents': 'Line of descent to the biological parents (adopted out)',
  'medical-shading-illness': 'Affected: filled (fill defined in the key)', 'medical-quadrants': 'Several conditions: symbol partitioned, one section each',
  'medical-shading-suspected': 'Presymptomatic or carrier: a pattern defined in the key (not equivalent)',
};

export interface CrosswalkRow { id: string; name: string; category: string; level: 'Core' | 'Extended'; classic: string; nsgc: string; url: string; legacy?: boolean }
export const CROSSWALK: CrosswalkRow[] = SYMBOL_LIST.map((s: DatasetSymbol) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  level: s.notation === 'standard' ? 'Core' : 'Extended',
  classic: s.notation === 'standard' ? (CLASSIC_NAME[s.id] ?? s.name) : '',
  nsgc: NSGC[s.id] ?? '',
  url: s.url,
  ...(s.legacy ? { legacy: true } : {}),
}));

export const CITATION = {
  apa: `GenogramAI. (2026). Open Genogram Notation (Version ${NOTATION_VERSION}) [Standard and dataset]. https://genogramai.com/notation/v1. https://doi.org/10.5281/zenodo.24801618`,
  bibtex: `@misc{genogramai_ogn_2026,\n  author       = {{GenogramAI}},\n  title        = {Open Genogram Notation},\n  version      = {${NOTATION_VERSION}},\n  year         = {2026},\n  month        = dec,\n  howpublished = {\\url{https://genogramai.com/notation/v1}},\n  doi          = {10.5281/zenodo.24801618},\n  note         = {Symbol dataset, Genogram JSON 1.0 format and conformance rules. Licensed CC BY 4.0}\n}`,
};
