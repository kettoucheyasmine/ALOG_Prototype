# Simulateur IoT - Constantes Vitales (Ambulance)

Ce module est un simulateur IoT (ESP32) embarqué dans une ambulance. Il lit les constantes vitales d'un patient (SpO2, Rythme Cardiaque) via des potentiomètres et les transmet en temps réel à un broker MQTT public.

## Topics MQTT Utilisés

Afin de séparer les flux et de prioriser les urgences, le simulateur publie sur deux canaux distincts :
- **Patient Stable** : `emergencyroute/vitals/normal`
- **Patient en Urgence Critique** : `emergencyroute/vitals/critical`

---

##  Comment tester et vérifier la réception des messages ?

Vous pouvez vérifier que les messages arrivent bien sur les topics MQTT depuis n'importe quel appareil, sans installer l'ensemble du projet.

### Méthode 1 : Via le navigateur Web (Le plus rapide)
1. Allez sur le client WebSocket public d'HiveMQ : [http://www.hivemq.com/demos/websocket-client/](http://www.hivemq.com/demos/websocket-client/)
2. Dans la section **Connection**, laissez les paramètres par défaut (`broker.hivemq.com` sur le port `8000`) et cliquez sur **Connect**.
3. Dans la section **Subscriptions** :
   - Cliquez sur **Add New Topic Subscription**.
   - Entrez le premier topic : `emergencyroute/vitals/critical` et le deuxieme topic :`emergencyroute/vitals/normal`
   - Cliquez sur **Subscribe**.
4. Dans la simulation Wokwi, bougez les potentiomètres : les messages JSON apparaîtront instantanément dans la section **Messages** du site web.

### Méthode 2 : Via une Application Mobile ou Logiciel PC
Si vous préférez utiliser une application dédiée (comme **MQTT Dash** sur Android, **MQTTool** sur iOS, ou **MQTT Explorer** sur PC, Personellement j'ai utilisé l'application "MyMQTT") :
1. Créez une connexion avec les paramètres suivants :
   - **Serveur (Host)** : `broker.hivemq.com`
   - **Port** : `1883`
2. Connectez-vous et abonnez-vous (Subscribe) au deux topics.

---

## Scénarios à tester dans la simulation

1. **Test du canal Normal** :
   - Poussez le potentiomètre SpO2 (Oxygène) complètement à droite (100%).
   - Placez le Rythme Cardiaque au milieu (~110 BPM).
   - *Résultat* : La LED verte s'allume. Le client MQTT reçoit le payload sur le topic `emergencyroute/vitals/normal`.

2. **Test du canal Critique (Urgence)** :
   - Baissez l'oxygène au minimum.
   - *Résultat* : La LED rouge s'allume. Le client MQTT reçoit désormais les payloads sur le topic `emergencyroute/vitals/critical`.

3. **Test de Perte de réseau** :
   - Basculez l'interrupteur réseau (Slide-switch) pour couper la connexion.
   - *Résultat* : Le client MQTT ne reçoit plus rien. Le terminal de l'ESP32 affiche que les données sont mises en tampon local.
   - Remettez l'interrupteur pour activer le réseau.
   - *Résultat* : L'intégralité des données stockées dans le buffer local pendant la coupure sont envoyées d'un coup vers le client MQTT.
   ![les potentiomètres](diagram.png)
