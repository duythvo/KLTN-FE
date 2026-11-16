param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Files)
$ErrorActionPreference = 'Stop'
$layoutWord = New-Object -ComObject Word.Application
$layoutWord.Visible = $false
$layoutWord.DisplayAlerts = 0
$layoutResults = @()
try {
    foreach ($layoutFile in $Files) {
        $layoutPath = (Resolve-Path -LiteralPath $layoutFile).Path
        $layoutDoc = $layoutWord.Documents.Open($layoutPath, $false, $true, $false, '', '', $false, '', '', 0, [Type]::Missing, $false, $false, [Type]::Missing, $true)
        try {
            $layoutTable = $layoutDoc.Tables.Item(1)
            $layoutWidths = @()
            for ($layoutColumn = 1; $layoutColumn -le $layoutTable.Rows.Item(1).Cells.Count; $layoutColumn++) {
                $layoutWidths += $layoutTable.Cell(1, $layoutColumn).Width
            }
            $layoutResults += [PSCustomObject]@{
                Widths = $layoutWidths
                HeaderHeight = ($layoutTable.Rows.Item(2).Range.Information(6) - $layoutTable.Rows.Item(1).Range.Information(6))
            }
        } finally { $layoutDoc.Close($false) }
    }
    ConvertTo-Json -InputObject $layoutResults -Compress -Depth 4
} finally {
    $layoutWord.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($layoutWord) | Out-Null
}
