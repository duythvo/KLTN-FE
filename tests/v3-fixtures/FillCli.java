// Test helper for v3-form.browser.mjs: fills a compiled v3 template with the real KLTN-BE SdtFillService.
// java -cp <KLTN-BE classes + dependencies> tests/v3-fixtures/FillCli.java compiled.docx fields.json values.json out.docx
import fit.iuh.innovation.dto.request.form.MarkerFieldSchema;
import fit.iuh.innovation.service.form.marker.MarkerTemplateValidator;
import fit.iuh.innovation.service.form.marker.MarkerValueValidator;
import fit.iuh.innovation.service.form.sdt.SdtFillService;
import fit.iuh.innovation.service.form.sdt.SdtInspector;
import fit.iuh.innovation.service.form.sdt.SdtTemplateValidator;
import tools.jackson.databind.ObjectMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Map;

public class FillCli {
    public static void main(String[] a) throws Exception {
        var json = new ObjectMapper();
        var fields = Arrays.asList(json.readValue(Files.readAllBytes(Path.of(a[1])), MarkerFieldSchema[].class));
        @SuppressWarnings("unchecked") Map<String, Object> values = json.readValue(Files.readAllBytes(Path.of(a[2])), Map.class);
        var inspector = new SdtInspector();
        var fill = new SdtFillService(new SdtTemplateValidator(new MarkerTemplateValidator(), inspector), new MarkerValueValidator(), inspector);
        Files.write(Path.of(a[3]), fill.fill(Files.readAllBytes(Path.of(a[0])), fields, values, false, true));
    }
}
