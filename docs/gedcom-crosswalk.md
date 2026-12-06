# Genogram JSON and GEDCOM: a crosswalk

- Status: draft for comment, 2026-12-03
- Genogram JSON 1.0 (Open Genogram Notation 1.0): [SPEC.md](../SPEC.md), [schema](../schema/genogram-v1.json)
- GEDCOM: [FamilySearch GEDCOM 7.0](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html), with notes for 5.5.1. GEDCOM 7.1 is in development and is not targeted here.
- Reference converter (Genogram JSON to GEDCOM 7.0): [`src/gedcom.ts`](../src/gedcom.ts), tests in [`test/gedcom.test.mjs`](../test/gedcom.test.mjs)
- Extension definitions: [`gedcom/*.yaml`](../gedcom/), served at `https://genogramai.com/schemas/gedcom/v1/<name>`

A genogram and a family tree overlap: both record people, births, deaths, couples and children. A genogram also records things a family tree usually does not: how people get on (emotional relationship lines), health conditions shaded on the symbol, who lives with whom, and the clinical reason the chart exists (the index person). This document says, field by field, how Genogram JSON maps to GEDCOM, what GEDCOM cannot express, and how a GEDCOM 7 file can carry those parts in documented extension tags so that nothing is silently lost.

Comments and corrections are welcome as issues on this repository.

## 1. Principles

1. **Standard structures first.** Everything GEDCOM can state is written in standard structures, so any GEDCOM 7 reader gets the family tree. Extensions only add what GEDCOM has no structure for (GEDCOM 7.0 section 1.5.3: standard structures take priority over extensions).
2. **Documented extensions only.** Every extension tag is declared in `HEAD.SCHMA` with a URI, and each URI serves a YAML definition in the [GEDCOM extension format](https://gedcom.io/terms/format).
3. **Symbol ids travel as data.** The Open Genogram Notation symbol id (for example `relationship-cohabitation` or `emotional-close`) is kept in `_OGN_SYMBOL` next to the standard structure, so a genogram application can redraw the chart exactly, and a genealogy application can ignore it.
4. **No guessing.** Where Genogram JSON does not say something, the converter does not invent it (for example, it does not write `NO MARR` for a dating couple, or a birth sex for a transgender person).

## 2. Summary

| Genogram JSON | GEDCOM 7.0 | Fidelity |
|---|---|---|
| `people[]` | `INDI` record | Full for names, dates, places; gender identity via `FACT` |
| `people[].symbol` | `SEX` (sex at birth) + `FACT` (gender identity) + `_OGN_SYMBOL` | Partial in standard GEDCOM, full with extension |
| `people[].status` | `DEAT`; pregnancy outcomes as `EVEN` | Full with extension |
| `partnerships[]` | `FAM` record with `HUSB` / `WIFE` | Full for marriage, divorce, annulment, engagement; other partner types via `FAM.FACT` |
| `partnerships[].events[]` | `MARR`, `DIV`, `EVEN` (TYPE Separation and so on) | Full |
| `children[]` | `FAM.CHIL` + `INDI.FAMC` + `PEDI` (+ `ADOP` event) | Full; step, donor and surrogacy via `PEDI OTHER` + `PHRASE` |
| `children[].livedWith` | `_OGN_LIVED` | Extension only |
| `people[].twin` | `ASSO` with `ROLE MULTIPLE` | Full |
| `relationships[]` (emotional lines, family links) | `ASSO` with `ROLE OTHER` + `PHRASE`, `_OGN_SYMBOL` | Readable in standard GEDCOM, exact with extension |
| `people[].conditions[]` | `_OGN_COND` | Extension only |
| `heritage`, `religion`, `education`, `socialClass`, `occupation`, `location` | `NATI`, `RELI`, `EDUC`, `CAST`, `OCCU`, `RESI` | Full (symbol id via `_OGN_SYMBOL`) |
| `groups[]` (households), `triangles[]` | `_OGN_GROUP` record | Extension only |
| `indexPerson` | `_OGN_SYMBOL marker-index-person` on that `INDI` | Extension only |
| `title`, `description`, `asOf` | `HEAD.NOTE` | Text only |
| `medicalStyle`, `legend`, `layout`, `extensions` | not carried | Presentation and vendor data |

## 3. Document

| Genogram JSON | GEDCOM 7.0 |
|---|---|
| `format`, `version`, `notation` | `HEAD.GEDC.VERS 7.0`; `HEAD.SOUR https://github.com/GenogramAI/open-genogram-notation` with `VERS 1.0` |
| `title`, `description` | First lines of `HEAD.NOTE` |
| `asOf` | A sentence in `HEAD.NOTE`. GEDCOM `HEAD.DATE` is the date the file was made, which is a different thing. |
| `indexPerson` | `1 _OGN_SYMBOL marker-index-person` on the index person's `INDI`. GEDCOM has no standard "focus person". |
| `people[].id` | Converted to `@I1@`, `@I2@`, ... (GEDCOM cross-reference ids allow only `A-Z`, `0-9`, `_`). The original id is kept in `1 REFN <id>` with `2 TYPE Genogram JSON id`, so a re-import can match people. |
| `legend`, `medicalStyle`, `people[].layout` | Not carried. They describe drawing, not family facts. |
| `extensions` (vendor data) | Not carried. A vendor that needs it in GEDCOM should define its own documented tags. |

Dates: `YYYY`, `YYYY-MM`, `YYYY-MM-DD` become `1975`, `JUN 1975`, `3 JUN 1975`. Qualifiers map as `about` → `ABT`, `before` → `BEF`, `after` → `AFT`, `estimated` → `EST`. A period (`since`/`until`, `from`/`to`) becomes a GEDCOM `DatePeriod`: `FROM 1990 TO 1998`, `FROM 1990` or `TO 1998`.

## 4. People

| Genogram JSON | GEDCOM 7.0 | Notes |
|---|---|---|
| `firstName`, `lastName` | `1 NAME Ana /Ng/` with `2 GIVN`, `2 SURN` | |
| `name` (no first/last) | `1 NAME <name>` | No surname slashes, because the parts are unknown. |
| `nickname` | `2 NICK` | |
| `maidenName` | A second `1 NAME Ana /Ruiz/` with `2 TYPE MAIDEN` | |
| `birth` `{date, qualifier, place}` | `1 BIRT` / `2 DATE` / `2 PLAC` | |
| `age` with no birth date | `1 BIRT` / `2 DATE CAL <asOf year − age>` / `3 PHRASE Age 52 in 2026` | Only when `asOf` is set. `CAL` marks a calculated date. |
| `death` `{date, place, cause, age}` | `1 DEAT` / `2 DATE` / `2 PLAC` / `2 CAUS` / `2 AGE 52y` | |
| `status: status-deceased` with no details | `1 DEAT Y` | `Y` asserts the death happened. |
| `occupation` | `1 OCCU` | |
| `location` | `1 RESI` / `2 PLAC` | |
| `notes` | `1 NOTE` (multi-line text uses `CONT`) | |
| `orientation` | `1 FACT gay` / `2 TYPE Sexual orientation` | GEDCOM has no sexual-orientation structure; `FACT` is the generic attribute. |
| `childless: true` | `1 NCHI 0` | |
| `species` (pets) | `1 FACT Dog` / `2 TYPE Species` | Most genealogy software has no notion of a pet as an individual; see section 11. |

### Person symbol, sex and gender

GEDCOM 7.0 defines `SEX` as the sex of the individual at birth (`M`, `F`, `X` = does not fit the typical definition of only male or only female, `U` = cannot be determined from available sources) and says gender identity has no tag of its own and may be recorded with `FACT`. Genogram symbols record gender identity, so the mapping is:

| Symbol | `SEX` | `FACT ... TYPE Gender identity` | `_OGN_SYMBOL` |
|---|---|---|---|
| `person-male` | `M` | | `person-male` |
| `person-female` | `F` | | `person-female` |
| `person-intersex` | `X` | | `person-intersex` |
| `person-unknown` | `U` | | `person-unknown` |
| `person-trans-male` | not written | `Trans Male` | `person-trans-male` |
| `person-trans-female` | not written | `Trans Female` | `person-trans-female` |
| `person-nonbinary` | not written | `Non-Binary` | `person-nonbinary` |
| `person-other` | not written | `Other` | `person-other` |
| `person-pet` | not written | | `person-pet` |

The converter does not infer a birth sex for transgender or non-binary people; the genogram does not record one. A user who knows it can add `SEX` by hand.

## 5. Life status and pregnancy outcomes

| `status` | GEDCOM 7.0 |
|---|---|
| `status-alive` (default) | Nothing (no `DEAT`). |
| `status-deceased` | `1 DEAT` with details, or `1 DEAT Y`. Also `1 _OGN_SYMBOL status-deceased`. |
| `status-pregnancy` | `1 EVEN` / `2 TYPE Pregnancy` (date from `birth`, if given), no `BIRT`. `1 _OGN_SYMBOL status-pregnancy`. |
| `status-miscarriage` | `1 EVEN` / `2 TYPE Miscarriage`, no `BIRT`. `1 _OGN_SYMBOL status-miscarriage`. |
| `status-abortion` | `1 EVEN` / `2 TYPE Induced abortion`, no `BIRT`. `1 _OGN_SYMBOL status-abortion`. |
| `status-stillbirth` | `1 EVEN` / `2 TYPE Stillbirth`. `1 _OGN_SYMBOL status-stillbirth`. |

GEDCOM has no pregnancy-loss structure. A genogram draws a loss as a member of the sibship, so the converter keeps it as an `INDI` linked to the parents' family with `PEDI BIRTH`, in birth order. Many genealogists record a stillbirth as a birth and a death on the same date; the converter does not, because Genogram JSON gives one date for the outcome. Some applications will show these individuals as ordinary children; the `EVEN TYPE` line tells a human reader what they are.

## 6. Partnerships

Each `partnerships[]` entry becomes one `FAM` record. `partners[0]` and `partners[1]` become `HUSB` and `WIFE`. GEDCOM 7.0 says sex, gender and roles must not be inferred from which partner is `HUSB` and which is `WIFE`, and that displays may use them as layout hints; the converter puts a male partner in `HUSB` when the other partner is not male, which matches drawing rule L3 and older readers, and otherwise keeps the document order. Each partner's `INDI` gets `1 FAMS`.

### Partner line types

When a partnership has no dated `events`, its type implies these standard family events (each written with payload `Y`, meaning "it happened, date unknown"). Types marked FACT also get `1 FACT <symbol name>` / `2 TYPE Relationship`, because GEDCOM has no event that states them.

| `type` | Standard family events | FACT |
|---|---|---|
| `relationship-marriage` | `MARR` | |
| `relationship-remarriage` | `MARR`, `DIV`, `MARR` with `TYPE Remarriage` | |
| `relationship-divorce` | `MARR`, `DIV` | |
| `relationship-separation` (legal) | `MARR`, `EVEN` `TYPE Separation` | |
| `relationship-annulment` | `MARR`, `ANUL` | |
| `relationship-widowed` | `MARR` (widowhood follows from the partner's `DEAT`) | |
| `relationship-reconciled` | `MARR`, `EVEN` `TYPE Separation`, `EVEN` `TYPE Reconciliation` | |
| `relationship-engagement` | `ENGA` | |
| `relationship-engagement-ended` | `ENGA` | FACT |
| `relationship-affair-married` | `MARR` | FACT |
| `relationship-dating`, `-dating-ended` | | FACT |
| `relationship-cohabitation`, `-cohabitation-ended` | | FACT |
| `relationship-life-partner`, `-life-partner-ended` | | FACT |
| `relationship-physical-separation` | | FACT |
| `relationship-affair`, `-affair-separation`, `-affair-divorce` | | FACT |
| `relationship-one-night-stand`, `relationship-rape` | | FACT |
| `relationship-unknown` | | FACT |

The partner line id itself is kept as `1 _OGN_SYMBOL <type>` on the `FAM`. `label` becomes `1 NOTE`.

A family with no `MARR` is a valid GEDCOM family: GEDCOM 7.0 says `FAM` may represent cohabitation and other unions, not only marriage. A writer that knows a couple never married may add `1 NO MARR`; the converter does not, since "dating" does not prove it.

### Couple events

Dated `events` are written as they are, and implied events from the table above are added only if no dated event already covers them (a `divorce` partnership with only a dated `married` event gets `MARR` with its date plus `DIV Y`).

| `events[].type` | GEDCOM 7.0 |
|---|---|
| `married` | `1 MARR` / `2 DATE` |
| `remarried` | `1 MARR` / `2 TYPE Remarriage` / `2 DATE` |
| `divorced` | `1 DIV` / `2 DATE` |
| `separated` | `1 EVEN` / `2 TYPE Separation` / `2 DATE` |
| `reconciled` | `1 EVEN` / `2 TYPE Reconciliation` / `2 DATE` |
| `widowed` | `1 EVEN` / `2 TYPE Widowhood` / `2 DATE` |
| `affair_start` | `1 EVEN` / `2 TYPE Affair began` / `2 DATE` |
| `affair_end` | `1 EVEN` / `2 TYPE Affair ended` / `2 DATE` |

GEDCOM has no separation event. `FAM.EVEN` with a `TYPE` is the generic family event and is valid in both 7.0 and 5.5.1.

## 7. Children

Each `children[]` link adds `1 CHIL @child@` to a family and `1 FAMC @family@` to the child:

- Two parents: the `FAM` of their partnership (rule GN-301 requires one). If a document lacks it, the converter creates a `FAM` for the pair.
- One parent: a one-parent `FAM` for that parent (one per parent, shared by all their one-parent links).
- `CHIL` lines are ordered by birth date, as GEDCOM 7.0 requires.

| `children[].type` | `FAMC.PEDI` | Also |
|---|---|---|
| `child-biological` (default) | `BIRTH` | |
| `child-adopted` | `ADOPTED` | `1 ADOP` event on the child: `2 DATE <since>`, `2 FAMC @family@`, `3 ADOP BOTH` (or `HUSB`/`WIFE` for a one-parent family) |
| `child-foster` | `FOSTER` | |
| `child-step` | `OTHER`, `3 PHRASE Step` | |
| `child-surrogate` | `OTHER`, `3 PHRASE Surrogacy` | |
| `child-sperm-donor` | `OTHER`, `3 PHRASE Sperm donor` | |
| `child-egg-donor` | `OTHER`, `3 PHRASE Egg donor` | |

Every `FAMC` also gets `2 _OGN_SYMBOL <type>`. For links other than adoption, `since` becomes `2 _DATE FROM <since>` (a documented relocation of the standard `DATE` structure; see section 10). Each `livedWith[]` period becomes `2 _OGN_LIVED FROM <from> TO <to>`.

GEDCOM 7.0 notes that `PEDI BIRTH` has been read both as "genetic parents" and as "social parents at the time of birth". Genogram JSON's `child-biological` means genetic parents. In genogram practice a stepchild link is drawn explicitly; in most family-tree software a step relationship is implied by a parent's other marriage and is not stored. Keeping it as `PEDI OTHER` + `PHRASE Step` preserves the genogram's meaning without contradicting that convention.

## 8. Twins

GEDCOM 7.0 has an association role for exactly this: `ROLE MULTIPLE`, "a sibling from the same pregnancy (twin, triplet, quadruplet, and so on)", with a `PHRASE` for the kind. Each twin gets an `ASSO` to every other member of its twin group:

```
1 ASSO @I4@
2 ROLE MULTIPLE
3 PHRASE Identical twin
2 _OGN_SYMBOL twins-identical
```

`PHRASE` is `Identical twin` or `Fraternal twin`. The twin group id itself is not kept; a reader rebuilds groups from the `ASSO` pairs.

## 9. Emotional relationships and family links

GEDCOM has no structure for the quality of a relationship (close, conflicted, cut off, abusive). The nearest standard structure is the association, `ASSO`, which links an individual to another individual with a `ROLE`. Each `relationships[]` entry becomes an `ASSO` on the `from` person pointing at the `to` person, so directed lines (abuse, focus, caretaking, influence) keep their direction:

```
1 ASSO @I3@
2 ROLE OTHER
3 PHRASE Close
2 NOTE very close
2 _OGN_SYMBOL emotional-close
2 _DATE FROM 1990 TO 2000
```

| Genogram JSON | GEDCOM 7.0 |
|---|---|
| `type: emotional-friendship` | `ROLE FRIEND` |
| any other `type` | `ROLE OTHER` with `PHRASE <symbol name>` (Close, Hostile, Cutoff, Physical Abuse, Pet Owner and so on) |
| `type` (exact id) | `2 _OGN_SYMBOL <type>` |
| `label` | `2 NOTE` |
| `since`, `until` | `2 _DATE FROM ... TO ...` |

A genealogy application shows these as associations with a readable role. Only a genogram application can draw them as relationship lines, from `_OGN_SYMBOL`. The full list of emotional ids is in [SPEC.md](../SPEC.md) section 9.

`link-birth-parents` is a drawing aid for a child placed for adoption. Where the birth parents are on the chart, it is better modelled in GEDCOM as a second family for the child with `PEDI BIRTH` (alongside the adoptive family with `PEDI ADOPTED`); the converter writes the link literally as an `ASSO` because the JSON link does not say which parent is which.

## 10. What GEDCOM has no equivalent for

| Genogram data | Why GEDCOM cannot hold it | How it is carried |
|---|---|---|
| Emotional relationship lines (40 types) | No relationship-quality structure | `ASSO` + `ROLE OTHER` + `PHRASE` (readable), exact id in `_OGN_SYMBOL` |
| Health conditions and their shading (22 categories, active / recovery / suspected) | No medical structure; `DSCR` is physical description only | `_OGN_COND` with `NOTE` and `_OGN_CSTAT` |
| Households and temporary households | `RESI` records a person's residence, not a group | `_OGN_GROUP` record with `_OGN_MEMBER` pointers |
| Emotional triangles | No group structure | `_OGN_GROUP annotation-emotional-triangle` |
| Index person | No focus or home person in the standard | `_OGN_SYMBOL marker-index-person` |
| Lived-with periods for a child | `FAMC` has no dates | `_OGN_LIVED` (repeatable `DatePeriod`) |
| Dates on a child link, association or group | `FAMC` and `ASSO` have no `DATE` | `_DATE`, a documented relocation of standard `DATE` |
| Pregnancy, miscarriage, abortion | No pregnancy-outcome events | `EVEN` + `TYPE` (readable) and `_OGN_SYMBOL status-*` |
| Gender identity | `SEX` is sex at birth | `FACT` + `TYPE Gender identity` (standard), `_OGN_SYMBOL` |
| Sexual orientation | No structure | `FACT` + `TYPE Sexual orientation` |
| Non-marriage partner types (dating, cohabitation, affair, ...) | Only marriage, engagement, divorce, annulment events | `FAM.FACT` + `TYPE Relationship`, `_OGN_SYMBOL` |
| Pets | Individuals are people | `INDI` with `_OGN_SYMBOL person-pet` and `FACT ... TYPE Species` |
| Layout, legend, medical style | Presentation | Not carried |

### Extension tags

All extension tags are declared in the header:

```
0 HEAD
1 GEDC
2 VERS 7.0
1 SCHMA
2 TAG _OGN_SYMBOL https://genogramai.com/schemas/gedcom/v1/symbol
2 TAG _OGN_COND https://genogramai.com/schemas/gedcom/v1/condition
2 TAG _OGN_CSTAT https://genogramai.com/schemas/gedcom/v1/condition-status
2 TAG _OGN_GROUP https://genogramai.com/schemas/gedcom/v1/group
2 TAG _OGN_MEMBER https://genogramai.com/schemas/gedcom/v1/member
2 TAG _OGN_LIVED https://genogramai.com/schemas/gedcom/v1/lived-with
2 TAG _DATE https://gedcom.io/terms/v7/DATE
```

| Tag | URI | Payload | Allowed under | Meaning |
|---|---|---|---|---|
| `_OGN_SYMBOL` | `.../v1/symbol` | Text: an Open Genogram Notation symbol id | `INDI` {0:M}, `FAM`, `INDI.FAMC`, `ASSO`, `NATI`, `INDI.RELI`, `EDUC`, `CAST`, `IMMI` {0:1} | How the superstructure is drawn. Ids are unique across categories, so several on one `INDI` (person symbol, status, index marker) are unambiguous. A standard structure that states the same fact wins. |
| `_OGN_COND` | `.../v1/condition` | Text: a `medical-*` id | `INDI` {0:M} | A health condition. Substructures: `NOTE` (the condition as written), `_OGN_CSTAT`. |
| `_OGN_CSTAT` | `.../v1/condition-status` | Text: `active`, `recovery` or `suspected` | `_OGN_COND` {0:1} | Condition status; absent means active. |
| `_OGN_GROUP` | `.../v1/group` | Text: `annotation-household`, `annotation-temporary-household` or `annotation-emotional-triangle` | record (level 0) | A group the chart outlines. Substructures: `_OGN_MEMBER` {1:M}, `DATE` (a `DatePeriod`) {0:1}, `NOTE` {0:M}. |
| `_OGN_MEMBER` | `.../v1/member` | Pointer to `INDI` | `_OGN_GROUP` {1:M} | A member of the group. |
| `_OGN_LIVED` | `.../v1/lived-with` | `DatePeriod` | `INDI.FAMC` {0:M} | A period the child lived with that family. |
| `_DATE` | `https://gedcom.io/terms/v7/DATE` | `DateValue` | `INDI.FAMC`, `ASSO` | The standard `DATE` structure, relocated (GEDCOM 7.0 section 1.5 gives this exact example). |

Each URI serves the YAML definition (also in [`gedcom/`](../gedcom/)), checked with the FamilySearch [GEDCOM-registries](https://github.com/FamilySearch/GEDCOM-registries) schema validator. The tags are prefixed `_OGN_` to avoid collisions; GEDCOM 7.0 identifies an extension by its URI, so a file may rename a tag in its `SCHMA` and keep the meaning.

Health data is sensitive. The converter can leave out `_OGN_COND` (`toGedcom7(doc, { omitHealth: true })`), and a file that keeps it should consider `1 RESN CONFIDENTIAL` on the individuals concerned.

## 11. A short example

Genogram JSON:

```json
{
  "format": "genogram-json", "version": "1.0", "indexPerson": "c",
  "people": [
    { "id": "a", "firstName": "Ana", "lastName": "Ng", "symbol": "person-female", "birth": { "date": "1950", "qualifier": "about" },
      "conditions": [{ "type": "medical-depression", "label": "Depression" }] },
    { "id": "b", "firstName": "Ben", "lastName": "Ng", "symbol": "person-male", "status": "status-deceased" },
    { "id": "c", "firstName": "Cam", "lastName": "Ng", "symbol": "person-trans-male", "birth": { "date": "1975-06-03" } }
  ],
  "partnerships": [{ "partners": ["a", "b"], "type": "relationship-divorce", "events": [{ "type": "married", "date": "1972" }] }],
  "children": [{ "child": "c", "parents": ["a", "b"] }],
  "relationships": [{ "from": "a", "to": "c", "type": "emotional-close" }]
}
```

GEDCOM 7.0 (header lines after `SCHMA` and the `REFN` lines left out):

```
0 @I1@ INDI
1 NAME Ana /Ng/
2 GIVN Ana
2 SURN Ng
1 SEX F
1 BIRT
2 DATE ABT 1950
1 FAMS @F1@
1 ASSO @I3@
2 ROLE OTHER
3 PHRASE Close
2 _OGN_SYMBOL emotional-close
1 _OGN_SYMBOL person-female
1 _OGN_COND medical-depression
2 NOTE Depression
0 @I2@ INDI
1 NAME Ben /Ng/
2 GIVN Ben
2 SURN Ng
1 SEX M
1 DEAT Y
1 FAMS @F1@
1 _OGN_SYMBOL person-male
1 _OGN_SYMBOL status-deceased
0 @I3@ INDI
1 NAME Cam /Ng/
2 GIVN Cam
2 SURN Ng
1 FACT Trans Male
2 TYPE Gender identity
1 BIRT
2 DATE 3 JUN 1975
1 FAMC @F1@
2 PEDI BIRTH
2 _OGN_SYMBOL child-biological
1 _OGN_SYMBOL person-trans-male
1 _OGN_SYMBOL marker-index-person
0 @F1@ FAM
1 MARR
2 DATE 1972
1 DIV Y
1 HUSB @I2@
1 WIFE @I1@
1 CHIL @I3@
1 _OGN_SYMBOL relationship-divorce
0 TRLR
```

## 12. GEDCOM 5.5.1

GEDCOM 5.5.1 is still the most widely supported version. The converter writes 7.0 only; a 5.5.1 writer following this crosswalk should change the following.

| Topic | 7.0 (this crosswalk) | 5.5.1 |
|---|---|---|
| Extension tags | Documented in `HEAD.SCHMA` with URIs | No `SCHMA`. Underscore tags are allowed but undocumented; readers may drop them. Keep the same `_OGN_` tags so a later 7.0 import can recognise them. |
| `SEX` | `M`, `F`, `X`, `U` | `M`, `F`, `U` only. Write intersex as `U` plus `FACT` with `TYPE Sex`. |
| `PEDI` values | `ADOPTED`, `BIRTH`, `FOSTER`, `SEALING`, `OTHER` + `PHRASE` | Lower case `adopted`, `birth`, `foster`, `sealing`, and no `OTHER` or `PHRASE`. Leave `PEDI` out for step, donor and surrogate links and say what they are in a `NOTE` under `FAMC`. |
| Associations | `ASSO` + `ROLE <enum>` (+ `PHRASE`) | `ASSO` + required `RELA <free text>`: `2 RELA Twin`, `2 RELA Close (emotional relationship)`. There is no `MULTIPLE` role. |
| `PHRASE` | Used for `ROLE`, `PEDI`, dates | Does not exist; use `NOTE`. |
| Family attribute `FACT` | `FAM.FACT` + `TYPE` | `FAM` has no `FACT`; use `1 EVEN` + `2 TYPE <partner type>` for dating, cohabitation and the rest. |
| `NO MARR` | Available | Does not exist. |
| Relocated `_DATE` | Documented in `SCHMA` | Undocumented extension; put the dates in a `NOTE` as well. |
| `HUSB` / `WIFE` | Explicitly not tied to sex | Defined as husband/father and wife/mother; many 5.5.1 readers expect `HUSB` to be male. Same-sex couples are handled inconsistently between applications. |
| Text | UTF-8 only, `CONT` for line breaks, no length limit | Several encodings, 255-character lines, `CONC` to split long values. |
| `INDI.NAME` `TYPE` | `MAIDEN` | `maiden` (lower case). |

Unchanged in 5.5.1: `INDI`, `FAM`, `HUSB`/`WIFE`/`CHIL`, `FAMC`/`FAMS`, `BIRT`, `DEAT` (including `DEAT Y`), `CAUS`, `AGE`, `MARR`, `DIV`, `ANUL`, `ENGA`, `EVEN` + `TYPE`, `ADOP` with `FAMC` and `ADOP HUSB|WIFE|BOTH`, `NATI`, `RELI`, `EDUC`, `CAST`, `OCCU`, `RESI`, `IMMI`, `NCHI`, `REFN`, date keywords (`ABT`, `CAL`, `EST`, `BEF`, `AFT`, `FROM`/`TO`).

## 13. GEDCOM to Genogram JSON

The reverse direction is not implemented yet. A reader should:

- Map each `INDI` to a person: `SEX M` → `person-male`, `F` → `person-female`, `X` → `person-intersex`, `U` or none → `person-unknown`, unless an `_OGN_SYMBOL person-*` is present (which wins only if it agrees with the standard data, per GEDCOM 7.0 section 1.5.3).
- Map each two-partner `FAM` to a partnership: `ANUL` → `relationship-annulment`; `DIV` → `relationship-divorce`; `MARR` with a later `MARR TYPE Remarriage` → `relationship-remarriage`; `MARR` → `relationship-marriage`; `ENGA` only → `relationship-engagement`; anything else → `relationship-unknown`, unless `_OGN_SYMBOL` gives the exact type. Dated `MARR`, `DIV` and `EVEN TYPE Separation` become `events`.
- Map `FAMC` + `PEDI` to `children[].type` with the table in section 7 read backwards; `PEDI` absent means `child-biological`.
- Map `ASSO ROLE MULTIPLE` pairs to twin groups (`twins-identical` if the phrase or `_OGN_SYMBOL` says so, else `twins-fraternal`), and other associations with an `emotional-*` or `link-*` `_OGN_SYMBOL` to `relationships[]`. Plain associations (godparent, witness) have no genogram line; keep them in `notes` or drop them.
- Keep data a genogram does not use (sources, citations, media, christenings, burials, census entries) out of the genogram, or in the document's `extensions` under a reverse-domain key.
- Expect large files: a genogram is usually three or four generations around one person, while a GEDCOM file may hold thousands of people. Genogram JSON allows at most 500 people, so an importer should let the user pick a focus person and a number of generations.

## 14. Using the converter

```js
import { readFileSync, writeFileSync } from 'node:fs';
import { toGedcom7 } from 'genogram-notation';

const doc = JSON.parse(readFileSync('examples/blended-family.json', 'utf8'));
writeFileSync('blended-family.ged', toGedcom7(doc));                 // UTF-8 with BOM, LF line endings
writeFileSync('no-health.ged', toGedcom7(doc, { omitHealth: true })); // without _OGN_COND
```

The tests check every example and a document that uses each mapping above: line syntax, levels, pointer targets, `FAM`/`INDI` back-links and that every extension tag is declared. The output of the examples was also checked against the substructure, cardinality and enumeration rules in the GEDCOM-registries `g7validation.json`, and parsed with the [`gedcom7`](https://pypi.org/project/gedcom7/) Python library.

## License

This document: CC BY 4.0, GenogramAI. Converter code: MIT. GEDCOM is a specification of FamilySearch / The Church of Jesus Christ of Latter-day Saints; this document is not affiliated with or endorsed by FamilySearch.
