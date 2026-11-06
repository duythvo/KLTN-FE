# Template marker engine: implementation contract

Branch: `feature/template-marker-engine` in frontend and backend.
Phase 0 is skipped at the user's request. No database or existing template is
modified by Phase 1. The existing editor and generation routes remain in use.

## Phase 1 boundary

The new library is `src/lib/docx-scan/`; it has no React dependency and performs
no network calls. JSZip and browser DOMParser read OpenXML. Scanning an uploaded
file and compiling it do not send its contents to another service.

```ts
const result = await scanDocx(file);
// A review UI must approve candidates, especially requiresConfirmation items.
const compiled = await compileDocx(result.source, confirmedCandidates);
```

`FieldSchema` in `src/services/formTemplate.types.ts` describes form values.
`FieldCandidate.bindings` describe source OpenXML locations for compilation only.
They are not HTML coordinates and will not be the backend's runtime lookup.
Bindings carry the original file hash and expected source text. Names on explicit
markers are retained; inferred names use Vietnamese slugs with collision suffixes.
Repeated explicit markers share one logical field and have multiple bindings.

## Marker grammar, version 1

Names and option keys: `[A-Za-z_][A-Za-z0-9_]*`. Inferred names are limited to 64
characters. Existing valid explicit names are retained without truncation.

| Marker | Meaning |
| --- | --- |
| `{{ho_ten}}` | Scalar value, formatted according to schema |
| `{{sig:tac_gia}}` | Inline signature slot at this document position |
| `{{check:dong_y}}` | One boolean checkbox |
| `{{check:gioi_tinh:nam}}` | One option of a radio/choice field |
| `{{date:ngay_sinh:day}}` | Day portion; also `month` and `year` |
| `{{#table:thanh_vien}}` | Start of one table prototype row |
| `{{thanh_vien.ho_ten}}` | Typed column value in that prototype row |
| `{{/table:thanh_vien}}` | End of the same prototype row |

A table has one start/end pair in one row, with at least one column binding.
Columns use local names in `FieldSchema.columns`. Compilation only inserts
markers; row cloning belongs to the backend fill service. Adjacent marker
insertions in an empty cell are ordered start, column, end. Vertical merges and
nested tables in a repeating row are rejected pending explicit support. Fixed
nested tables may contain ordinary scalar/signature markers.

For inferred options, marker option keys are produced by slugging `options` in
order and applying the same uniqueness suffix rule. Phase 2 persists this mapping
as `optionKeys`, parallel to `options`. Labels may change while keys remain stable.

## Preservation rules

- Only confirmed text spans change; original run/paragraph/table/section
  properties are not normalized or merged.
- A signature uses an existing empty paragraph when available. Otherwise a new
  slot paragraph follows its caption. The caption itself is never replaced.
- Only XML parts containing edits are serialized. Styles, numbering, media and
  relationships remain unchanged.
- All source XML DOMs and source ZIP entries remain unchanged in memory.
- Compilation is repeatable from the same original file. It never compiles from
  a previous compiled output implicitly.
- Ignoring an inferred field leaves its original text alone. Ignoring an
  existing marker removes that marker so it cannot remain undeclared.
- Conflicting ranges, names, source hashes or table boundaries cause errors.
- Tracked deletions are excluded; one supported AlternateContent branch is read.

## Review requirements and current limits

Heuristic results are proposals. Low-confidence signature detection, radio
grouping, inferred tables and a fixed year converted into a date field require
review. Repeated inferred labels remain separate until a user merges them.

Multi-paragraph SDTs, symbol-font checkbox glyphs, merged prototype tables and
extra blank table rows produce warnings rather than guessed bindings. The
current scope is Transitional WordprocessingML in document/header/footer parts;
Strict OOXML is rejected explicitly. Footnotes and endnotes are not scanned yet.
This is a scanner/compiler, not a full Word editor or a layout renderer.

## Verification

```sh
npm run fixtures:docx
npm run test:docx
npm run test:docx:browser
npm run build
```

The browser test starts and closes a temporary Vite test server. It does not
deploy or require a separate editor server. To verify generated files in a
Windows environment with Microsoft Word installed:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-docx-marker-word.ps1
```

Artifacts are written beneath ignored `artifacts/docx-scan/`.

## Following phases and feature parity

Do not switch existing templates to this engine until the versioned storage,
marker/schema validation and fill-service gates pass. Phase 2 must store original,
compiled file, schema and hashes on a template version; current generation routes
must share an engine resolver. Old template data must keep its version mapping.

| Current capability | Migration requirement before replacing v1 |
| --- | --- |
| Text, number, date and image fields | Typed schema, validation and fill tests |
| Free signature positioning | Replace with explicit document slots; retain v1 for templates not reviewed |
| Ordinary images and file attachments | Extend the v2 contract; do not silently treat every image as a signature |
| Excel table import/export | Preserve adapters into typed table values |
| Template library, round assignment, clone, versions | Preserve lifecycle and permission checks |
| Form testing and production document generation | Use the same version/engine dispatch |
| DOCX/PDF downloads | Preserve download flow; verify the DOCX source before PDF conversion |
| Document formatting edits | Preserve existing v1 editing until v2 has an explicit OpenXML edit strategy; never save preview HTML as DOCX |

The user requested feature preservation. Removing v1 editor code belongs to the
cleanup phase after its replacements pass validation, not to this library phase.

## Phase 2: versioned storage and API

Implemented without switching the existing UI or generation routes to v2.
Marker uploads are draft templates until the later review/form/fill phases pass.

- `POST /api/form-templates/marker`: create a marker template.
- `POST /api/form-templates/{id}/marker-versions`: append a new immutable v2 version.
- `GET /api/form-templates/{id}`: existing detail endpoint, with additive
  `engineVersion` and `version` metadata; existing `fields` remain present.
- `GET /api/form-templates/{id}/marker-versions`: version metadata and schemas.
- `GET /api/form-templates/{id}/marker-versions/{versionId}/original` or `/compiled`:
  download that exact stored file. A version must belong to the requested template.

Upload uses multipart parts `original`, `compiled` and `metadata`. Metadata is an
`application/json` part containing `name`, optional description/round/type/audience,
`engineVersion: "v2"`, `schemaVersion: 1`, and `fields: FieldSchema[]`.
Frontend helpers are in `src/features/formTemplates/markerApi.ts`.

Original and compiled bytes are stored independently under unique keys. SHA-256
hashes and the schema are stored on `TemplateVersion`, not mutable template-wide
field configuration. A failed/rolled-back transaction cleans up only its new
objects. Previous versions are never overwritten. New version numbers are
allocated while locking the template row.

The backend checks explicit markers only; all inference remains frontend work.
It rejects missing fields/markers, wrong signature/date/choice types, invalid
option keys, unmatched table columns, or table boundaries in different rows.
Failures return HTTP 422 with `result.issues`.

The shared JSON contract is `src/lib/docx-scan/template-marker-schema.v1.json`;
the backend resource copy is checked for equality by its contract test. Optional
values are omitted from serialized fields. JSONB is stored as raw JSON text at
the entity boundary to avoid the application's Jackson 3 tree being passed to
Hibernate's Jackson 2 formatter; API responses remain JSON arrays.

`engine_version = NULL` or absent historical metadata resolves to v1. Marker
versions are rejected by legacy HTML editing, coordinate-field APIs, activation,
cloning and generation, until their v2 replacements are available. This prevents
an old endpoint from overwriting the original or emitting unresolved markers.
Normal v1 paths retain their existing behavior. The existing endpoint named
`generate-v2` is a legacy run-field endpoint, not the new marker fill service.

Database additions are in backend
`src/main/resources/sql/migration_template_marker_v2.sql`. It is additive and
repeatable. The current application uses Hibernate `ddl-auto=update`; the SQL is
provided for managed deployments. No existing database was changed in this phase.
Persistence/rollback tests use isolated H2 in PostgreSQL compatibility mode;
this is not a live PostgreSQL/MinIO deployment verification.

Existing HTTP upload limits remain unchanged: currently 10 MB per request in
application.yaml, including both files and multipart metadata. The library's
32 MB per-file parsing cap does not override those server limits.

Backend cross-language fixtures under `src/test/resources/docx-marker/` were
compiled by the frontend and cover the same 12 files. Refresh them after an
intentional contract change with `npm run test:docx` followed by
`npm run fixtures:docx:backend`. These test artifacts do not migrate user data.
