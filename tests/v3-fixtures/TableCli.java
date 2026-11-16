import fit.iuh.innovation.service.form.sdt.TableClassifier;
import fit.iuh.innovation.service.form.sdt.TableFieldTransformer;
import java.nio.file.Files;
import java.nio.file.Path;

/** Browser regression helper: transform the actual editor export, not a canned DOCX response. */
public class TableCli {
    public static void main(String[] args) throws Exception {
        var transformer = new TableFieldTransformer(new TableClassifier());
        var result = transformer.apply(Files.readAllBytes(Path.of(args[0])), Integer.parseInt(args[2]), null, null);
        Files.write(Path.of(args[1]), result.docx());
    }
}
