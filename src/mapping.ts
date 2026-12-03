/**
 * How Genogram JSON 1.0 maps onto the GenogramAI editor's data model (~/GenogramAI/types.ts:
 * PersonNode, RelationshipEdge, GenogramData). One row per field. Shown on /notation and in the
 * spec markdown; the app's importer (lib/genogramJson.ts in the app) implements it.
 */
export const APP_MAPPING: { json: string; app: string; note?: string }[] = [
  { json: 'people[].id', app: 'PersonNode.id' },
  { json: 'people[].name, firstName, lastName, maidenName, nickname', app: 'PersonNode.name, firstName, lastName, maidenName, nickname' },
  { json: 'people[].symbol (person-*)', app: 'PersonNode.gender', note: 'person-male = Gender.MALE, person-trans-male = TRANSGENDER_MALE, person-pet = PET, ...' },
  { json: 'people[].status (status-*)', app: 'PersonNode.status', note: 'NodeStatus.ALIVE, DECEASED, PREGNANCY, MISCARRIAGE, ABORTION, STILLBIRTH' },
  { json: 'people[].birth.date / qualifier / place', app: 'birthYear, birthMonth, birthDay, birthDateQualifier, birthPlace' },
  { json: 'people[].death.date / qualifier / place / cause / age', app: 'deathYear, deathMonth, deathDay, deathDateQualifier, deathPlace, causeOfDeath, ageAtDeath' },
  { json: 'indexPerson', app: 'PersonNode.isIndex = true on that person' },
  { json: 'people[].orientation', app: 'PersonNode.sexualOrientation (upper case)' },
  { json: 'people[].conditions[] {type, label, status}', app: 'medical.modernCategories, modernLabels, modernStatuses', note: 'medical-heart = ModernMedicalCategory.HEART; status active/recovery/suspected = ACTIVE/RECOVERY/SUSPECTED' },
  { json: 'medicalStyle classic / quadrants', app: "GenogramData.medicalStyle 'mcgoldrick' / 'quadrants'" },
  { json: 'people[].heritage[] {type, label}', app: 'heritage.patterns (CulturalPattern), heritage.label (comma separated)' },
  { json: 'people[].religion[] {type, detail, practicing}', app: 'religion, religionAdditional, religionDetail, religionNonPracticing' },
  { json: 'people[].socialClass, education, immigration', app: 'socialClass, educationLevel, immigrationMarker' },
  { json: 'people[].occupation, location, notes, childless, species', app: 'occupation, location, notes, isChildless, petSpecies' },
  { json: 'people[].twin {group, type}', app: 'twinData {id, type: TwinType}' },
  { json: 'people[].layout {generation, order, x, y}', app: 'generationLevel, orderIndex, x, y', note: 'Without x/y the app lays the chart out itself.' },
  { json: 'partnerships[] {partners, type}', app: 'RelationshipEdge {sourceId, targetId, type: RelationshipType}', note: 'relationship-*-ended = the unmarried type + ended: true; relationship-reconciled = MARRIAGE with a reconciled event' },
  { json: 'partnerships[].events[]', app: 'RelationshipEdge.events (CoupleEvent), marriageYear/divorceYear mirrors' },
  { json: 'children[] {child, parents, type}', app: 'one PARENT_CHILD edge per parent (source = parent, target = child), childConnectionType' },
  { json: 'children[].since, livedWith', app: 'adoptedYear, livedWith (+ showLivedWith)' },
  { json: 'relationships[] emotional-*', app: 'RelationshipEdge type ASSOCIATION with emotionalType', note: 'from = sourceId, to = targetId (arrowheads point at the target)' },
  { json: 'relationships[] link-pet-owner / link-sibling / link-other-association / link-birth-parents', app: 'PET_OWNER / SIBLING / OTHER_ASSOCIATION / BIRTH_PARENT edges' },
  { json: 'groups[] annotation-household / annotation-temporary-household', app: "manualFamilyGroups with style 'household' / 'temporary'" },
  { json: 'triangles[]', app: 'PersonNode.triangles on the first member (EmotionalTriangle)' },
];
