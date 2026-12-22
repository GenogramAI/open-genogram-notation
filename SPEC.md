# Open Genogram Notation 1.0

- Version: 1.0 (2026-12-03)
- Permalink: https://genogramai.com/notation/v1
- Symbol dataset: https://genogramai.com/genogram-symbols.json (177 symbols)
- Genogram JSON schema: https://genogramai.com/schemas/genogram/v1.json
- MCP server: https://genogramai.com/api/mcp
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Attribution: "Open Genogram Notation by GenogramAI (https://genogramai.com/notation), licensed CC BY 4.0."

Open Genogram Notation is an open standard for drawing genograms: stable ids for every symbol and line, two conformance levels, layout, accessibility and key rules, and Genogram JSON, an interchange format for a whole genogram.

The Core level follows the conventions described by McGoldrick, Gerson and Petry in Genograms: Assessment and Treatment (W. W. Norton). Open Genogram Notation is made by GenogramAI in collaboration with OpenGenogram. Both are independent products that are not affiliated with or endorsed by the authors or the publisher.

## 1. Conformance levels

### Core

The classic genogram conventions. A chart is Core-conformant when every symbol it draws is a Core symbol, drawn as specified, and it follows the drawing rules (L), accessibility rules (A) and carries a key (K).

Covers: Person shapes, life status, pregnancy and losses, marriage, separation, divorce, remarriage, cohabitation, affairs, biological, adopted and foster children, twins, the index person, the classic emotional lines (close, fused, hostile, distant, cutoff, abuse, focus, caretaking) and classic medical shading.

### Extended

Core plus the modern additions. A chart is Extended-conformant when it is Core-conformant except that it may also draw Extended symbols, each listed in its key.

Covers: Intersex and unknown-gender symbols, sexual-orientation markers, step, surrogate and egg-donor child lines, dating, engagement, life partners, ended unmarried couples, annulment and widowhood, chosen and other family links, 26 further emotional lines, recovery and suspected shading in the quadrant view, 22 colour-coded medical categories, heritage fill patterns, religion, education, social class and immigration markers.

Core symbols: 56. Extended symbols: 121.

## 2. Symbols

Every symbol has a stable id. Categories: `person` (9), `person-marker` (5), `status` (6), `partner` (18), `couple-status` (5), `child` (7), `twins` (2), `family-link` (6), `immigration` (2), `emotional` (40), `medical-category` (22), `medical-shading` (11), `heritage` (11), `religion` (14), `social-class` (5), `education` (10), `annotation` (4).

## 3. Layout and drawing rules

- **L1. Generations in rows.** Each generation sits on its own horizontal row, oldest at the top. Partners share a row. A person never appears on a row above their parent.
- **L2. Birth order.** Siblings run oldest to youngest from left to right along the sibship line. A sibling who partners into another family drawn on the chart may move to the end of the sibship nearest that partner.
- **L3. Partner placement.** In a male-female couple the male is usually drawn on the left. A person with two partners sits between them, earlier partner on the left. With three or more, partners run outward in date order and the longer partner lines drop below the nearer ones.
- **L4. Partner lines.** A partner line joins the two partners at the height of the symbols. Its style (solid, dashed, dotted, thickness) gives the type; marks across its midpoint (slash, double slash, X) give separation, divorce and widowhood. Dates go on the line: m. 1975, s. 1988, d. 1990.
- **L5. Child lines.** Children hang from a vertical line dropped from the midpoint of their parents' partner line to a horizontal sibship line, then a vertical line to each child. A child of one parent hangs from that parent. The style of the child's own vertical line gives the connection (biological, adopted, foster, step, donor, surrogate).
- **L6. Twins.** Twins share one point on the sibship line and branch to each twin in a V. Identical twins have a bar across the V.
- **L7. Pregnancy and losses.** A pregnancy (triangle), miscarriage (small filled circle), abortion (small X) or stillbirth (small crossed symbol) hangs from the parents like a child, in birth order.
- **L8. Index person.** Mark exactly one index person (the client, identified patient or focus person) with the index marker: a ring or double outline just outside the symbol.
- **L9. Names, dates and ages.** The name goes below the symbol, then the birth and death years (1940-2015, or b. 1980). The current age, or the age at death, goes inside the symbol. A deceased person carries an X; when the age is written inside, the X is cut back to corner ticks.
- **L10. Emotional lines.** Emotional relationship lines run directly between the two people, drawn over the family structure so they never replace a partner or child line. Directed lines (abuse, focus, caretaking, influence) end in an arrowhead at the person acted on.
- **L11. Medical shading.** Classic view: a serious physical or mental illness fills the left half of the symbol and alcohol or drug abuse the bottom half (both: three quarters). Suspected conditions are striped; in recovery or remission, the lower-left quarter is filled with a line toward the empty side. Quadrant view: one corner per condition, in the order listed.
- **L12. Households.** People who live together may be enclosed in a dashed outline (household) or a dotted outline (temporary household, such as foster care).

## 4. Accessibility rules

- **A1. Never colour alone.** Every meaning a colour carries must also be carried by shape, line pattern, mark or text: line strands, dashes, zigzags, mid-line marks and arrowheads are the meaning; colour only reinforces it. Two symbols that differ only in colour must be told apart by a label on the chart.
- **A2. Pattern fallbacks.** Medical conditions carry a label (conditions[].label) when more than one category is drawn, because categories in the classic view differ only in colour. Heritage uses fill patterns, never colour. Suspected and recovery states use stripes and lines, not lighter tints alone.
- **A3. Print and greyscale safety.** A chart must stay readable printed in black and white: line styles stay distinguishable without colour, fills keep at least 3:1 contrast against white, and text is at least 9 pt at print size.
- **A4. Minimum stroke weights.** Person outlines are at least 1.5 px at a 40 px symbol (2 px recommended). Structural lines are at least 1 px, emotional lines at least 1.5 px. Scale them with the symbol.
- **A5. Text alternatives.** A digital chart carries a title and a text description (SVG <title> and <desc>, or alt text) naming the family and the index person. The key lists symbols with words, not only pictures.
- **A6. Privacy by default.** Charts shared outside a clinical record should use first names or initials, and leave out notes, causes of death and diagnoses that the family did not agree to share.

## 5. Key (legend) rules

- **K1. A key is required.** Every chart that is shared, printed or published carries a key.
- **K2. Only what is used.** The key lists every symbol, line and shading the chart uses, and only those, each with its name.
- **K3. Extensions are named.** Extended symbols appear in the key like Core ones. A chart may add a line "Open Genogram Notation 1.0" to say which notation it follows.

## 6. Genogram JSON 1.0

A document is a JSON object with `"format": "genogram-json"`, `"version": "1.0"` and a `people` array. Every symbol field holds a symbol id from section 9. Schema: https://genogramai.com/schemas/genogram/v1.json (JSON Schema draft 2020-12).

| Field | Holds |
|---|---|
| people[] | id, name, symbol (person-*), status (status-*), birth, death, age, orientation, conditions[], heritage[], religion[], socialClass, education, immigration, twin, layout hints |
| partnerships[] | partners [a, b], type (partner line id), events[] (married, separated, divorced, reconciled, remarried, widowed, affair_start, affair_end) |
| children[] | child, parents (one, or two who are partners), type (child-*), since, livedWith[] |
| relationships[] | from, to, type (emotional-* or link-*), label. Directed lines point at "to". |
| groups[] | households: type, members[] |
| triangles[] | three members |
| indexPerson, asOf, medicalStyle, legend, extensions | document settings |

Dates are "YYYY", "YYYY-MM" or "YYYY-MM-DD" with an optional qualifier (about, before, after, estimated). Unknown data goes in `extensions`, namespaced by reverse domain.

### Mapping to the GenogramAI data model

| Genogram JSON | GenogramAI | Note |
|---|---|---|
| people[].id | PersonNode.id |  |
| people[].name, firstName, lastName, maidenName, nickname | PersonNode.name, firstName, lastName, maidenName, nickname |  |
| people[].symbol (person-*) | PersonNode.gender | person-male = Gender.MALE, person-trans-male = TRANSGENDER_MALE, person-pet = PET, ... |
| people[].status (status-*) | PersonNode.status | NodeStatus.ALIVE, DECEASED, PREGNANCY, MISCARRIAGE, ABORTION, STILLBIRTH |
| people[].birth.date / qualifier / place | birthYear, birthMonth, birthDay, birthDateQualifier, birthPlace |  |
| people[].death.date / qualifier / place / cause / age | deathYear, deathMonth, deathDay, deathDateQualifier, deathPlace, causeOfDeath, ageAtDeath |  |
| indexPerson | PersonNode.isIndex = true on that person |  |
| people[].orientation | PersonNode.sexualOrientation (upper case) |  |
| people[].conditions[] {type, label, status} | medical.modernCategories, modernLabels, modernStatuses | medical-heart = ModernMedicalCategory.HEART; status active/recovery/suspected = ACTIVE/RECOVERY/SUSPECTED |
| medicalStyle classic / quadrants | GenogramData.medicalStyle 'mcgoldrick' / 'quadrants' |  |
| people[].heritage[] {type, label} | heritage.patterns (CulturalPattern), heritage.label (comma separated) |  |
| people[].religion[] {type, detail, practicing} | religion, religionAdditional, religionDetail, religionNonPracticing |  |
| people[].socialClass, education, immigration | socialClass, educationLevel, immigrationMarker |  |
| people[].occupation, location, notes, childless, species | occupation, location, notes, isChildless, petSpecies |  |
| people[].twin {group, type} | twinData {id, type: TwinType} |  |
| people[].layout {generation, order, x, y} | generationLevel, orderIndex, x, y | Without x/y the app lays the chart out itself. |
| partnerships[] {partners, type} | RelationshipEdge {sourceId, targetId, type: RelationshipType} | relationship-*-ended = the unmarried type + ended: true; relationship-reconciled = MARRIAGE with a reconciled event |
| partnerships[].events[] | RelationshipEdge.events (CoupleEvent), marriageYear/divorceYear mirrors |  |
| children[] {child, parents, type} | one PARENT_CHILD edge per parent (source = parent, target = child), childConnectionType |  |
| children[].since, livedWith | adoptedYear, livedWith (+ showLivedWith) |  |
| relationships[] emotional-* | RelationshipEdge type ASSOCIATION with emotionalType | from = sourceId, to = targetId (arrowheads point at the target) |
| relationships[] link-pet-owner / link-sibling / link-other-association / link-birth-parents | PET_OWNER / SIBLING / OTHER_ASSOCIATION / BIRTH_PARENT edges |  |
| groups[] annotation-household / annotation-temporary-household | manualFamilyGroups with style 'household' / 'temporary' |  |
| triangles[] | PersonNode.triangles on the first member (EmotionalTriangle) |  |

## 7. Conformance checks

| Id | Severity | Check |
|---|---|---|
| GN-100 | error | **Schema.** The document must match the Genogram JSON 1.0 schema. |
| GN-101 | error | **Duplicate id.** Person ids are unique. |
| GN-102 | error | **Unknown person.** Every reference (partners, parents, children, relationships, groups, triangles, indexPerson) names a person in people. |
| GN-103 | error | **Unknown symbol id.** Symbol ids exist in the notation and belong to the field they are used in (a partner line id in partnerships, a child connection id in children, and so on). |
| GN-104 | error | **Self link.** A partnership, child link or relationship joins two different people. |
| GN-105 | warning | **Index person.** A genogram marks exactly one index person (L8). |
| GN-201 | error | **Divorce without a marriage.** A divorce, annulment, remarriage or widowhood belongs to a couple that married: it cannot be an event of a dating, engaged or cohabiting couple that never married. |
| GN-202 | warning | **Duplicate couple.** Two people have one partnership. Record later changes (divorce, reconciliation, remarriage) as events of that partnership. |
| GN-203 | warning | **Event order.** Couple events are listed in date order, and none happens before both partners were born or after either died. |
| GN-301 | error | **Child of a non-couple.** A child with two parents hangs from their partner line, so the two parents must have a partnership (use relationship-unknown if their relationship is not known). |
| GN-302 | error | **Impossible family.** Nobody is their own ancestor, and a person is not a parent of their own partner's parent in a loop. |
| GN-303 | warning | **Two sets of birth parents.** A child has one set of biological parents; other parents are adoptive, foster, step, donor or surrogate links. |
| GN-304 | error | **Loss with descendants.** A pregnancy, miscarriage, abortion or stillbirth has no partners or children. |
| GN-305 | warning | **Twins.** A twin group has at least two people with the same parents and the same birth year. |
| GN-401 | error | **Impossible dates.** Death is not before birth; a status of deceased goes with any death date given, and a death date means the status is deceased. |
| GN-402 | warning | **Parent age.** A child is born when each parent is between 12 and 70 years old, and not more than a year after a parent died. |
| GN-403 | warning | **Future date.** No date is later than the document's asOf date. |
| GN-404 | warning | **Implausible age.** Ages stay under 120. |
| GN-501 | warning | **Colour-only distinction.** Two symbols on the chart that differ only in colour (several medical categories in the classic view, or emotional lines that share a pattern) need text labels to tell them apart. |
| GN-502 | warning | **Pet without an owner.** A pet is linked to its owner with link-pet-owner and has no children. |
| GN-503 | info | **Large chart.** Charts over 40 people stay valid but are easier to read split into family-of-origin views. |
| GN-601 | error | **Missing key items.** When the document lists legend.items, the list includes every symbol the chart draws. |
| GN-602 | warning | **Key turned off.** legend.show is false. A shared or printed chart must carry a key. |

## 8. Versioning and deprecation

- Open Genogram Notation uses MAJOR.MINOR versions. 1.x releases only add: new symbol ids, new optional Genogram JSON fields, new lint rules at warning or info level.
- A symbol id, once published, never changes meaning and is never reused. A symbol that should no longer be drawn is marked deprecated (legacy: true in the dataset) for at least one minor version and stays valid in documents.
- Removing an id, changing what an id means, or making an optional field required needs a new major version, published at a new permalink (/notation/v2) with a migration table. /notation/v1 stays online unchanged.
- Renderers may change how a symbol looks (stroke weight, spacing) within the drawing description in the dataset; the meaning and the description stay fixed within a major version.

### Changelog

- **1.0** (2026-12-03): First public release: 177 symbol ids in 17 categories, Core and Extended conformance levels, layout, accessibility and key rules, Genogram JSON 1.0 with a JSON Schema, 23 conformance checks, reference renderer and MCP tools (render_genogram, validate_genogram).
- **1.0.1** (2026-12-03): Symbol drawing fixes, no id or meaning changes. Religion badges are now vector marks or short letters instead of Unicode glyphs, larger, and distinct per id (Catholic no longer repeats the Christian cross; non-practicing no longer shows a cross). Education badges are larger pills; primary is PRI instead of the US-only K5. Classic recovery and remission lines are bold cased bars, suspected stripes are heavier, and the suspected quadrant has a dashed outline, so every medical variant reads in greyscale. The immigration squiggle is a vector path.
- **1.0.2** (2026-12-03): Drawings aligned with the GenogramAI editor, no id or meaning changes. Religion is a small pale badge at the top left of the symbol with an indigo icon (the editor's own icons: a rounded cross, Catholic cross with a ring, Om, Khanda, sparkles and so on, all embedded as vectors); Religion: None draws no badge; non-practicing is a dashed grey ring with the icon faded. Education is a round badge at the bottom right in the editor's colours and codes (K5 for primary). The social class $ scale sits on the bottom left corner of the symbol. Heritage fills use the editor's own pattern tiles (direction, density and line weight), split left/right for two heritages and into pie sectors for three or more. Recovery lines are plain lines in the condition colour, suspected stripes use the editor's pattern, and the suspected quadrant has no outline. Unknown, other and pet diamonds, the pregnancy triangle, the trans inner shapes and the orientation triangle use the editor's sizes. Parentless siblings get the sibling bracket; a birth parent with no other ties is drawn small beside the child with a straight line; pets sit beside their owner. Labels add the editor's grey second line (condition, heritage, orientation, education level, class, religion) and losses are labelled like everyone else. Relationship lines run to the symbol outline.

## 9. Crosswalk

Classic names are descriptive. NSGC equivalents refer to the NSGC standardized pedigree nomenclature (Bennett et al. 2008, updated 2022); an empty cell means pedigrees have no equivalent.

| Id | GenogramAI editor | Level | Classic convention | NSGC pedigree |
|---|---|---|---|---|
| `person-male` | Male | Core | Male | Male (square) |
| `person-female` | Female | Core | Female | Female (circle) |
| `person-trans-male` | Trans Male | Core | Trans Male | Square (gender identity) with AFAB below |
| `person-trans-female` | Trans Female | Core | Trans Female | Circle (gender identity) with AMAB below |
| `person-nonbinary` | Non-Binary | Core | Non-Binary | Non-binary: diamond, with AMAB/AFAB/UAAB below when relevant |
| `person-intersex` | Intersex | Extended |  | Symbol for gender identity, with DSD/VSC noted |
| `person-unknown` | Unknown | Extended |  | Sex not specified (diamond) |
| `person-other` | Other | Extended |  | Diamond (gender not specified) |
| `person-pet` | Pet | Core | Pet |  |
| `marker-index-person` | Index person (ring) | Core | Index person (identified patient) | Proband: arrow with P |
| `marker-index-person-filled` | Index person (filled) | Core | Index person (identified patient) | Proband: arrow with P |
| `marker-orientation-lgbq` | Sexual orientation: gay, lesbian, bisexual, pansexual or queer | Core | Lesbian, gay or bisexual |  |
| `marker-orientation-asexual` | Sexual orientation: asexual | Extended |  |  |
| `marker-orientation-unknown` | Sexual orientation: unknown | Extended |  |  |
| `status-alive` | Alive | Core | Alive |  |
| `status-deceased` | Deceased | Core | Death | Deceased: diagonal slash (never an X), d. age below |
| `status-pregnancy` | Pregnancy | Core | Pregnancy | Pregnancy: P inside the symbol |
| `status-miscarriage` | Miscarriage | Core | Miscarriage (spontaneous abortion) | SAB: small triangle |
| `status-abortion` | Abortion | Core | Induced abortion | TOP: small triangle with a slash |
| `status-stillbirth` | Stillbirth | Core | Stillbirth | SB: symbol with a slash, SB below |
| `relationship-dating` | Dating | Extended |  |  |
| `relationship-cohabitation` | Cohabitation | Core | Living together (cohabitation) | Relationship line |
| `relationship-engagement` | Engagement | Extended |  |  |
| `relationship-marriage` | Marriage | Core | Marriage | Relationship line |
| `relationship-life-partner` | Life Partner | Extended |  | Relationship line |
| `relationship-unknown` | Unknown | Extended |  |  |
| `relationship-physical-separation` | Physical Separation | Extended |  | Relationship no longer exists: double slash |
| `relationship-separation` | Legal Separation | Core | Marital separation | Relationship no longer exists: double slash |
| `relationship-divorce` | Divorce | Core | Divorce | Relationship no longer exists: double slash |
| `relationship-remarriage` | Remarried | Core | Remarriage |  |
| `relationship-annulment` | Annulment | Extended |  | Relationship no longer exists: double slash |
| `relationship-widowed` | Widowed | Extended |  |  |
| `relationship-affair` | Affair | Core | Affair / secret relationship |  |
| `relationship-affair-separation` | Affair / Separation | Extended |  |  |
| `relationship-affair-divorce` | Affair / Divorce | Extended |  |  |
| `relationship-affair-married` | Affair / Married | Extended |  |  |
| `relationship-one-night-stand` | One Night Stand | Extended |  |  |
| `relationship-rape` | Rape | Extended |  |  |
| `relationship-reconciled` | Reconciled | Core | Reconciliation |  |
| `relationship-cohabitation-ended` | Cohabitation (ended) | Extended |  |  |
| `relationship-life-partner-ended` | Life Partner (ended) | Extended |  |  |
| `relationship-engagement-ended` | Engagement (ended) | Extended |  |  |
| `relationship-dating-ended` | Dating (ended) | Extended |  |  |
| `child-biological` | Biological | Core | Biological child | Line of descent (solid) |
| `child-adopted` | Adopted | Core | Adopted child | Adopted in: brackets around the symbol, dashed line to adoptive parents |
| `child-foster` | Foster | Core | Foster child | Dashed line of descent (non-biological) |
| `child-step` | Step Child | Extended |  | Dashed line of descent (non-biological) |
| `child-surrogate` | Surrogate | Extended |  | Gestational carrier: S inside the symbol |
| `child-sperm-donor` | Sperm Donor | Core | Donor insemination | Donor: D inside the donor's symbol |
| `child-egg-donor` | Egg Donor | Extended |  | Donor: D inside the donor's symbol |
| `twins-fraternal` | Fraternal Twins | Core | Fraternal twins | Dizygotic twins: branches from one point |
| `twins-identical` | Identical Twins | Core | Identical twins | Monozygotic twins: bar between the branches |
| `link-birth-parents` | Birth parents | Core | Birth parents | Line of descent to the biological parents (adopted out) |
| `link-institution` | Institution | Core | Institution |  |
| `link-pet-owner` | Pet Owner | Core | Pet |  |
| `link-sibling` | Sibling bracket | Extended |  | Sibship line |
| `link-other-association` | Other Association | Extended |  |  |
| `link-lived-with` | Lived with (years) | Core | Lived with |  |
| `immigration-single` | Multicultural (single squiggle) | Extended |  |  |
| `immigration-double` | Immigrant (double squiggle) | Extended |  |  |
| `emotional-connected` | Connected | Core | Relationship line |  |
| `emotional-harmony` | Harmony | Extended |  |  |
| `emotional-friendship` | Friendship | Extended |  |  |
| `emotional-close` | Close | Core | Close |  |
| `emotional-love` | Love | Extended |  |  |
| `emotional-in-love` | In Love | Extended |  |  |
| `emotional-attachment` | Attachment | Extended |  |  |
| `emotional-fused` | Fused | Core | Fused |  |
| `emotional-limerence` | Limerence | Extended |  |  |
| `emotional-conflict` | Conflict | Extended |  |  |
| `emotional-hostile` | Hostile | Core | Hostile |  |
| `emotional-violence` | Violence | Extended |  |  |
| `emotional-hate` | Hate | Extended |  |  |
| `emotional-distrust` | Distrust | Extended |  |  |
| `emotional-fused-conflict` | Fused & Conflict | Extended |  |  |
| `emotional-close-hostile` | Close & Hostile | Core | Close-hostile |  |
| `emotional-distant-hostile` | Distant & Hostile | Extended |  |  |
| `emotional-fused-hostile` | Fused & Hostile | Extended |  |  |
| `emotional-fused-violence` | Fused & Violence | Extended |  |  |
| `emotional-close-violence` | Close & Violence | Extended |  |  |
| `emotional-distant-violence` | Distant & Violence | Extended |  |  |
| `emotional-indifferent` | Indifferent | Extended |  |  |
| `emotional-distant` | Distant | Core | Distant / poor |  |
| `emotional-estranged` | Cutoff | Core | Cutoff / estranged |  |
| `emotional-cutoff-repaired` | Cutoff Repaired | Core | Cutoff repaired |  |
| `emotional-never-met` | Never Met | Extended |  |  |
| `emotional-abuse` | Abuse | Extended |  |  |
| `emotional-abuse-physical` | Physical Abuse | Core | Physical abuse |  |
| `emotional-abuse-emotional` | Emotional Abuse | Core | Emotional abuse |  |
| `emotional-abuse-sexual` | Sexual Abuse | Core | Sexual abuse |  |
| `emotional-neglect-physical` | Physical Neglect | Extended |  |  |
| `emotional-neglect-emotional` | Emotional Neglect | Extended |  |  |
| `emotional-control` | Control | Extended |  |  |
| `emotional-manipulative` | Manipulative | Extended |  |  |
| `emotional-caretaker` | Caretaker | Core | Caretaker |  |
| `emotional-focused-on` | Focused On | Core | Focused on |  |
| `emotional-focused-on-negatively` | Focused On Negatively | Core | Focused on negatively |  |
| `emotional-fan-admirer` | Fan / Admirer | Extended |  |  |
| `emotional-jealous` | Jealous | Extended |  |  |
| `emotional-influence` | Influence | Extended |  |  |
| `medical-heart` | Heart/Cardio | Extended |  |  |
| `medical-cancer` | Cancer | Extended |  |  |
| `medical-diabetes` | Diabetes | Extended |  |  |
| `medical-mental-health` | Mental Health | Extended |  |  |
| `medical-substance` | Substance Use | Extended |  |  |
| `medical-alcohol` | Alcohol | Extended |  |  |
| `medical-neurological` | Neurological | Extended |  |  |
| `medical-respiratory` | Respiratory | Extended |  |  |
| `medical-autoimmune` | Autoimmune | Extended |  |  |
| `medical-genetic` | Genetic | Extended |  |  |
| `medical-reproductive` | Reproductive | Extended |  |  |
| `medical-anxiety` | Anxiety | Extended |  |  |
| `medical-bipolar` | Bipolar | Extended |  |  |
| `medical-depression` | Depression | Extended |  |  |
| `medical-ptsd` | PTSD | Extended |  |  |
| `medical-other` | Other | Extended |  |  |
| `medical-ocd` | OCD | Extended |  |  |
| `medical-adhd` | ADHD | Extended |  |  |
| `medical-eating-disorder` | Eating Disorder | Extended |  |  |
| `medical-schizophrenia` | Schizophrenia | Extended |  |  |
| `medical-trauma` | Trauma | Extended |  |  |
| `medical-learning-disability` | Learning Disability | Extended |  |  |
| `medical-shading-illness` | Physical or mental illness | Core | Physical or mental illness | Affected: filled (fill defined in the key) |
| `medical-shading-substance` | Alcohol or drug abuse | Core | Alcohol or drug abuse |  |
| `medical-shading-both` | Illness and substance abuse | Core | Illness and substance abuse |  |
| `medical-shading-suspected` | Suspected substance abuse | Core | Suspected | Presymptomatic or carrier: a pattern defined in the key (not equivalent) |
| `medical-shading-remission` | Illness in remission | Core | Illness in remission |  |
| `medical-shading-substance-recovery` | In recovery from substance abuse | Core | In recovery from substance abuse |  |
| `medical-shading-recovery-with-problems` | In recovery from substance abuse, with physical or mental problems | Core | In recovery from substance abuse, with physical or mental problems |  |
| `medical-shading-recovery-both` | In recovery from substance abuse and an illness in remission | Core | In recovery from substance abuse and an illness in remission |  |
| `medical-quadrants` | Quadrant shading | Extended |  | Several conditions: symbol partitioned, one section each |
| `medical-quadrant-suspected` | Suspected (quadrant style) | Extended |  |  |
| `medical-quadrant-recovery` | Recovery or remission (quadrant style) | Extended |  |  |
| `heritage-horizontal` | Heritage pattern: Horizontal | Extended |  |  |
| `heritage-vertical` | Heritage pattern: Vertical | Extended |  |  |
| `heritage-diagonal-right` | Heritage pattern: Diagonal R | Extended |  |  |
| `heritage-diagonal-left` | Heritage pattern: Diagonal L | Extended |  |  |
| `heritage-crosshatch` | Heritage pattern: Grid | Extended |  |  |
| `heritage-dots` | Heritage pattern: Dots | Extended |  |  |
| `heritage-waves` | Heritage pattern: Waves | Extended |  |  |
| `heritage-braid` | Heritage pattern: Braid | Extended |  |  |
| `heritage-checkerboard` | Heritage pattern: Checker | Extended |  |  |
| `heritage-zigzag` | Heritage pattern: Zigzag | Extended |  |  |
| `heritage-diamonds` | Heritage pattern: Diamonds | Extended |  |  |
| `religion-christianity` | Religion: Christian | Extended |  |  |
| `religion-catholic` | Religion: Catholic | Extended |  |  |
| `religion-orthodox` | Religion: Orthodox | Extended |  |  |
| `religion-mormon` | Religion: Mormon | Extended |  |  |
| `religion-jehovah-witness` | Religion: Jehovah's Witness | Extended |  |  |
| `religion-judaism` | Religion: Jewish | Extended |  |  |
| `religion-islam` | Religion: Muslim | Extended |  |  |
| `religion-buddhism` | Religion: Buddhist | Extended |  |  |
| `religion-hinduism` | Religion: Hindu | Extended |  |  |
| `religion-sikhism` | Religion: Sikh | Extended |  |  |
| `religion-spiritual` | Religion: Spiritual | Extended |  |  |
| `religion-none` | Religion: None | Extended |  |  |
| `religion-other` | Religion: Other | Extended |  |  |
| `religion-non-practicing` | Religion: non-practicing | Extended |  |  |
| `social-class-upper` | Social class: Upper Class | Extended |  |  |
| `social-class-upper-middle` | Social class: Upper-Middle | Extended |  |  |
| `social-class-middle` | Social class: Middle Class | Extended |  |  |
| `social-class-working` | Social class: Working Class | Extended |  |  |
| `social-class-poverty` | Social class: Poverty | Extended |  |  |
| `education-no-formal` | Education: No formal education | Extended |  |  |
| `education-primary` | Education: Primary / elementary | Extended |  |  |
| `education-secondary` | Education: Secondary / high school | Extended |  |  |
| `education-trade-vocational` | Education: Trade / vocational | Extended |  |  |
| `education-some-college` | Education: Some college | Extended |  |  |
| `education-associate` | Education: Associate's degree | Extended |  |  |
| `education-bachelor` | Education: Bachelor's degree | Extended |  |  |
| `education-master` | Education: Master's degree | Extended |  |  |
| `education-doctorate` | Education: Doctorate / PhD | Extended |  |  |
| `education-professional` | Education: Professional degree (MD/JD) | Extended |  |  |
| `annotation-emotional-triangle` | Emotional triangle | Core | Triangle |  |
| `annotation-household` | Household | Core | Household boundary |  |
| `annotation-temporary-household` | Temporary household | Extended |  |  |
| `annotation-secret` | Secret | Extended |  |  |

## 10. How to cite

APA:

> GenogramAI. (2026). Open Genogram Notation (Version 1.0) [Standard and dataset]. https://genogramai.com/notation/v1. https://doi.org/10.5281/zenodo.24801618

BibTeX:

```bibtex
@misc{genogramai_ogn_2026,
  author       = {{GenogramAI}},
  title        = {Open Genogram Notation},
  version      = {1.0},
  year         = {2026},
  month        = dec,
  howpublished = {\url{https://genogramai.com/notation/v1}},
  doi          = {10.5281/zenodo.24801618},
  note         = {Symbol dataset, Genogram JSON 1.0 format and conformance rules. Licensed CC BY 4.0}
}
```
