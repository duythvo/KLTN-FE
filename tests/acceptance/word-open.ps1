# Opens each .docx with Microsoft Word (hidden, no repair, read-only) and prints OK or the error.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Files)
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  foreach ($f in $Files) {
    $full = (Resolve-Path $f).Path
    try {
      # Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles, PasswordDocument, PasswordTemplate, Revert,
      #      WritePasswordDocument, WritePasswordTemplate, Format, Encoding, Visible, OpenAndRepair, DocumentDirection, NoEncodingDialog)
      $doc = $word.Documents.Open($full, $false, $true, $false, "", "", $false, "", "", 0, [Type]::Missing, $false, $false, [Type]::Missing, $true)
      "OK    pages=$($doc.ComputeStatistics(2))  $f"
      $doc.Close($false)
    } catch {
      "FAIL  $f :: $($_.Exception.Message.Split([Environment]::NewLine)[0])"
    }
  }
} finally {
  $word.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
}
