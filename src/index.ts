/**
 * genogram-notation: Open Genogram Notation 1.0 as a package.
 *
 * Symbol dataset, Genogram JSON 1.0 schema, validator, reference SVG renderer and the spec as
 * Markdown. Spec: https://genogramai.com/notation
 *
 * Code: MIT. Data, spec and symbols: CC BY 4.0 (see LICENSE).
 */
import dataset from './data/genogram-symbols.json' with { type: 'json' };

export { dataset };
export {
  SYMBOL_LIST, SYMBOL_BY_ID, IDS, GENOGRAM_SCHEMA,
  NOTATION_VERSION, NOTATION_DATE, NOTATION_URL, NOTATION_V1_URL, SCHEMA_URL, FORMAT_NAME, FORMAT_VERSION, CREDIT_LINE,
  type DatasetSymbol, type GenogramDoc, type GPerson, type GPartnership, type GChild, type GRelationship,
  type GGroup, type GTriangle, type GEvent, type GDate,
} from './format.js';
export { validateGenogram, symbolsUsedBy, type Issue, type ValidationResult } from './validate.js';
export { renderGenogram, type RenderOptions, type RenderResult } from './render.js';
export { specMarkdown } from './specMarkdown.js';
export { toGedcom7, gedcomDate, gedcomPeriod, GEDCOM_EXTENSIONS, GEDCOM_EXT_BASE, type GedcomOptions, type GedcomExtension } from './gedcom.js';
export {
  SPEC_TITLE, LICENSE_NAME, LICENSE_URL, ATTRIBUTION_TEXT, NON_AFFILIATION, CORE_IDS, EXTENDED_IDS,
  LINT_RULES, CROSSWALK, CITATION,
} from './spec.js';
