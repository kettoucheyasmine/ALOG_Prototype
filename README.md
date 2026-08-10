# EmergencyRoute

Ce projet a pour objectif de simuler une chaîne complète d’assistance médicale d’urgence :

- collecte des constantes vitales depuis un dispositif IoT,
- analyse de la gravité du patient via un service de triage,
- calcul d’un itinéraire optimisé vers l’hôpital le plus adapté,
- exposition des résultats dans une interface web simple.

## Ce qui a été réalisé

### 1. Capteur / dispositif IoT
Un simulateur embarqué dans le dossier `iot-device/` reproduit une ambulance ou un périphérique de monitorage vital.

Il publie des données de santé (SpO2, fréquence cardiaque, etc.) sur des topics MQTT afin de simuler un flux en temps réel.

### 2. Service de triage
Le backend contient un service de triage qui évalue la gravité du patient.

- analyse des données reçues,
- utilisation d’un modèle de prédiction (Python / joblib) pour classer le niveau d’urgence,
- retour d’un résultat cohérent avec le contexte médical.

### 3. Service de routage
Le service de route calcule le chemin le plus pertinent vers un établissement de santé.

- gestion des informations d’hôpital,
- calcul d’itinéraire logique,
- cache Redis pour améliorer la réactivité,
- mécanisme de circuit breaker pour sécuriser les appels.

### 4. API Gateway
Un point d’entrée centralisé expose les fonctions du système aux clients externes.

- orchestration des appels vers le triage et le service de route,
- façade backend pour l’application front.

### 5. Interface utilisateur
Le dossier `frontend/` contient une application web simple qui permet de :

- saisir les informations patient,
- consulter le résultat de triage,
- visualiser le résultat du calcul d’itinéraire.


## Démarrage rapide

Depuis la racine du projet :

```bash
docker compose up --build
```

# Membres de l'équipe
- BENCHIHEUB Zineb Yasmine
- BOUZEGUELLA Imane
- DJEBROUNI Wafa Feriel
- KETTOUCHE Yasmine