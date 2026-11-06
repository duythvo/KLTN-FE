# Template marker engine: implementation contract

Branch: `feature/template-marker-engine` in frontend and backend.
Phase 0 is skipped at the user's request. New uploads use the marker engine.
Existing v1 templates retain their editor and generation path until an
administrator explicitly upgrades them. No live database was migrated by tests.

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
versions are rejected by legacy HTML editing, coordinate-field APIs and legacy
run-field generation. Activation and cloning now support v2. This prevents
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

## Review, forms and export (Phases 3–5)

`/templates/new` scans DOCX in the browser. `TemplateScanReview` is the only
configuration state for v2. Review names, inferred types, options, required
values, patterns and output formats before confirming save. Manual slots select
an OpenXML paragraph, cell or existing image. A slot is never an HTML coordinate.
`/templates/:id/visual-editor` dispatches to v1 or the v2 review screen.
Preview dialogs use the same dispatch; v2 never calls legacy HTML preview APIs.

`MarkerDocxPreview` renders `docx-preview` inside a sandboxed iframe. Application
CSS cannot change document fonts, widths, tables or headings. The iframe permits
neither scripts nor external requests. Only marker highlighting adds styles.

`/templates/:id/test-form` renders the saved schema, including text, textarea,
date, number, currency, tel, email, idNumber, select, radio, checkbox, signature,
image, file and table. Signatures accept drawing or PNG/JPEG upload. Tables
support adding/deleting rows and Excel import/export. Image inputs keep aspect
ratio; signature/image slots clamp to their containing cell's content width.
Form validation runs in the browser and again on the backend. Large currency
values stay decimal strings, preserving digits and leading identifier zeroes.

Transport values are canonical: ISO `yyyy-MM-dd` dates, numeric decimal strings
for money, booleans/choice arrays, base64 image data and arrays of table objects.
The backend applies `dd/MM/yyyy` and Vietnamese number formatting at export;
`format` may specify a Java date/decimal pattern. Unknown or malformed schema
patterns fail before saving. Avoid language-specific regex extensions.

`POST /api/form-templates/:id/marker-generate` requires a saved `versionId` and
`values`. Generated documents retain that version and a JSON snapshot of inputs.
Business document generation dispatches by the selected version after existing
innovation/round/submission guards. `DocxFillService` edits only marker ranges,
clones explicit prototype rows and inserts inline pictures in marker paragraphs.
It does not reconstruct DOCX from HTML or infer a destination cell. Missing
optional values become blank; `missingPolicy: "error"` rejects missing values.
Both modes remove all markers before returning a file. The generated preview
uses the exact downloaded DOCX bytes. Word and PDF downloads use existing
document endpoints; PDF conversion retains the existing POI converter's limits.

After generation, "Mở lại dữ liệu đã lưu" loads the server snapshot through
`GET /api/form-templates/:id/marker-documents/:documentId/input`. It restores the
document's pinned schema even if a later template version exists. Access is
limited to the generating user or template administrators. Clearing browser
storage does not remove saved inputs. Further exports create another immutable
document; they do not overwrite previously downloaded artifacts.

## Upgrade and retained v1 path (Phases 6 and 8)

`/templates/:id/upgrade` opens a v1 file and matches its existing names and labels.
Unresolved images require a manual slot; legacy missing `cellIndex` is never
guessed. Existing embedded image slots remove only the image explicitly chosen.
Confirming save calls `POST /api/form-templates/:id/marker-upgrade`, with
`confirmed=true` and any explicitly ignored old names. The backend checks that
each old name is preserved or acknowledged. Names are case-sensitive. It appends
a v2 version, archives the old version and records preserved/ignored names.
Old DOCX objects, fields and filled data remain intact. Noncanonical old field
names require an explicit data mapping before upgrade; they remain on v1.

Version history downloads original/compiled bytes for v2 and the archived file
for v1. Cloning v2 creates separate storage objects and retains schema/hash
checks. Activation accepts validated v2 schema without legacy run fields.

Cleanup is bounded by compatibility: the HTML editor, coordinate helpers,
legacy scanning and `DocxGenerator` remain exclusively for v1. Deleting them or
removing `engine_version` dispatch before the last v1 template is migrated would
break existing data. The v1 editor shows an upgrade banner. No bulk migration or
production inventory was run, so there is no claim that all installed templates
are v2. Once deployment inventory confirms no v1 remains, remove the legacy
editor/form/dialog implementations, coordinate APIs and generator, then retire
the dispatch. Do not erase historical objects needed by pinned documents.

Two scoped v1 compatibility fixes are covered by regression tests: page-relative
legacy coordinates retain their old default; explicit paragraph anchors take
precedence over label heuristics. Whitespace cleanup runs after addressing fields
so it cannot shift saved paragraph/run offsets before insertion.

## Reproduce verification (Phase 7)

Frontend, from `KLTN-FE`:

```powershell
npm run test:docx
npm run test:docx:browser
npm run test:docx:review
npm run test:docx:form
npm run test:docx:visual
npm run test:docx:digitization
npm run build
./scripts/verify-docx-marker-word.ps1
```

Backend, from `KLTN-BE` (sibling frontend needs npm dependencies and Playwright):

```powershell
./mvnw.cmd '-Dtest=Marker*Test,Docx*Test,*FullFidelityTest,WordSignatureLayoutTest,DocumentRoundValidationTest' '-Dmarker.browser=true' '-Dmarker.visual.artifact=true' test
./scripts/verify-marker-fill-word.ps1
./scripts/verify-marker-libreoffice.ps1
# Optional PDF geometry/typography check:
python -m pip install --target target/marker-pdf-tools pymupdf
python scripts/verify-marker-pdf.py
```

The opt-in browser test starts a temporary API on localhost with isolated H2 and
in-memory object storage. It exercises production controllers, transactions and
method authorization with a test administrator. It uploads real Word bytes,
reloads, appends a version, fills two signatures, downloads DOCX, and explicitly
migrates a v1 file with existing images. Tests assert original bytes, archived
fields, marker removal and one image per correct cell. It never accesses live
PostgreSQL or MinIO. LibreOffice runs in a disposable CLI container without ports.
Word COM checks opening and distinct signature cells, with expanding text moving
both signatures from page 1 to page 5. Outputs/logs live in ignored `artifacts/`
and `target/` directories.

## Practical limits

- This is a template review and fill interface, not the full Microsoft Word
  editing engine. Edit unrestricted typography/layout in Word and upload the
  revised source. Source labels, numbering, column widths and section layout are
  preserved. New value fields default to optional `textStyle: {fontSizePt:13,
  lineSpacing:1.15}`; the sidebar allows 12/13pt, spacing 1.15–1.3, or disabling.
  Only inserted values receive Times New Roman. Long body values justify unless
  the paragraph is a title, centered or right-aligned. Header/footer paragraph
  alignment and reserved slot height stay intact. Old schemas without this
  policy preserve their previous output. This is not a global document reformat.
- Browser preview cannot guarantee pixel-identical pagination with desktop Word
  for every DOCX. Font availability, floating textboxes, equations and uncommon
  Word features may differ. Verify final output in Word; content is never rebuilt
  from preview HTML. No per-file CSS overrides are used.
- Repeating rows with vertical merges or nested tables are rejected clearly;
  fixed nested tables with scalar markers are supported. A table column cannot
  itself be a table or signature. Multi-paragraph content controls and legacy
  symbol-font checkbox glyphs may need manual review.
- New uploads enable writing-line cleanup; existing templates require opting in.
  Compilation removes detected handwritten dot/underscore/ellipsis lines and
  blank tabs, including ignored inferred blanks. Meaningful prose punctuation,
  decimals and numbering remain. Disable cleanup to retain writing lines. The
  original ZIP stays byte-identical regardless of this option.
- Signature/file spaces are actual OpenXML paragraphs in the selected cell,
  after its title/instruction and before the name. Space/Enter and sidebar controls
  change minimum height, not HTML coordinates. Exact row heights become minimum
  heights to avoid clipping; table grid and cell widths remain unchanged. File
  fields use `{{name}}` plus schema type `file`, not an unsupported new marker
  syntax. Attachment names become hyperlinks; arbitrary file contents are not
  rendered as signature images.
- `-Dmarker.visual.artifact=true` additionally fills the DOCX generated by
  `npm run test:docx:digitization`. Run that frontend browser test first. Without
  the switch only this artifact-dependent check is skipped.
- Existing file attachment links use time-limited storage URLs, as in v1.
  The CLI LibreOffice script copies this machine's installed Times New Roman
  files into ignored `target/marker-fonts/` for a private test mount. It does not
  redistribute fonts. Pagination can still differ between layout engines.
- Database migrations are additive. Apply the supplied SQL in managed
  deployments, or use the project's existing Hibernate update configuration.
  Production migration, visual acceptance across an organization's entire Word
  library and removal of the last legacy template remain deployment activities.
