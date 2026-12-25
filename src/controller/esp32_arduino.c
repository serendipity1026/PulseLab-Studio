// Save as PulseLabESP32.ino. Select the correct board and USB/UART console.
// Standalone communication check only. No ADC, output controls or power stage.
#include <Arduino.h>
void setup() { Serial.begin(115200); }
void loop() {
  static unsigned long seq=0;
  Serial.printf("PLTEST,ESP32,%lu,%lu\r\n",seq++,millis());
  delay(100);
}
