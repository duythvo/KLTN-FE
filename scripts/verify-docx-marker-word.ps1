$ErrorActionPreference = 'Stop'
$markerOutput = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../artifacts/docx-scan'))
$markerFiles = @(Get-ChildItem -LiteralPath $markerOutput -Filter '*.docx')
if ($markerFiles.Count -lt 12) { throw 'Run npm run test:docx first; expected at least 12 compiled samples.' }
$markerWord = New-Object -ComObject Word.Application
$markerWord.Visible = $false
$markerWord.DisplayAlerts = 0
$markerResults = @()
try {
    foreach ($markerFile in $markerFiles) {
        $markerDocument = $markerWord.Documents.Open($markerFile.FullName, $false, $true)
        try {
            $markerDocument.Repaginate()
            $markerResults += [pscustomobject]@{
                file = $markerFile.Name
                opened = $true
                pages = $markerDocument.ComputeStatistics(2)
                tables = $markerDocument.Tables.Count
            }
            Write-Output "PASS Word opens $($markerFile.Name)"
        } finally { $markerDocument.Close([ref]0) }
    }
} finally { $markerWord.Quit([ref]0) }
$markerResults | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $markerOutput 'word-verification.json') -Encoding UTF8
