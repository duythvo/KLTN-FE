// Test helper for v3-editor.browser.mjs: runs the real KLTN-BE FloatingFieldTransformer on a document.
// java -cp ../KLTN-BE/target/classes tests/v3-fixtures/FloatCli.java in.docx out.docx key controlId mode wrap widthPt heightPt offsetXPt offsetYPt
import fit.iuh.innovation.service.form.sdt.FloatingFieldTransformer;
import java.nio.file.Files;
import java.nio.file.Path;

public class FloatCli {
    static Double num(String s) { return s == null || s.isEmpty() || s.equals("-") ? null : Double.valueOf(s); }
    static String str(String s) { return s == null || s.isEmpty() || s.equals("-") ? null : s; }
    public static void main(String[] a) throws Exception {
        var spec = new FloatingFieldTransformer.FloatSpec(a[2], str(a[3]), str(a[4]), num(a[6]), num(a[7]), str(a[5]), num(a[8]), num(a[9]));
        Files.write(Path.of(a[1]), new FloatingFieldTransformer().apply(Files.readAllBytes(Path.of(a[0])), spec));
    }
}
