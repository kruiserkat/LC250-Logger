// Minimal stand-ins so the sketch compiles on a PC (syntax/type check only).
#pragma once
#include <cstdint>
#include <cstring>
#include <cstdlib>
#include <cmath>
#include <string>
#include <math.h>
enum { A0 = 14, A1, A2, A3, A4, A5 }; enum { LOW = 0, HIGH = 1, OUTPUT = 1 };
inline void pinMode(int, int) {} inline void digitalWrite(int, int) {}
inline int analogRead(int) { return 0; } inline void analogWrite(int, int) {}
inline void analogReadResolution(int) {} inline void analogWriteResolution(int) {}
inline unsigned long millis() { return 0; } inline unsigned long micros() { return 0; } inline void delay(unsigned long) {}
template <class T> T constrain(T x, T a, T b) { return x < a ? a : x > b ? b : x; }
struct String : std::string { String(const char *s) : std::string(s) {} bool operator==(const char *o) const { return std::string(*this) == o; } bool operator!=(const char *o) const { return !(*this == o); } };
struct SerialT { void begin(long) {} int available() { return 0; } int read() { return -1; }
  template <class T> void print(T) {} template <class T> void print(T, int) {} template <class T> void println(T) {} template <class T> void println(T, int) {} void println() {} };
inline SerialT Serial;
