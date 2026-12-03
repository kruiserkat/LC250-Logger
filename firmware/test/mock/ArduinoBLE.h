#pragma once
#include <cstdint>
enum { BLERead = 1, BLENotify = 2 };
struct BLEService { BLEService(const char *) {} void addCharacteristic(struct BLECharacteristic &) {} };
struct BLECharacteristic { BLECharacteristic(const char *, int, int) {} bool writeValue(const uint8_t *, int) { return true; } };
struct BLELocal { bool begin() { return true; } void setLocalName(const char *) {} void setDeviceName(const char *) {}
  void setAdvertisedService(BLEService &) {} void addService(BLEService &) {} void advertise() {} void poll() {} bool connected() { return false; } };
inline BLELocal BLE;
inline void BLEService_dummy() {}
