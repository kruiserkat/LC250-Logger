import sys
S = []  # current svg parts
def svg_start(w, h): S.clear(); S.append(f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif" font-size="13">')
def line(*pts, c="#222", w=2, dash=None):
    d = " ".join(f"{x},{y}" for x, y in pts)
    S.append(f'<polyline points="{d}" fill="none" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{dash}"' if dash else '') + '/>')
def text(x, y, t, size=13, anchor="start", c="#222", bold=False):
    S.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{c}"' + (' font-weight="bold"' if bold else '') + f'>{t}</text>')
def box(x, y, w, h, fill="#f4f6f9", c="#222", r=6):
    S.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{c}" stroke-width="2"/>')
def dot(x, y, c="#222"): S.append(f'<circle cx="{x}" cy="{y}" r="4" fill="{c}"/>')
def pin(x, y): S.append(f'<circle cx="{x}" cy="{y}" r="4" fill="#fff" stroke="#222" stroke-width="2"/>')
def res_h(x1, x2, y, label, c="#222"):
    m = (x1 + x2) / 2; line((x1, y), (m - 25, y), c=c); line((m + 25, y), (x2, y), c=c)
    S.append(f'<rect x="{m-25}" y="{y-8}" width="50" height="16" fill="#fff" stroke="{c}" stroke-width="2"/>'); text(m, y - 13, label, 12, "middle")
def res_v(x, y1, y2, label, c="#222", left=False):
    m = (y1 + y2) / 2; line((x, y1), (x, m - 20), c=c); line((x, m + 20), (x, y2), c=c)
    S.append(f'<rect x="{x-8}" y="{m-20}" width="16" height="40" fill="#fff" stroke="{c}" stroke-width="2"/>')
    text(x - 14 if left else x + 14, m + 4, label, 12, "end" if left else "start")
def cap_v(x, y1, y2, label):
    m = (y1 + y2) / 2; line((x, y1), (x, m - 4)); line((x, m + 4), (x, y2))
    line((x - 12, m - 4), (x + 12, m - 4), w=3); line((x - 12, m + 4), (x + 12, m + 4), w=3); text(x + 16, m + 4, label, 12)
def gnd(x, y, label=None):
    line((x, y), (x, y + 8)); line((x - 12, y + 8), (x + 12, y + 8)); line((x - 7, y + 13), (x + 7, y + 13)); line((x - 2, y + 18), (x + 2, y + 18))
    if label: text(x + 16, y + 16, label, 11, c="#555")
def v5(x, y):
    line((x, y), (x, y - 10)); line((x - 10, y - 10), (x + 10, y - 10)); text(x, y - 15, "+5V", 12, "middle", bold=True)
def svg_end(): S.append('</svg>'); return "\n".join(S)

# ---------------- Drawing 1: listen-only sensor logger ----------------
svg_start(900, 620)
text(20, 28, "Sensor logger (listen-only) wiring", 17, bold=True)
text(20, 48, "All ⏚ = Arduino GND. Truck connections only touch the 100 kΩ resistors.", 12, c="#555")
box(20, 75, 170, 270, fill="#fff7e6"); text(105, 98, "Boost sensor", 13, "middle", bold=True); text(105, 114, "connector (back-probed)", 11, "middle", c="#555")
box(20, 395, 170, 70, fill="#fff7e6"); text(105, 418, "Sensor 2 (optional)", 13, "middle", bold=True)
AX = 640
box(AX, 75, 160, 420, fill="#e8f1fb"); text(AX + 80, 280, "Arduino", 15, "middle", bold=True); text(AX + 80, 298, "Uno R4 WiFi", 13, "middle")
chans = [(140, "5 V REF", "A2", "#b5651d"), (230, "SIGNAL", "A1", "#1a7f37"), (320, "SENSOR GND", "A3", "#555"), (440, "SIGNAL 2", "A4", "#1a7f37")]
for y, name, ap, col in chans:
    pin(190, y); text(180, y - 8, name, 12, "end", c=col, bold=True)
    res_h(190, 360, y, "R 100 kΩ", c=col)
    dot(420, y); line((360, y), (AX, y), c=col)
    res_v(420, y, y + 60, "100 kΩ", left=True); gnd(420, y + 60)
    line((420, y + 0), (500, y), c=col); dot(500, y); cap_v(500, y, y + 60, "100 nF"); gnd(500, y + 60)
    pin(AX, y); text(AX + 10, y + 4, ap, 13, bold=True)
pin(AX, 480); text(AX + 10, 484, "GND", 13, bold=True); line((AX, 480), (AX - 40, 480)); gnd(AX - 40, 480)
line((AX + 160, 250), (850, 250)); text(AX + 152, 245, "USB-C", 12, "end")
box(805, 255, 85, 70, fill="#fff"); text(847, 280, "12 V USB-C", 11, "middle"); text(847, 296, "adapter", 11, "middle"); text(847, 312, "(cab outlet)", 10, "middle", c="#555")
S.append('<rect x="20" y="555" width="590" height="46" rx="6" fill="#fdecec" stroke="#c62828" stroke-width="2"/>')
text(32, 575, "SENSOR GND only goes through its own resistor to A3.", 13, c="#c62828", bold=True)
text(32, 593, "Never tie it to Arduino GND (ground loop). Sensor 2 shares the 5 V REF and GND.", 12, c="#c62828")
drawing1 = svg_end()

# ---------------- Drawing 2: bench piggyback ----------------
svg_start(900, 520)
text(20, 28, "Bench piggyback wiring", 17, bold=True)
text(20, 48, "Pot = fake boost sensor. Meter = fake ECU input. All ⏚ = Arduino GND, +5V = Arduino 5V.", 12, c="#555")
# Arduino along the bottom, pins on top edge
box(60, 400, 700, 90, fill="#e8f1fb"); text(410, 465, "Arduino Uno R4 WiFi", 15, "middle", bold=True)
P = {"5V": 100, "GND": 160, "A1": 260, "A0": 380, "A3": 440, "D7": 600}
for n, x in P.items(): pin(x, 400); text(x, 420, n, 13, "middle", bold=True)
v5(100, 380); line((100, 380), (100, 400)); line((160, 400), (160, 382)); text(160, 376, "⏚", 14, "middle")
# pot
res_v(200, 130, 230, "10 kΩ pot", left=True); v5(200, 130); gnd(200, 230)
S.append('<polygon points="212,180 224,174 224,186" fill="#222"/>'); line((224, 180), (260, 180), c="#1a7f37"); dot(260, 180, "#1a7f37")
line((260, 180), (260, 400), c="#1a7f37"); text(268, 300, "SENSOR", 12, c="#1a7f37", bold=True)
line((260, 180), (260, 95), (580, 95), (580, 150), c="#1a7f37")
# DAC path
line((380, 400), (380, 122), (480, 122), (480, 68), (660, 68), (660, 150), c="#1f4fb4"); text(388, 300, "DAC", 12, c="#1f4fb4", bold=True)
dot(380, 340, "#1f4fb4"); line((380, 340), (440, 340), (440, 400), c="#1f4fb4"); text(410, 333, "jumper", 11, "middle", c="#1f4fb4")
# relay module
box(520, 150, 180, 150, fill="#f3ecfb"); text(610, 230, "Relay module", 13, "middle", bold=True); text(610, 246, "5 V, SPDT", 11, "middle", c="#555")
pin(580, 150); text(580, 168, "NC", 12, "middle", bold=True); pin(660, 150); text(660, 168, "NO", 12, "middle", bold=True)
pin(700, 200); text(690, 204, "COM", 12, "end", bold=True)
line((690, 196), (600, 172), c="#7b3fb3", w=2); line((690, 196), (650, 172), c="#7b3fb3", dash="4 3")
text(610, 196, "off", 10, "middle", c="#7b3fb3")
pin(560, 300); text(560, 290, "VCC", 11, "middle")
line((560, 300), (560, 330)); text(560, 345, "+5V", 12, "middle", bold=True)
pin(610, 300); text(610, 290, "IN", 11, "middle"); line((610, 300), (610, 360), (600, 360), (600, 400), c="#7b3fb3")
pin(670, 300); text(670, 290, "GND", 11, "middle"); line((670, 300), (670, 320)); gnd(670, 320)
# meter
line((700, 200), (820, 200), (820, 225), c="#7b3fb3"); text(760, 192, "ECU", 12, "middle", c="#7b3fb3", bold=True)
S.append('<circle cx="820" cy="260" r="35" fill="#fff" stroke="#222" stroke-width="2"/>'); text(820, 266, "V", 20, "middle", bold=True)
text(865, 250, "meter", 11, c="#555"); text(825, 222, "+", 13); line((820, 295), (820, 320)); gnd(820, 320)
S.append('<rect x="772" y="400" width="122" height="86" rx="6" fill="#fdf6e3" stroke="#b08900" stroke-width="1.5"/>')
text(780, 420, "Relay off (no", 11, c="#7a5d00"); text(780, 436, "power, reset, fault):", 11, c="#7a5d00"); text(780, 454, "COM = NC = sensor", 11, c="#7a5d00", bold=True); text(780, 472, "Factory signal.", 11, c="#7a5d00")
drawing2 = svg_end()

html = open(sys.argv[1]).read().replace("<!--DRAWING1-->", drawing1).replace("<!--DRAWING2-->", drawing2)
open(sys.argv[2], "w").write(html)
