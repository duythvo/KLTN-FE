---
name: docx-template-engine
description: >
  Build a production-grade Word (.docx) document template system where an admin uploads a .docx
  file, highlights text spans to turn them into named variables (text, number, date, image, or
  repeating table), and end users then fill an auto-generated dynamic form to produce a final
  .docx/.pdf. Use this skill whenever the user is working on the KLTN initiative-management
  project (or any Spring Boot + React app) and mentions: Word/docx templates, mail-merge, variable
  placeholders inside documents, "bôi đen văn bản để tạo biến", dynamic form generation from a
  document, docx4j, Docxstamper, OnlyOffice, Gotenberg, or converting filled templates to PDF.
  Trigger this proactively for any task touching template upload, variable/placeholder
  configuration, form-to-document merging, or docx/pdf export in this stack — even if the user
  only asks for "một phần" of the flow (e.g. just the backend merge, or just the FE form), because
  the pieces must stay consistent with the token-based architecture defined here.
---

# Docx Template Engine (Spring Boot + React 19)

A reusable blueprint + prompt kit for implementing "template document with configurable
variables" — the core feature of the KLTN initiative-management system. Read this whole file
before writing code; it encodes decisions that are easy to get wrong (especially: **do NOT use
x/y coordinates**, see below).

## Core architectural decision (read first)

Word (.docx) is a **reflow** format, not a fixed-layout format like PDF. Content re-wraps when
font, margin, or text length changes. Any design based on storing pixel/point coordinates for
each variable will break the moment a user edits text or resizes something.

**Correct approach: token-based placeholders embedded in the document's own XML**, exactly like
mail-merge / Docmosis / Carbone work:

- Admin highlights text → backend replaces that exact run with a token, e.g. `${ho_ten}`.
- The token lives inside the docx's `word/document.xml`, inside a paragraph run. Word (and any
  docx library) handles line-wrapping, pagination, styling — you never touch coordinates.
- To fill data later, you scan for tokens and replace them with real values (Docxstamper does
  this for you).
- "Độ dài giới hạn" (length limits) should be a **soft UI hint only** (e.g. `maxLength` on the
  input, or a warning if a variable sits inside a narrow table cell) — never a hard constraint
  enforced at the file level.

If at any point a plan in this conversation proposes storing `x`, `y`, `page`, or pixel offsets
for a variable, stop and re-read this section — that is very likely the wrong design for .docx.

## When variables need a position at all

Two cases:
1. **Freeform text variable** — position is implicit: wherever the token sits in the paragraph
   run. No coordinates needed, ever.
2. **Table row template (repeating data)** — you don't need coordinates either; you mark one
   table row as the "template row" containing tokens, and Docxstamper's
   `repeatTableRow`/`repeatDocPart` expands it once per item in a list the user submits from the
   dynamic form (e.g. "danh sách thành viên đề tài").

## High-level flow

```
[Admin uploads .docx template]
        │
        ▼
[FE renders docx as HTML for viewing (mammoth.js), admin selects text ranges]
        │  → captures: selected text + surrounding paragraph context + occurrence index
        ▼
[BE (docx4j) finds the matching run(s) in document.xml using that context,
 replaces the run's text with ${var_key}, saves "compiled template" back to storage]
        │
[BE persists variable metadata: key, label, type, required, maxLength(optional), tableColumns]
        ▼
[End user opens a template → FE fetches variable list → renders dynamic form
 (text/number/date/image/table) using shadcn/ui components]
        │
        ▼
[User submits form → BE (Docxstamper) merges data into the compiled template
 → produces filled .docx → (optional) Gotenberg converts to PDF]
        │
        ▼
[User can re-edit form data and regenerate (new version), or download docx/pdf]
```

## Tech stack (pinned to this project)

| Layer | Choice | Why |
|---|---|---|
| Docx parsing/editing | **docx4j** | Only mature Java library for real OOXML manipulation |
| Docx → token merge | **Docxstamper** (built on docx4j) | `${var}` syntax, image injection, table row repeat, conditional sections — avoids hand-rolling XML merge logic |
| Docx → PDF | **Gotenberg** (Docker microservice, wraps LibreOffice) | Keeps heavyweight LibreOffice out of the Spring Boot container; simple REST call |
| File storage | **MinIO** (S3-compatible, self-hostable) | Free, fits a school project, same API as AWS S3 if migrating later |
| Backend | Spring Boot (existing KLTN stack) | — |
| Frontend viewer | **mammoth.js** (docx → HTML for *viewing/selecting only*, never round-tripped back into a real docx) | Simplest way to let admin see + select text in the browser |
| Frontend state | **Zustand** | Existing project convention |
| Frontend UI | **Tailwind + shadcn/ui** | Existing project convention |
| Optional upgrade path | **OnlyOffice Document Server** (self-hosted, Docker) | If you outgrow mammoth.js and want true WYSIWYG editing + native content-control fields — bigger infra investment, mention as a v2 option, not needed for v1 |

## Data model (Spring Boot / JPA)

```java
// Template.java
@Entity
class Template {
    UUID id;
    String name;
    String rawFileKey;        // original upload, untouched, kept for re-configuring variables
    String compiledFileKey;   // same file but with ${tokens} injected — this is what gets merged
    String createdBy;
    Instant createdAt;
    // one-to-many TemplateVariable
}

// TemplateVariable.java
@Entity
class TemplateVariable {
    UUID id;
    UUID templateId;
    String varKey;         // e.g. "ho_ten" — must be a valid Docxstamper expression name
    String label;          // "Họ và tên" shown in the form
    VarType type;          // TEXT, NUMBER, DATE, IMAGE, TABLE
    boolean required;
    Integer maxLength;      // nullable, soft UI hint only
    Integer orderIndex;     // display order in the generated form, NOT position in file
    String tableColumnsJson; // only for TABLE: [{key,label,type}], describes each column
}

// DocumentInstance.java
@Entity
class DocumentInstance {
    UUID id;
    UUID templateId;
    String formDataJson;     // full submitted form payload, so user can reopen & edit
    String generatedFileKey; // latest generated docx
    int version;
    Instant createdAt;
}
```

## Backend implementation notes

See `references/backend.md` for:
- How to locate a highlighted text run in docx4j using "context + occurrence index" (robust
  against duplicate text elsewhere in the document) and safely rewrite it as a token.
- Docxstamper setup for TEXT/NUMBER/DATE/IMAGE/TABLE variable types, including the repeating-row
  pattern for tables.
- Gotenberg call for docx → PDF conversion.
- REST API surface (`/api/templates`, `/api/templates/{id}/variables`,
  `/api/templates/{id}/generate`).

## Frontend implementation notes

See `references/frontend.md` for:
- Rendering the docx with mammoth.js purely for *display + selection*, capturing the
  `window.getSelection()` range plus enough surrounding text to disambiguate.
- Zustand store shape for template editing mode vs. form-fill mode.
- Dynamic form generator mapping `TemplateVariable[]` → shadcn/ui fields, including the
  `Form.List`-style repeating table input (array of rows with add/remove).
- Regenerate/edit-then-redownload flow.

## Edge cases to design for up front

- **Duplicate text in the document** (e.g. the word "Tên" appears 5 times) → always pair the
  selected text with paragraph-level context + an occurrence index when sending to the backend.
- **A variable split across multiple runs** because of mid-word formatting changes (bold in the
  middle of a sentence) → docx4j sees this as multiple `<w:r>` siblings; you may need to merge
  runs or handle a run-range rather than assuming one run = one selection.
- **Table repeating data** (e.g. list of members/dates) needs a distinct variable `type: TABLE`
  with a `tableColumnsJson` schema — do not try to model a table as N separate TEXT variables.
- **Images**: store the uploaded image temporarily, pass a `byte[]`/`InputStream` to Docxstamper's
  image expression, not a URL (Word embeds images, it doesn't link them).
- **Re-editing after generation**: keep `formDataJson` so the user's inputs survive and can be
  changed and regenerated as a new `DocumentInstance` version, rather than mutating history.
- **Vietnamese diacritics in font rendering**: verify the template's fonts (e.g. Times New Roman,
  Arial) are available in the Gotenberg/LibreOffice container, or PDF output can lose glyphs.

## How to use this skill in a session

1. Confirm which slice the user wants first (upload+variable-config UI, backend token engine,
   dynamic form, or generate/export) — don't build all four at once unless asked.
2. Always keep the token-based model from this file as the source of truth; don't reintroduce
   coordinate-based designs even if the user's phrasing suggests it (their own uncertainty about
   "tọa độ" was already resolved above).
3. Pull the matching reference file(s) below before writing code.
4. Prefer concrete, runnable code (real Spring Boot controller/service, real React 19 + shadcn
   component) over pseudocode, since this is a real production feature for KLTN.
