# Backend Reference — Spring Boot + docx4j + Docxstamper + Gotenberg

## 1. Dependencies (pom.xml)

```xml
<dependency>
    <groupId>org.docx4j</groupId>
    <artifactId>docx4j-JAXB-Internal</artifactId>
    <version>11.4.11</version>
</dependency>
<dependency>
    <groupId>pro.verron</groupId>
    <artifactId>docxstamper</artifactId>
    <version>2.6.2</version> <!-- check latest on Maven Central -->
</dependency>
<dependency>
    <groupId>io.minio</groupId>
    <artifactId>minio</artifactId>
    <version>8.5.10</version>
</dependency>
```

Gotenberg runs as its own container, called via plain `WebClient`/`RestTemplate` — no Java SDK
needed:

```yaml
# docker-compose.yml (add alongside your existing Spring Boot service)
services:
  gotenberg:
    image: gotenberg/gotenberg:8
    ports:
      - "3000:3000"
  minio:
    image: minio/minio
    command: server /data --console-address ":9001"
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: admin
      MINIO_ROOT_PASSWORD: changeme123
```

## 2. Turning a highlighted selection into a token

The frontend sends something like:

```json
{
  "selectedText": "Nguyễn Văn A",
  "paragraphContextBefore": "Họ và tên: ",
  "paragraphContextAfter": ", sinh ngày",
  "occurrenceIndex": 0,
  "varKey": "ho_ten",
  "type": "TEXT"
}
```

Backend logic (simplified — the key trick is matching on the *whole paragraph text*, not run by
run, because a selection can span multiple `<w:r>` runs with different formatting):

```java
@Service
public class TemplateTokenService {

    public void injectVariable(WordprocessingMLPackage pkg, HighlightRequest req) {
        MainDocumentPart mainPart = pkg.getMainDocumentPart();
        List<Object> paragraphs = mainPart.getContent();

        int occurrenceSeen = 0;
        for (Object obj : getAllElements(mainPart, P.class)) {
            P paragraph = (P) obj;
            String fullText = TextUtils.getText(paragraph); // docx4j helper, concatenates all runs

            int idx = fullText.indexOf(req.getSelectedText());
            if (idx == -1) continue;

            if (occurrenceSeen != req.getOccurrenceIndex()) {
                occurrenceSeen++;
                continue;
            }

            // Replace only the matched substring inside the paragraph's concatenated text,
            // then rebuild runs. Simplest robust approach: use docx4j's
            // VariablePrepare + a custom run-splitter, OR flatten the paragraph to a single
            // run before replacing (loses run-level formatting granularity inside the
            // selection, which is usually acceptable for a form field).
            String replaced = fullText.substring(0, idx)
                    + "${" + req.getVarKey() + "}"
                    + fullText.substring(idx + req.getSelectedText().length());

            replaceParagraphTextKeepingFirstRunFormatting(paragraph, replaced);
            break;
        }
    }
}
```

**Practical shortcut used by most real implementations**: rather than hand-writing run-splitting
logic, call `docx4j.TextUtils.getText(paragraph)` to get the plain text, do the string replace at
the paragraph level, then clear all runs in the paragraph and write a single new run with the
replaced text (using the formatting of the *first* original run). You lose intra-paragraph rich
formatting on the exact boundary of the selection, but this is a well-known, accepted tradeoff —
document it for your report. If you need pixel-perfect formatting preservation, that's exactly
the case where upgrading to OnlyOffice's content-control API pays off.

## 3. Filling the template with Docxstamper

```java
@Service
public class DocumentGenerationService {

    public byte[] generate(byte[] compiledTemplateBytes, Map<String, Object> formData) {
        DocxStamperConfiguration config = new DocxStamperConfiguration();
        DocxStamper<Object> stamper = new DocxStamper<>(config);

        try (var in = new ByteArrayInputStream(compiledTemplateBytes);
             var out = new ByteArrayOutputStream()) {
            // formData is a Map — Docxstamper resolves ${ho_ten} against map keys directly
            stamper.stamp(in, formData, out);
            return out.toByteArray();
        }
    }
}
```

### TEXT / NUMBER / DATE
Just plain map entries: `formData.put("ho_ten", "Nguyễn Văn A")`.
For DATE, format server-side before stamping (e.g. `dd/MM/yyyy`) — Docxstamper stamps strings,
it doesn't know your desired locale format.

### IMAGE
```java
import org.wickedsource.docxstamper.replace.typeresolver.image.Image;

formData.put("chu_ky", new Image(imageBytes)); // Docxstamper embeds it at the token's position
```
Mark the corresponding `TemplateVariable.type = IMAGE` and the token itself should sit exactly
where the signature/photo belongs (e.g. inside a table cell already sized appropriately in the
original template — since Word cells auto-size to content, oversized images should be
pre-resized server-side, e.g. via `Thumbnails.of(...).size(200,200)`, before wrapping in `Image`).

### TABLE (repeating rows)
Design the *template row* once in the original docx with tokens like `${item.stt}`,
`${item.hoTen}`, `${item.vaiTro}` inside one table row. Docxstamper's `repeatTableRow` comment/
expression repeats that row per list entry:

```java
// In the .docx, the row is annotated with a Docxstamper comment: repeatTableRow(members)
formData.put("members", List.of(
    Map.of("stt", 1, "hoTen", "Nguyễn Văn A", "vaiTro", "Chủ nhiệm"),
    Map.of("stt", 2, "hoTen", "Trần Thị B", "vaiTro", "Thành viên")
));
```
This is why `TemplateVariable.type = TABLE` carries a `tableColumnsJson` schema — the frontend
uses it to render an editable rows-table in the form, and the backend uses the same column keys
as the map keys above.

## 4. Docx → PDF via Gotenberg

```java
@Service
public class PdfConversionService {
    private final WebClient webClient;

    public byte[] convertToPdf(byte[] docxBytes, String filename) {
        MultipartBodyBuilder builder = new MultipartBodyBuilder();
        builder.part("files", new ByteArrayResource(docxBytes) {
            @Override public String getFilename() { return filename; }
        });

        return webClient.post()
                .uri("http://gotenberg:3000/forms/libreoffice/convert")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(BodyInserters.fromMultipartData(builder.build()))
                .retrieve()
                .bodyToMono(byte[].class)
                .block();
    }
}
```

## 5. REST API surface

```
POST   /api/templates                        multipart upload of raw .docx → creates Template
GET    /api/templates/{id}/preview-html       returns mammoth.js-friendly HTML for the FE viewer
POST   /api/templates/{id}/variables          body: HighlightRequest → injects one token, returns updated variable list
GET    /api/templates/{id}/variables          list of TemplateVariable for form generation
DELETE /api/templates/{id}/variables/{varId}  removes a variable (re-injects the plain text back — keep the rawFileKey around exactly for this)

POST   /api/templates/{id}/instances          body: form data map → creates DocumentInstance, generates .docx
GET    /api/instances/{id}/download?format=docx|pdf
PUT    /api/instances/{id}                    resubmit form data → new version, regenerate
```

Keep `rawFileKey` (the untouched original upload) forever — it's what lets you delete/redefine a
variable cleanly by regenerating the compiled file from scratch against the current variable list,
rather than trying to "undo" an in-place XML edit.

## 6. Storage service (MinIO)

```java
@Service
public class ObjectStorageService {
    private final MinioClient minioClient;
    private static final String BUCKET = "kltn-templates";

    public String upload(byte[] content, String keyPrefix, String ext) {
        String key = keyPrefix + "/" + UUID.randomUUID() + "." + ext;
        minioClient.putObject(PutObjectArgs.builder()
                .bucket(BUCKET).object(key)
                .stream(new ByteArrayInputStream(content), content.length, -1)
                .contentType(ext.equals("pdf") ? "application/pdf"
                        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
                .build());
        return key;
    }
}
```
