#pragma once
struct WDTT { bool begin(unsigned long) { return true; } void refresh() {} };
inline WDTT WDT;
