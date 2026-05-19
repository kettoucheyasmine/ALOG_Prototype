#!/bin/bash
# Script de test de charge - Démonstration du Compromis 7 (Bascule ML ↔ Heuristique)

echo -e "\033[0;36m🚀 Démarrage du test de charge sur le service Triage...\033[0m"
echo -e "\033[1;33mEnvoi de 65 requêtes rapides. Vous devriez voir le système basculer de ML (lent, précis) à HEURISTIC (rapide) après 60 requêtes.\n\033[0m"

URI="http://localhost:3001/triage/predict"
BODY='{"adresse":"","typeLieu":"Domicile","acces":"","nbVictimes":1,"risques":[],"motif":"Douleur thoracique","conscience":"alerte","respiration":"normale","douleurLoc":"","douleurIntensity":5,"douleurEval":true,"saignement":"","ageGroupe":"adulte","evolution":"stable","notes":""}'

for i in {1..65}
do
  RESPONSE=$(curl -s -X POST "$URI" -H "Content-Type: application/json" -d "$BODY")
  METHOD=$(echo "$RESPONSE" | grep -o '"method_used":"[^"]*' | grep -o '[^"]*$')
  LATENCY=$(echo "$RESPONSE" | grep -o '"latency_ms":[0-9]*' | grep -o '[0-9]*$')
  CCMU=$(echo "$RESPONSE" | grep -o '"ccmu":[0-9]*' | grep -o '[0-9]*$')
  
  if [ "$METHOD" = "ML" ]; then
    echo -e "🧠 Requête $i/65 | CCMU=$CCMU | Méthode: \033[0;32m$METHOD\033[0m | Latence: ${LATENCY}ms"
  else
    echo -e "⚡ Requête $i/65 | CCMU=$CCMU | Méthode: \033[0;35m$METHOD\033[0m | Latence: ${LATENCY}ms (BASCULE ACTIVE)"
  fi
done

echo -e "\n\033[0;36m📊 Récupération des métriques finales...\033[0m"
curl -s -X POST "http://localhost:3001/triage/metrics"
echo ""
