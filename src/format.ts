/**
 * Genogram JSON 1.0: an open interchange format for a whole genogram, built on the
 * Open Genogram Notation symbol ids (src/data/genogram-symbols.json).
 *
 * Spec: https://genogramai.com/notation#genogram-json
 * Schema: https://genogramai.com/schemas/genogram/v1.json (JSON Schema draft 2020-12, built below
 * from the symbol dataset so the allowed ids can never drift from the notation).
 *
 * Pure module (no Next.js imports): shared by the schema route, the validator, the renderer,
 * the MCP server and the standalone `genogram-notation` package.
 */
import dataset from './data/genogram-symbols.json' with { type: 'json' };

export const NOTATION_VERSION = '1.0';
export const NOTATION_DATE = '2026-12-03';
export const NOTATION_URL = 'https://genogramai.com/notation';
export const NOTATION_V1_URL = 'https://genogramai.com/notation/v1';
export const SCHEMA_URL = 'https://genogramai.com/schemas/genogram/v1.json';
export const FORMAT_NAME = 'genogram-json';
export const FORMAT_VERSION = '1.0';
export const EDITOR_TRY_URL = 'https://app.genogramai.com/try';
export const CREDIT_LINE = 'Drawn in Open Genogram Notation 1.0 (genogramai.com/notation), CC BY 4.0, GenogramAI.';

export interface DatasetSymbol {
  id: string; name: string; category: string; group?: string; appValue?: string; meaning: string; drawing: string;
  style?: Record<string, any> | null; notation: 'standard' | 'extended'; url: string; svg: string; legacy?: boolean;
}
export const SYMBOL_LIST = (dataset as unknown as { symbols: DatasetSymbol[] }).symbols;
export const SYMBOL_BY_ID = new Map(SYMBOL_LIST.map(s => [s.id, s]));
const idsOf = (cat: string, except: string[] = []) => SYMBOL_LIST.filter(s => s.category === cat && !except.includes(s.id)).map(s => s.id);

/** Allowed symbol ids per field, straight from the dataset. */
export const IDS = {
  person: idsOf('person'),
  status: idsOf('status'),
  partnership: [...idsOf('partner'), ...idsOf('couple-status')],
  child: idsOf('child'),
  twin: idsOf('twins'),
  // link-lived-with lives on child links (livedWith); institution boxes are reserved for a later version.
  relationship: [...idsOf('emotional'), ...idsOf('family-link', ['link-lived-with', 'link-institution'])],
  condition: idsOf('medical-category'),
  heritage: idsOf('heritage'),
  religion: idsOf('religion', ['religion-non-practicing']),
  socialClass: idsOf('social-class'),
  education: idsOf('education'),
  immigration: idsOf('immigration'),
  group: ['annotation-household', 'annotation-temporary-household'],
};

export const ORIENTATIONS = ['heterosexual', 'gay', 'lesbian', 'bisexual', 'asexual', 'pansexual', 'queer', 'unknown'] as const;
export const QUALIFIERS = ['about', 'before', 'after', 'estimated'] as const;
export const COUPLE_EVENTS = ['married', 'separated', 'divorced', 'reconciled', 'remarried', 'widowed', 'affair_start', 'affair_end'] as const;
export const CONDITION_STATUSES = ['active', 'recovery', 'suspected'] as const;

// ------------------------------------------------------------------ types ----

export type GDate = string; // "YYYY", "YYYY-MM" or "YYYY-MM-DD"
export interface GEvent { date?: GDate; qualifier?: (typeof QUALIFIERS)[number]; place?: string }
export interface GPerson {
  id: string;
  name?: string;
  firstName?: string; lastName?: string; maidenName?: string; nickname?: string;
  symbol: string;
  status?: string;
  birth?: GEvent;
  death?: GEvent & { cause?: string; age?: number };
  age?: number;
  orientation?: (typeof ORIENTATIONS)[number];
  conditions?: { type: string; label?: string; status?: (typeof CONDITION_STATUSES)[number] }[];
  heritage?: { type: string; label: string }[];
  religion?: { type: string; detail?: string; practicing?: boolean }[];
  socialClass?: string;
  education?: string;
  immigration?: string;
  occupation?: string;
  location?: string;
  notes?: string;
  twin?: { group: string; type: string };
  childless?: boolean;
  species?: string;
  layout?: { generation?: number; order?: number; x?: number; y?: number };
  extensions?: Record<string, unknown>;
}
export interface GPartnership {
  id?: string;
  partners: [string, string];
  type: string;
  events?: { type: (typeof COUPLE_EVENTS)[number]; date?: GDate; qualifier?: (typeof QUALIFIERS)[number] }[];
  label?: string;
}
export interface GChild {
  child: string;
  parents: string[];
  type?: string;
  since?: GDate;
  livedWith?: { from?: GDate; to?: GDate }[];
}
export interface GRelationship { from: string; to: string; type: string; label?: string; since?: GDate; until?: GDate }
export interface GGroup { type: string; members: string[]; label?: string; since?: GDate; until?: GDate }
export interface GTriangle { members: [string, string, string]; label?: string }
export interface GenogramDoc {
  $schema?: string;
  format: 'genogram-json';
  version: string;
  notation?: string;
  title?: string;
  description?: string;
  asOf?: GDate;
  indexPerson?: string;
  medicalStyle?: 'classic' | 'quadrants';
  people: GPerson[];
  partnerships?: GPartnership[];
  children?: GChild[];
  relationships?: GRelationship[];
  groups?: GGroup[];
  triangles?: GTriangle[];
  legend?: { show?: boolean; title?: string; items?: string[] };
  extensions?: Record<string, unknown>;
}

// ----------------------------------------------------------------- schema ----

const DATE = '^[0-9]{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12][0-9]|3[01]))?)?$';
const ID_PATTERN = '^[A-Za-z0-9_.:-]{1,64}$';
const str = (max: number, description?: string) => ({ type: 'string', maxLength: max, ...(description ? { description } : {}) });
const enumOf = (ids: string[], description: string) => ({ type: 'string', enum: ids, description });

/** JSON Schema (draft 2020-12) for Genogram JSON 1.0. */
export const GENOGRAM_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: SCHEMA_URL,
  title: 'Genogram JSON 1.0',
  description:
    'An open interchange format for a whole genogram: people, partnerships, children, emotional relationships, medical conditions, heritage and households, ' +
    `referencing the stable symbol ids of Open Genogram Notation ${NOTATION_VERSION} (${NOTATION_URL}). License: CC BY 4.0, GenogramAI (genogramai.com).`,
  type: 'object',
  required: ['format', 'version', 'people'],
  additionalProperties: false,
  properties: {
    $schema: { type: 'string', format: 'uri' },
    format: { const: FORMAT_NAME, description: 'Always "genogram-json".' },
    version: { type: 'string', pattern: '^1\\.[0-9]+$', description: 'Format version. Readers of 1.x accept any 1.y document and ignore fields they do not know inside "extensions".' },
    notation: { type: 'string', format: 'uri', description: `Notation the symbol ids come from. Default ${NOTATION_V1_URL}.` },
    title: str(200),
    description: str(4000),
    asOf: { $ref: '#/$defs/date', description: 'The date the genogram describes. Ages of living people are counted to this date. Leave out for no computed ages.' },
    indexPerson: { $ref: '#/$defs/id', description: 'Id of the index person (identified patient, client or focus person).' },
    medicalStyle: { enum: ['classic', 'quadrants'], description: 'How conditions are shaded: classic (illness = left half, substance = bottom half; the default) or quadrants (one corner per condition).' },
    people: { type: 'array', minItems: 1, maxItems: 500, items: { $ref: '#/$defs/person' } },
    partnerships: { type: 'array', maxItems: 1000, items: { $ref: '#/$defs/partnership' } },
    children: { type: 'array', maxItems: 2000, items: { $ref: '#/$defs/childLink' } },
    relationships: { type: 'array', maxItems: 2000, items: { $ref: '#/$defs/relationship' } },
    groups: { type: 'array', maxItems: 200, items: { $ref: '#/$defs/group' } },
    triangles: { type: 'array', maxItems: 200, items: { $ref: '#/$defs/triangle' } },
    legend: {
      type: 'object', additionalProperties: false,
      properties: {
        show: { type: 'boolean', description: 'Draw the key. Default true. A conforming chart that is shared or printed must carry a key.' },
        title: str(120),
        items: { type: 'array', maxItems: 300, items: { type: 'string', pattern: '^[a-z0-9-]+$' }, description: 'Symbol ids the key lists. Leave out to list exactly the symbols the chart uses.' },
      },
    },
    extensions: { $ref: '#/$defs/extensions' },
  },
  $defs: {
    id: { type: 'string', pattern: ID_PATTERN },
    date: { type: 'string', pattern: DATE, description: 'YYYY, YYYY-MM or YYYY-MM-DD.' },
    qualifier: { enum: [...QUALIFIERS] },
    extensions: { type: 'object', description: 'Vendor data, namespaced by reverse domain (e.g. "com.example": {...}). Readers ignore what they do not know.' },
    event: {
      type: 'object', additionalProperties: false,
      properties: { date: { $ref: '#/$defs/date' }, qualifier: { $ref: '#/$defs/qualifier' }, place: str(200) },
    },
    person: {
      type: 'object',
      required: ['id', 'symbol'],
      additionalProperties: false,
      properties: {
        id: { $ref: '#/$defs/id' },
        name: str(120, 'Name as written on the chart.'),
        firstName: str(80), lastName: str(80), maidenName: str(80), nickname: str(80),
        symbol: enumOf(IDS.person, 'Person symbol (gender) id.'),
        status: enumOf(IDS.status, 'Life status id. Default status-alive.'),
        birth: { $ref: '#/$defs/event' },
        death: {
          type: 'object', additionalProperties: false,
          properties: { date: { $ref: '#/$defs/date' }, qualifier: { $ref: '#/$defs/qualifier' }, place: str(200), cause: str(200), age: { type: 'integer', minimum: 0, maximum: 130 } },
        },
        age: { type: 'integer', minimum: 0, maximum: 130, description: 'Age when no birth date is known (at asOf, or at death).' },
        orientation: { enum: [...ORIENTATIONS] },
        conditions: {
          type: 'array', maxItems: 12,
          items: {
            type: 'object', required: ['type'], additionalProperties: false,
            properties: { type: enumOf(IDS.condition, 'Medical category id.'), label: str(120), status: { enum: [...CONDITION_STATUSES] } },
          },
        },
        heritage: {
          type: 'array', maxItems: 6,
          items: { type: 'object', required: ['type', 'label'], additionalProperties: false, properties: { type: enumOf(IDS.heritage, 'Heritage fill pattern id.'), label: str(80) } },
        },
        religion: {
          type: 'array', maxItems: 4,
          items: { type: 'object', required: ['type'], additionalProperties: false, properties: { type: enumOf(IDS.religion, 'Religion id.'), detail: str(120), practicing: { type: 'boolean' } } },
        },
        socialClass: enumOf(IDS.socialClass, 'Social class id.'),
        education: enumOf(IDS.education, 'Education level id.'),
        immigration: enumOf(IDS.immigration, 'Immigration marker id.'),
        occupation: str(120), location: str(200), notes: str(4000),
        twin: {
          type: 'object', required: ['group', 'type'], additionalProperties: false,
          properties: { group: { $ref: '#/$defs/id' }, type: enumOf(IDS.twin, 'Twin type id.') },
        },
        childless: { type: 'boolean' },
        species: str(80, 'For pets.'),
        layout: {
          type: 'object', additionalProperties: false, description: 'Optional layout hints. Renderers may ignore them.',
          properties: { generation: { type: 'integer', minimum: -20, maximum: 40 }, order: { type: 'number' }, x: { type: 'number' }, y: { type: 'number' } },
        },
        extensions: { $ref: '#/$defs/extensions' },
      },
    },
    partnership: {
      type: 'object', required: ['partners', 'type'], additionalProperties: false,
      properties: {
        id: { $ref: '#/$defs/id' },
        partners: { type: 'array', minItems: 2, maxItems: 2, items: { $ref: '#/$defs/id' } },
        type: enumOf(IDS.partnership, 'Partner line id: the couple\'s current state.'),
        events: {
          type: 'array', maxItems: 20,
          items: {
            type: 'object', required: ['type'], additionalProperties: false,
            properties: { type: { enum: [...COUPLE_EVENTS] }, date: { $ref: '#/$defs/date' }, qualifier: { $ref: '#/$defs/qualifier' } },
          },
        },
        label: str(200),
      },
    },
    childLink: {
      type: 'object', required: ['child', 'parents'], additionalProperties: false,
      properties: {
        child: { $ref: '#/$defs/id' },
        parents: { type: 'array', minItems: 1, maxItems: 2, items: { $ref: '#/$defs/id' }, description: 'One parent, or two parents who are partners.' },
        type: enumOf(IDS.child, 'Child connection id. Default child-biological.'),
        since: { $ref: '#/$defs/date', description: 'Adoption, foster or step date.' },
        livedWith: {
          type: 'array', maxItems: 10,
          items: { type: 'object', additionalProperties: false, properties: { from: { $ref: '#/$defs/date' }, to: { $ref: '#/$defs/date' } } },
        },
      },
    },
    relationship: {
      type: 'object', required: ['from', 'to', 'type'], additionalProperties: false,
      properties: {
        from: { $ref: '#/$defs/id' },
        to: { $ref: '#/$defs/id', description: 'For directed lines (abuse, focus, caretaking, influence) the person acted on.' },
        type: enumOf(IDS.relationship, 'Emotional relationship or family link id.'),
        label: str(200), since: { $ref: '#/$defs/date' }, until: { $ref: '#/$defs/date' },
      },
    },
    group: {
      type: 'object', required: ['type', 'members'], additionalProperties: false,
      properties: {
        type: enumOf(IDS.group, 'Household outline id.'),
        members: { type: 'array', minItems: 1, maxItems: 100, items: { $ref: '#/$defs/id' } },
        label: str(120), since: { $ref: '#/$defs/date' }, until: { $ref: '#/$defs/date' },
      },
    },
    triangle: {
      type: 'object', required: ['members'], additionalProperties: false,
      properties: { members: { type: 'array', minItems: 3, maxItems: 3, items: { $ref: '#/$defs/id' } }, label: str(120) },
    },
  },
} as const;

// ------------------------------------------------------------- utilities ----

export const yearOf = (d?: string): number | undefined => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : undefined);
/** Comparable number for a partial date: 1950 -> 1950.0, 1950-06 -> 1950.42, 1950-06-15 -> 1950.45 */
export const dateNum = (d?: string): number | undefined => {
  if (!d || !/^\d{4}/.test(d)) return undefined;
  const [y, m, day] = d.split('-').map(Number);
  return y + ((m || 1) - 1) / 12 + ((day || 1) - 1) / 366;
};
export const personLabel = (p: Pick<GPerson, 'id' | 'name' | 'firstName' | 'lastName'>) =>
  p.name || [p.firstName, p.lastName].filter(Boolean).join(' ') || p.id;
