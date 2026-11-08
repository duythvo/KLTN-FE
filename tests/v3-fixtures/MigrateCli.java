// Test helper for v3-workspace.browser.mjs: "Nâng cấp lên v3" with the real KLTN-BE MarkerToSdtMigrator + SdtTemplateValidator.
// java -cp <KLTN-BE classes + dependencies> tests/v3-fixtures/MigrateCli.java original.docx compiled-v2.docx fields.json out.docx report.json
import fit.iuh.innovation.dto.request.form.MarkerFieldSchema;
import fit.iuh.innovation.service.form.marker.MarkerTemplateValidator;
import fit.iuh.innovation.service.form.sdt.MarkerToSdtMigrator;
import fit.iuh.innovation.service.form.sdt.SdtInspector;
import fit.iuh.innovation.service.form.sdt.SdtTemplateValidator;
import tools.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Map;

public class MigrateCli {
    public static void main(String[] a) throws Exception {
        var json = new ObjectMapper();
        byte[] original = Files.readAllBytes(Path.of(a[0])), compiled = Files.readAllBytes(Path.of(a[1]));
        var fields = new MarkerTemplateValidator().validate(original, compiled,
                Arrays.asList(json.readValue(Files.readAllBytes(Path.of(a[2])), MarkerFieldSchema[].class)));
        var result = new MarkerToSdtMigrator().migrate(compiled, fields);
        var accepted = new SdtTemplateValidator(new MarkerTemplateValidator(), new SdtInspector()).validate(original, result.docx(), result.fields());
        Files.write(Path.of(a[3]), result.docx());
        Files.writeString(Path.of(a[4]), json.writeValueAsString(Map.of(
                "convertedMarkers", result.converted(), "warnings", result.warnings(), "fields", accepted)));
    }
}
