# ============================================================================
# „Mokyklos mitybos gidas“ – Windows PowerShell Serveris (be papildomų programų)
# STEAM projektas: Pijus, Ignas ir Dominykas
# ============================================================================

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$EnvPath = Join-Path $RootDir ".env"
$SchemaPath = Join-Path $RootDir "ai-schema.json"

function Get-EnvConfig {
    $cfg = @{
        PORT = if ($env:PORT) { $env:PORT } else { "8080" }
        GEMINI_API_KEY = if ($env:GEMINI_API_KEY) { $env:GEMINI_API_KEY } else { "" }
        GEMINI_MODEL = if ($env:GEMINI_MODEL) { $env:GEMINI_MODEL } else { "gemini-2.5-flash" }
        OPENAI_API_KEY = if ($env:OPENAI_API_KEY) { $env:OPENAI_API_KEY } else { "" }
        OPENAI_MODEL = if ($env:OPENAI_MODEL) { $env:OPENAI_MODEL } else { "gpt-4o-mini" }
    }

    if (Test-Path $EnvPath) {
        $lines = [System.IO.File]::ReadAllLines($EnvPath, [System.Text.Encoding]::UTF8)
        foreach ($rawLine in $lines) {
            $line = $rawLine.Trim()
            if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith("#")) { continue }
            $eqIdx = $line.IndexOf("=")
            if ($eqIdx -gt 0) {
                $k = $line.Substring(0, $eqIdx).Trim()
                $v = $line.Substring($eqIdx + 1).Trim()
                if (($v.StartsWith('"') -and $v.EndsWith('"')) -or ($v.StartsWith("'") -and $v.EndsWith("'"))) {
                    $v = $v.Substring(1, $v.Length - 2)
                }
                if (-not [string]::IsNullOrWhiteSpace($v)) {
                    $cfg[$k] = $v
                }
            }
        }
    }
    return $cfg
}

function Get-ProviderStatus($cfg) {
    $hasGemini = (-not [string]::IsNullOrWhiteSpace($cfg.GEMINI_API_KEY)) -and ($cfg.GEMINI_API_KEY.Trim().Length -gt 10)
    $hasOpenAI = (-not [string]::IsNullOrWhiteSpace($cfg.OPENAI_API_KEY)) -and ($cfg.OPENAI_API_KEY.Trim().Length -gt 10)
    $provider = $null
    $model = $null

    if ($hasGemini) {
        $provider = "gemini"
        $model = if ($cfg.GEMINI_MODEL) { $cfg.GEMINI_MODEL } else { "gemini-2.5-flash" }
    } elseif ($hasOpenAI) {
        $provider = "openai"
        $model = if ($cfg.OPENAI_MODEL) { $cfg.OPENAI_MODEL } else { "gpt-4o-mini" }
    }

    return @{
        serverRunning = $true
        configured = ($hasGemini -or $hasOpenAI)
        provider = $provider
        model = $model
    }
}

function Send-JsonResponse($response, [int]$statusCode, $obj) {
    $json = $obj | ConvertTo-Json -Depth 12 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $response.StatusCode = $statusCode
    $response.ContentType = "application/json; charset=utf-8"
    $response.Headers["Cache-Control"] = "no-store"
    $response.Headers["Access-Control-Allow-Origin"] = "*"
    $response.Headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    $response.Headers["Access-Control-Allow-Headers"] = "Content-Type"
    $response.ContentLength64 = $bytes.Length
    $response.OutputStream.Write($bytes, 0, $bytes.Length)
    $response.OutputStream.Close()
}

function Format-MenuPrompt($menuObj) {
    $days = @(
        @{ id = "pirmadienis"; name = "Pirmadienis" },
        @{ id = "antradienis"; name = "Antradienis" },
        @{ id = "treciadienis"; name = "Treciadienis" },
        @{ id = "ketvirtadienis"; name = "Ketvirtadienis" },
        @{ id = "penktadienis"; name = "Penktadienis" }
    )
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.AppendLine("VARTOTOJO IVESTAS MOKYKLOS VALGYKLOS SAVAITES MENIU:")

    foreach ($d in $days) {
        $dayData = $menuObj.($d.id)
        [void]$sb.AppendLine("")
        [void]$sb.AppendLine("=== $($d.name.ToUpper()) ===")
        if ($null -eq $dayData) {
            [void]$sb.AppendLine("Siai dienai patiekalai nebuvo irasyti (tuscia diena).")
            continue
        }
        $sriuba = if ($dayData.sriuba) { "$($dayData.sriuba)".Trim() } else { "" }
        $pagr = if ($dayData.pagrindinis) { "$($dayData.pagrindinis)".Trim() } else { "" }
        $garn = if ($dayData.garnyras) { "$($dayData.garnyras)".Trim() } else { "" }
        $sal = if ($dayData.salotos) { "$($dayData.salotos)".Trim() } else { "" }
        $ger = if ($dayData.gerimas) { "$($dayData.gerimas)".Trim() } else { "" }
        $des = if ($dayData.desertas) { "$($dayData.desertas)".Trim() } else { "" }
        $pilnas = if ($dayData.pilnasTekstas) { "$($dayData.pilnasTekstas)".Trim() } else { "" }

        $hasStruct = ($sriuba -or $pagr -or $garn -or $sal -or $ger -or $des)
        if (-not $hasStruct -and -not $pilnas) {
            [void]$sb.AppendLine("Siai dienai patiekalai nebuvo irasyti (tuscia diena).")
        } else {
            if ($hasStruct) {
                [void]$sb.AppendLine("- Sriuba / pirmasis patiekalas: $(if ($sriuba) { $sriuba } else { '(neirasyta)' })")
                [void]$sb.AppendLine("- Pagrindinis patiekalas: $(if ($pagr) { $pagr } else { '(neirasyta)' })")
                [void]$sb.AppendLine("- Garnyras: $(if ($garn) { $garn } else { '(neirasyta)' })")
                [void]$sb.AppendLine("- Salotos / darzoves / priedai: $(if ($sal) { $sal } else { '(neirasyta)' })")
                [void]$sb.AppendLine("- Gerimas: $(if ($ger) { $ger } else { '(neirasyta)' })")
                [void]$sb.AppendLine("- Desertas / papildomas maistas: $(if ($des) { $des } else { '(neirasyta)' })")
            }
            if ($pilnas) {
                [void]$sb.AppendLine("- Iklijuotas pilnas dienos meniu tekstas: $pilnas")
            }
        }
    }
    return $sb.ToString()
}

function Invoke-AiAnalysis($cfg, $menuObj) {
    $schemaJson = [System.IO.File]::ReadAllText($SchemaPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    $systemPrompt = $schemaJson.systemPrompt
    $userPrompt = Format-MenuPrompt $menuObj
    $status = Get-ProviderStatus $cfg

    if ($status.provider -eq "gemini") {
        $apiKey = $cfg.GEMINI_API_KEY.Trim()
        $model = $status.model
        $uri = "https://generativelanguage.googleapis.com/v1beta/models/$($model):generateContent?key=$apiKey"
        $payloadObj = @{
            systemInstruction = @{
                parts = @( @{ text = $systemPrompt } )
            }
            contents = @(
                @{
                    role = "user"
                    parts = @( @{ text = $userPrompt } )
                }
            )
            generationConfig = @{
                temperature = 0.35
                responseMimeType = "application/json"
            }
        }
        $payloadBytes = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10 -Compress))
        $webReq = [System.Net.HttpWebRequest]::Create($uri)
        $webReq.Method = "POST"
        $webReq.ContentType = "application/json; charset=utf-8"
        $webReq.Timeout = 90000
        $reqStream = $webReq.GetRequestStream()
        $reqStream.Write($payloadBytes, 0, $payloadBytes.Length)
        $reqStream.Close()

        $webResp = $webReq.GetResponse()
        $reader = New-Object System.IO.StreamReader($webResp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $respText = $reader.ReadToEnd()
        $reader.Close()
        $webResp.Close()

        $parsed = $respText | ConvertFrom-Json
        $rawContent = $parsed.candidates[0].content.parts[0].text
    } else {
        $apiKey = $cfg.OPENAI_API_KEY.Trim()
        $model = $status.model
        $uri = "https://api.openai.com/v1/chat/completions"
        $payloadObj = @{
            model = $model
            temperature = 0.35
            response_format = @{ type = "json_object" }
            messages = @(
                @{ role = "system"; content = $systemPrompt },
                @{ role = "user"; content = $userPrompt }
            )
        }
        $payloadBytes = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10 -Compress))
        $webReq = [System.Net.HttpWebRequest]::Create($uri)
        $webReq.Method = "POST"
        $webReq.ContentType = "application/json; charset=utf-8"
        $webReq.Headers.Add("Authorization", "Bearer $apiKey")
        $webReq.Timeout = 90000
        $reqStream = $webReq.GetRequestStream()
        $reqStream.Write($payloadBytes, 0, $payloadBytes.Length)
        $reqStream.Close()

        $webResp = $webReq.GetResponse()
        $reader = New-Object System.IO.StreamReader($webResp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $respText = $reader.ReadToEnd()
        $reader.Close()
        $webResp.Close()

        $parsed = $respText | ConvertFrom-Json
        $rawContent = $parsed.choices[0].message.content
    }

    $cleaned = "$rawContent".Trim()
    $firstBrace = $cleaned.IndexOf("{")
    $lastBrace = $cleaned.LastIndexOf("}")
    if ($firstBrace -ge 0 -and $lastBrace -gt $firstBrace) {
        $cleaned = $cleaned.Substring($firstBrace, $lastBrace - $firstBrace + 1)
    }
    return ($cleaned | ConvertFrom-Json)
}

function Invoke-GenericAi($cfg, [string]$systemPrompt, $geminiParts, $openaiContent) {
    $status = Get-ProviderStatus $cfg
    if ($status.provider -eq "gemini") {
        $apiKey = $cfg.GEMINI_API_KEY.Trim()
        $model = $status.model
        $uri = "https://generativelanguage.googleapis.com/v1beta/models/$($model):generateContent?key=$apiKey"
        $payloadObj = @{
            systemInstruction = @{
                parts = @( @{ text = $systemPrompt } )
            }
            contents = @(
                @{
                    role = "user"
                    parts = $geminiParts
                }
            )
            generationConfig = @{
                temperature = 0.25
                responseMimeType = "application/json"
            }
        }
        $payloadBytes = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 12 -Compress))
        $webReq = [System.Net.HttpWebRequest]::Create($uri)
        $webReq.Method = "POST"
        $webReq.ContentType = "application/json; charset=utf-8"
        $webReq.Timeout = 90000
        $reqStream = $webReq.GetRequestStream()
        $reqStream.Write($payloadBytes, 0, $payloadBytes.Length)
        $reqStream.Close()

        $webResp = $webReq.GetResponse()
        $reader = New-Object System.IO.StreamReader($webResp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $respText = $reader.ReadToEnd()
        $reader.Close()
        $webResp.Close()

        $parsed = $respText | ConvertFrom-Json
        $rawContent = $parsed.candidates[0].content.parts[0].text
    } else {
        $apiKey = $cfg.OPENAI_API_KEY.Trim()
        $model = $status.model
        $uri = "https://api.openai.com/v1/chat/completions"
        $payloadObj = @{
            model = $model
            temperature = 0.25
            response_format = @{ type = "json_object" }
            messages = @(
                @{ role = "system"; content = $systemPrompt },
                @{ role = "user"; content = $openaiContent }
            )
        }
        $payloadBytes = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 12 -Compress))
        $webReq = [System.Net.HttpWebRequest]::Create($uri)
        $webReq.Method = "POST"
        $webReq.ContentType = "application/json; charset=utf-8"
        $webReq.Headers.Add("Authorization", "Bearer $apiKey")
        $webReq.Timeout = 90000
        $reqStream = $webReq.GetRequestStream()
        $reqStream.Write($payloadBytes, 0, $payloadBytes.Length)
        $reqStream.Close()

        $webResp = $webReq.GetResponse()
        $reader = New-Object System.IO.StreamReader($webResp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $respText = $reader.ReadToEnd()
        $reader.Close()
        $webResp.Close()

        $parsed = $respText | ConvertFrom-Json
        $rawContent = $parsed.choices[0].message.content
    }

    $cleaned = "$rawContent".Trim()
    $firstBrace = $cleaned.IndexOf("{")
    $lastBrace = $cleaned.LastIndexOf("}")
    if ($firstBrace -ge 0 -and $lastBrace -gt $firstBrace) {
        $cleaned = $cleaned.Substring($firstBrace, $lastBrace - $firstBrace + 1)
    }
    return ($cleaned | ConvertFrom-Json)
}

function Invoke-FoodAnalysisAi($cfg, $body) {
    $sysPrompt = @"
Tu esi patikimas mitybos duomenu analizatorius lietuviu kalba.
Atpazink KIEKVIENA maisto produkta, patiekala, kepini, uzkandi, padaza ar gerima is teksto ir/arba nuotraukos, nustatyk kieki gramais (g) arba ml ir apskaiciuok maistine verte (kcal, protein, carbs, fat, fiber, sugar) pagal standartines USDA/SAM ir populiariu patiekalu vertes.
Puikiai atpazink ir greita/saldu/nesveika maista bei snekamaja kalba: cinamonines bandeles, submarinas (Subway / ilgas sumustinis), cheeseburger, Big Mac, nagetsai, fri bulvytes, hotdogas, kebabas, pica, kibinas, ceburekas, spurgos, kruasanas, Snickers/Twix/Mars/Kinder, cipsai, guminukai, Rollton, energetinis gerimas, kola, milkshake, padazai, taip pat garnyrus (grikiai, ryziai, bulves, makaronai, salotos).
Jei kiekis nenurodytas arba matomas tik nuotraukoje, nustatyk "quantityEstimated": true ir parasyk trumpa lietuviska pastaba "estimationNote".
Grazink TIK gryna JSON objekta:
{"items":[{"name":"Pavadinimas lietuviskai","grams":150,"quantityEstimated":false,"estimationNote":"","kcal":200,"protein":20.0,"carbs":15.0,"fat":5.0,"fiber":2.0,"sugar":1.0}],"note":""}
"@
    $textVal = if ($body.text) { "$($body.text)".Trim() } else { "" }
    $userText = if ($textVal) { "Atpazink produktus, ju kiekius ir maistine verte is sio aprasymo: $textVal" } else { "Atpazink maisto produktus sioje nuotraukoje, apytiksliai ivertink porciju svori gramais ir apskaiciuok maistine verte." }

    $geminiParts = @( @{ text = $userText } )
    $openaiContent = $userText

    if ($body.imageBase64 -and $body.imageMimeType) {
        $geminiParts = @(
            @{ text = $userText },
            @{ inlineData = @{ mimeType = "$($body.imageMimeType)"; data = "$($body.imageBase64)" } }
        )
        $openaiContent = @(
            @{ type = "text"; text = $userText },
            @{ type = "image_url"; image_url = @{ url = "data:$($body.imageMimeType);base64,$($body.imageBase64)" } }
        )
    }

    return Invoke-GenericAi $cfg $sysPrompt $geminiParts $openaiContent
}

function Invoke-NutritionAdvisorAi($cfg, $summaryObj) {
    $sysPrompt = @"
Tu esi atsakingas visuomenes sveikatos ir mitybos patarejas lietuviu kalba.
Analizuok TIK pateiktus anonimizuotus mitybos dienorascio duomenis, iskaitant valgymo laikus (eatenAt), garnyrus ir greito/saldaus maisto irasus. Neisgalvok duomenu, nediagnozuok ligu ir neteik medicininiu diagnoziu.
Jei amzius < 18 m. (vaikas/paauglys), NIEKADA neteik svorio metimo ar kaloriju deficito rekomendaciju - tik subalansuotos mitybos informacija ir nurodyk, kad individualius poreikius ivertina kvalifikuotas specialistas.
BUTINAI ivertink valgymo laika ir rezima (valgymoLaikasIrRezimas): ar buvo pusryciai, ar nevalgoma per velai vakare (po 21:00), ar tolygus tarpai, bei draugiskai patark del greito/saldaus maisto ir garnyru balanso.
Grazink TIK gryna JSON objekta:
{"apzvalga":"...","balansas":"...","valgymoLaikasIrRezimas":"...","trukumai":["..."],"baltymaiSkaidulosDarzoves":"...","kituValgiuIdejos":["..."],"praktiniaiPasiulymai":["..."],"duomenuPastaba":"..."}
"@
    $summaryJson = $summaryObj | ConvertTo-Json -Depth 10 -Compress
    $userPrompt = "ANONIMIZUOTA MITYBOS SUVESTINE: $summaryJson"
    return Invoke-GenericAi $cfg $sysPrompt @( @{ text = $userPrompt } ) $userPrompt
}

$initCfg = Get-EnvConfig
$port = $initCfg.PORT
$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:$port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

$initStatus = Get-ProviderStatus $initCfg
Write-Host "==============================================================" -ForegroundColor Green
Write-Host " Mokyklos mitybos gidas (STEAM: Pijus, Ignas, Dominykas)" -ForegroundColor Green
Write-Host " Svetaine veikia adresu: $prefix" -ForegroundColor Cyan
if ($initStatus.configured) {
    Write-Host " AI API prijungta: $($initStatus.provider.ToUpper()) ($($initStatus.model))" -ForegroundColor Green
} else {
    Write-Host " AI API dar nesukonfiguruota (.env faile nera API rakto)" -ForegroundColor Yellow
}
Write-Host "==============================================================" -ForegroundColor Green

$mimeMap = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".ico"  = "image/x-icon"
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response
        $pathUrl = $req.Url.LocalPath

        try {
            if ($req.HttpMethod -eq "OPTIONS") {
                $res.StatusCode = 204
                $res.Headers["Access-Control-Allow-Origin"] = "*"
                $res.Headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
                $res.Headers["Access-Control-Allow-Headers"] = "Content-Type"
                $res.Close()
                continue
            }

            if ($pathUrl -eq "/api/status" -and $req.HttpMethod -eq "GET") {
                $cfg = Get-EnvConfig
                Send-JsonResponse $res 200 (Get-ProviderStatus $cfg)
                continue
            }

            if ($pathUrl -eq "/api/config" -and $req.HttpMethod -eq "POST") {
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyStr = $reader.ReadToEnd()
                $reader.Close()
                $body = $bodyStr | ConvertFrom-Json

                $provider = if ($body.provider) { "$($body.provider)".ToLower() } else { "gemini" }
                $apiKey = if ($body.apiKey) { "$($body.apiKey)".Trim() } else { "" }
                $model = if ($body.model) { "$($body.model)".Trim() } else { "" }

                if ($apiKey.Length -lt 10) {
                    Send-JsonResponse $res 400 @{
                        error = "INVALID_KEY"
                        message = "Iveskite tinkama API rakta (bent 10 simboliu)."
                    }
                    continue
                }

                $cfg = Get-EnvConfig
                if ($provider -eq "openai") {
                    $cfg.OPENAI_API_KEY = $apiKey
                    if ($model) { $cfg.OPENAI_MODEL = $model }
                } else {
                    $cfg.GEMINI_API_KEY = $apiKey
                    if ($model) { $cfg.GEMINI_MODEL = $model }
                }

                $envContent = @(
                    "# Mokyklos mitybos gidas - Serverio puses AI API konfiguracija",
                    "GEMINI_API_KEY=$($cfg.GEMINI_API_KEY)",
                    "GEMINI_MODEL=$($cfg.GEMINI_MODEL)",
                    "OPENAI_API_KEY=$($cfg.OPENAI_API_KEY)",
                    "OPENAI_MODEL=$($cfg.OPENAI_MODEL)",
                    "PORT=$($cfg.PORT)"
                ) -join "`r`n"

                [System.IO.File]::WriteAllText($EnvPath, $envContent, [System.Text.Encoding]::UTF8)
                $newCfg = Get-EnvConfig
                Send-JsonResponse $res 200 @{
                    ok = $true
                    message = "API raktas saugiai issaugotas serverio .env faile!"
                    status = (Get-ProviderStatus $newCfg)
                }
                continue
            }

            if ($pathUrl -eq "/api/analyze" -and $req.HttpMethod -eq "POST") {
                $cfg = Get-EnvConfig
                $st = Get-ProviderStatus $cfg
                if (-not $st.configured) {
                    Send-JsonResponse $res 503 @{
                        error = "AI_API_NOT_CONFIGURED"
                        message = "AI API dar nesukonfiguruota serverio puseje. Pridekite GEMINI_API_KEY arba OPENAI_API_KEY i serverio .env faila."
                    }
                    continue
                }

                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyStr = $reader.ReadToEnd()
                $reader.Close()
                $body = $bodyStr | ConvertFrom-Json

                if ($null -eq $body -or $null -eq $body.menu) {
                    Send-JsonResponse $res 400 @{
                        error = "EMPTY_MENU"
                        message = "Nepateiktas savaites valgiarastis."
                    }
                    continue
                }

                $analysis = Invoke-AiAnalysis $cfg $body.menu
                Send-JsonResponse $res 200 @{
                    ok = $true
                    provider = $st.provider
                    model = $st.model
                    analyzedAt = (Get-Date).ToString("o")
                    analysis = $analysis
                }
                continue
            }

            if ($pathUrl -eq "/api/analyze-food" -and $req.HttpMethod -eq "POST") {
                $cfg = Get-EnvConfig
                $st = Get-ProviderStatus $cfg
                if (-not $st.configured) {
                    Send-JsonResponse $res 503 @{
                        error = "AI_API_NOT_CONFIGURED"
                        message = "AI API dar nesukonfiguruota serverio puseje. Pridekite GEMINI_API_KEY arba OPENAI_API_KEY i serverio .env faila."
                    }
                    continue
                }
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyStr = $reader.ReadToEnd()
                $reader.Close()
                $body = $bodyStr | ConvertFrom-Json
                if ($null -eq $body -or (-not $body.text -and -not $body.imageBase64)) {
                    Send-JsonResponse $res 400 @{
                        error = "EMPTY_FOOD_INPUT"
                        message = "Iveskite maisto aprasyma arba ikelkite nuotrauka."
                    }
                    continue
                }
                $result = Invoke-FoodAnalysisAi $cfg $body
                Send-JsonResponse $res 200 @{
                    ok = $true
                    provider = $st.provider
                    model = $st.model
                    result = $result
                }
                continue
            }

            if ($pathUrl -eq "/api/nutrition-advisor" -and $req.HttpMethod -eq "POST") {
                $cfg = Get-EnvConfig
                $st = Get-ProviderStatus $cfg
                if (-not $st.configured) {
                    Send-JsonResponse $res 503 @{
                        error = "AI_API_NOT_CONFIGURED"
                        message = "AI API dar nesukonfiguruota serverio puseje. Pridekite GEMINI_API_KEY arba OPENAI_API_KEY i serverio .env faila."
                    }
                    continue
                }
                $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
                $bodyStr = $reader.ReadToEnd()
                $reader.Close()
                $body = $bodyStr | ConvertFrom-Json
                if ($null -eq $body -or $null -eq $body.summary) {
                    Send-JsonResponse $res 400 @{
                        error = "EMPTY_SUMMARY"
                        message = "Nepateikti mitybos dienorascio duomenys."
                    }
                    continue
                }
                $advice = Invoke-NutritionAdvisorAi $cfg $body.summary
                Send-JsonResponse $res 200 @{
                    ok = $true
                    provider = $st.provider
                    model = $st.model
                    analyzedAt = (Get-Date).ToString("o")
                    advice = $advice
                }
                continue
            }

            # Statiniu failu aptarnavimas
            $relPath = if ($pathUrl -eq "/") { "/index.html" } else { $pathUrl }
            if ($relPath.Contains("..") -or $relPath.StartsWith("/.env") -or $relPath.StartsWith("/server")) {
                $res.StatusCode = 403
                $res.Close()
                continue
            }

            $localFile = Join-Path $RootDir ($relPath.TrimStart("/").Replace("/", "\"))
            if ((Test-Path $localFile) -and -not (Get-Item $localFile).PSIsContainer) {
                $ext = [System.IO.Path]::GetExtension($localFile).ToLower()
                $res.ContentType = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { "application/octet-stream" }
                $bytes = [System.IO.File]::ReadAllBytes($localFile)
                $res.StatusCode = 200
                $res.ContentLength64 = $bytes.Length
                $res.OutputStream.Write($bytes, 0, $bytes.Length)
                $res.OutputStream.Close()
            } else {
                $res.StatusCode = 404
                $res.Close()
            }
        } catch {
            $errMsg = $_.Exception.Message
            Send-JsonResponse $res 500 @{
                error = "SERVER_ERROR"
                message = $errMsg
            }
        }
    }
} finally {
    $listener.Stop()
}
