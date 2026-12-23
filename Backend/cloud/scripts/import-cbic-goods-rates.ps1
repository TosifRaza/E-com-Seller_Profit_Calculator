param(
  [string]$RetrievedAt = (Get-Date -Format 'yyyy-MM-dd'),
  [string]$OutputPath = (Join-Path $PSScriptRoot '../../../Frontend/src/data/cbic-goods-rates.json')
)

$ErrorActionPreference = 'Stop'
$source = 'https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html'
$html = (Invoke-WebRequest -Uri $source -UseBasicParsing -TimeoutSec 30).Content
$goodsSchedules = @('I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'Nil rate')
$goodsRows = [System.Collections.Generic.List[object]]::new()
$cessRows = [System.Collections.Generic.List[object]]::new()

foreach ($tableMatch in [regex]::Matches($html, '(?is)<table\b[^>]*>(.*?)</table>')) {
  foreach ($rowMatch in [regex]::Matches($tableMatch.Groups[1].Value, '(?is)<tr\b[^>]*>(.*?)</tr>')) {
    $cells = [System.Collections.Generic.List[string]]::new()
    foreach ($cellMatch in [regex]::Matches($rowMatch.Groups[1].Value, '(?is)<t[dh]\b[^>]*>(.*?)</t[dh]>')) {
      $text = [regex]::Replace($cellMatch.Groups[1].Value, '(?is)<br\s*/?>', ' ')
      $text = [regex]::Replace($text, '(?is)<[^>]+>', ' ')
      $text = [System.Net.WebUtility]::HtmlDecode($text)
      $text = [regex]::Replace($text, '\s+', ' ').Trim()
      $cells.Add($text)
    }

    if ($cells.Count -lt 7) { continue }
    $schedule = $cells[0]
    if ($schedule -eq 'Compensation Cess') {
      if ($cells.Count -lt 8) { continue }
      $cessRows.Add([ordered]@{
        schedule    = $schedule
        serial      = $cells[1]
        hsn         = $cells[2]
        description = $cells[3]
        cgst        = $cells[4]
        sgstUtgst   = $cells[5]
        igst        = $cells[6]
        cess        = $cells[7]
      })
      continue
    }
    if ($schedule -notin $goodsSchedules -or $schedule -eq 'Schedules') { continue }

    $serial = $cells[1]
    $hsn = $cells[2]
    $description = $cells[3]
    $cgst = $cells[4]
    $sgstUtgst = $cells[5]
    $igst = $cells[6]
    $cess = if ($cells.Count -gt 7) { $cells[7] } else { '' }
    $rateText = $igst.TrimEnd('%')
    $selectable = ($rateText -match '^\d+(?:\.\d+)?$' -and $description -notmatch '^\[?Omitted\]?$')
    $goodsRows.Add([ordered]@{
      schedule    = $schedule
      serial      = $serial
      hsn         = $hsn
      description = $description
      cgst        = $cgst
      sgstUtgst   = $sgstUtgst
      igst        = $igst
      cess        = $cess
      entryType   = 'gst'
      gstPercent  = if ($selectable) { $rateText } else { $null }
      selectable  = $selectable
    })
  }
}

$selectableCount = @($goodsRows | Where-Object { $_.selectable }).Count
if ($goodsRows.Count -lt 1700 -or $selectableCount -lt 1300 -or $cessRows.Count -lt 50) {
  throw "Unexpected CBIC data size: $($goodsRows.Count) goods rows, $selectableCount selectable, $($cessRows.Count) cess rows. No data file was written."
}

$snapshot = [ordered]@{
  title          = 'CBIC GST Rates - Goods'
  source         = $source
  retrievedAt    = $RetrievedAt
  scope          = 'All goods rate schedules I-VII, Nil rate entries, and the Compensation Cess table published on the source page.'
  recordCount    = $goodsRows.Count
  selectableCount = $selectableCount
  compensationCessCount = $cessRows.Count
  goods          = $goodsRows
  compensationCess = $cessRows
}

$resolvedOutput = [System.IO.Path]::GetFullPath($OutputPath)
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($resolvedOutput)) | Out-Null
$json = ConvertTo-Json -InputObject $snapshot -Depth 5
[System.IO.File]::WriteAllText($resolvedOutput, $json, [System.Text.UTF8Encoding]::new($false))
Write-Output "Saved $($goodsRows.Count) CBIC goods rows ($selectableCount selectable) and $($cessRows.Count) cess rows to $resolvedOutput"
