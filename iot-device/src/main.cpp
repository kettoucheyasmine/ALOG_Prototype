#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

const char* ssid = "Wokwi-GUEST";
const char* password = "";
const char* mqtt_server = "broker.hivemq.com"; // Broker MQTT public de test

const char* topic_normal = "emergencyroute/vitals/normal";
const char* topic_critical = "emergencyroute/vitals/critical";

// Pins
const int pinSpO2 = 34;      // Potentiomètre SpO2
const int pinPulse = 35;     // Potentiomètre Rythme Cardiaque
const int pinSwitchNet = 12; // Interrupteur simulation tunnel (ON = Réseau actif, OFF = Hors-ligne)
const int ledGreen = 2;      // LED verte (Etat Stable)
const int ledRed = 4;        // LED rouge (Alerte)

WiFiClient espClient;
PubSubClient client(espClient);

struct VitalRecord {
  int pulse;
  int spo2;
  unsigned long timestamp;
  bool isAlert;
};
const int BUFFER_SIZE = 50;
VitalRecord offlineBuffer[BUFFER_SIZE];
int bufferIndex = 0;

void setup_wifi() {
  delay(10);
  Serial.println("Connexion au WiFi...");
  WiFi.begin(ssid, password);
  int counter = 0;
  while (WiFi.status() != WL_CONNECTED && counter < 10) {
    delay(500);
    Serial.print(".");
    counter++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi Connecte !");
  }
}

void reconnect() {
  while (!client.connected() && WiFi.status() == WL_CONNECTED && digitalRead(pinSwitchNet) == HIGH) {
    Serial.print("Tentative connexion MQTT...");
    
    String clientId = "Ambulance_Device_" + String(random(0, 10000));
    
    if (client.connect(clientId.c_str())) {
      Serial.println("Connecte au Broker MQTT");
    } else {
      Serial.print("Echec, rc=");
      Serial.print(client.state());
      Serial.println(" Ressaie dans 2 secondes");
      delay(2000);
    }
  }
}

void sendToMQTT(int pulse, int spo2, bool isCritical, bool isBuffered) {
  StaticJsonDocument<200> doc;
  doc["ambulance_id"] = "AMB-04";
  doc["pulse"] = pulse;
  doc["spo2"] = spo2;
  doc["critical"] = isCritical;
  doc["buffered"] = isBuffered;
  doc["timestamp"] = millis();

  char buffer[256];
  serializeJson(doc, buffer);

  const char* activeTopic = isCritical ? topic_critical : topic_normal;
  
  Serial.printf("Publication sur [%s] : %s\n", activeTopic, buffer);
  client.publish(activeTopic, buffer);
}

void setup() {
  Serial.begin(115200);
  pinMode(pinSwitchNet, INPUT_PULLUP);
  pinMode(ledGreen, OUTPUT);
  pinMode(ledRed, OUTPUT);
  
  setup_wifi();
  client.setServer(mqtt_server, 1883);
}

void loop() {
  int rawSpO2 = analogRead(pinSpO2);
  int spo2 = map(rawSpO2, 0, 4095, 70, 100); // 70% a 100%
  int rawPulse = analogRead(pinPulse);
  int pulse = map(rawPulse, 0, 4095, 40, 180); // 40 a 180 bpm

  bool networkAllowed = (digitalRead(pinSwitchNet) == HIGH);
  bool isCritical = (spo2 < 90 || pulse > 120 || pulse < 50);

  if (isCritical || !networkAllowed) {
    digitalWrite(ledRed, HIGH);
    digitalWrite(ledGreen, LOW);
  } else {
    digitalWrite(ledRed, LOW);
    digitalWrite(ledGreen, HIGH);
  }

  if (networkAllowed && WiFi.status() == WL_CONNECTED) {
    if (!client.connected()) {
      reconnect();
    }
    client.loop();

    if (bufferIndex > 0) {
      Serial.printf("Connexion etablie. Envoi de %d enregistrements sauvegardes localement...\n", bufferIndex);
      for (int i = 0; i < bufferIndex; i++) {
        sendToMQTT(offlineBuffer[i].pulse, offlineBuffer[i].spo2, offlineBuffer[i].isAlert, true);
      }
      bufferIndex = 0; 
    }

    sendToMQTT(pulse, spo2, isCritical, false);
  } else {
    if (bufferIndex < BUFFER_SIZE) {
      offlineBuffer[bufferIndex] = {pulse, spo2, millis(), isCritical};
      bufferIndex++;
      Serial.printf("[HORS-LIGNE] Donnees sauvegardees localement (%d/%d)\n", bufferIndex, BUFFER_SIZE);
    } else {
      Serial.println("[HORS-LIGNE] Tampon plein, écrasement des anciennes donnees !");
      for(int i = 1; i < BUFFER_SIZE; i++) {
        offlineBuffer[i-1] = offlineBuffer[i];
      }
      offlineBuffer[BUFFER_SIZE-1] = {pulse, spo2, millis(), isCritical};
    }
  }


  int sleepTime = isCritical ? 2000 : 8000;
  delay(sleepTime);
}
