# Script de test de charge - Demonstration du Compromis 7 (Bascule ML <-> Heuristique)
# Ce script envoie 65 requetes rapides pour depasser le seuil de 60 requetes/minute.

Write-Host "[INFO] Demarrage du test de charge sur le service Triage..." -ForegroundColor Cyan
Write-Host "Envoi de 65 requetes rapides. Vous devriez voir le systeme basculer de ML (lent, precis) a HEURISTIC (rapide) apres 60 requetes.`n" -ForegroundColor Yellow

$uri = "http://localhost:3001/triage/predict"
$body = '{"conscious": true, "heartRate": 85, "breathingRate": 16, "pain": 3, "temperature": 37.2}'

for ($i = 1; $i -le 65; $i++) {
    try {
        $res = Invoke-RestMethod -Uri $uri -Method Post -ContentType "application/json" -Body $body
        $method = $res._metadata.method_used
        $latency = $res._metadata.latency_ms
        $ccmu = $res.ccmu
        
        if ($method -eq "ML") {
            Write-Host "[ML] Requete $i/65 | CCMU=$ccmu | Methode: $method | Latence: $($latency)ms" -ForegroundColor Green
        } else {
            Write-Host "[BASCULE] Requete $i/65 | CCMU=$ccmu | Methode: $method | Latence: $($latency)ms (BASCULE ACTIVE)" -ForegroundColor Magenta
        }
    } catch {
        Write-Host "[ERREUR] Requete $i : $_" -ForegroundColor Red
        break
    }
}

Write-Host "`n[STATS] Recuperation des metriques finales..." -ForegroundColor Cyan
try {
    $metrics = Invoke-RestMethod -Uri "http://localhost:3001/triage/metrics" -Method Post
    $metrics | Format-List
} catch {
    Write-Host "[ERREUR] Recuperation des metriques: $_" -ForegroundColor Red
}
