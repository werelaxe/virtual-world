# The life of the city — Saint Petersburg

Specification of everything that moves, shines and sounds in the historic centre: vehicles, public transport,
horse carriages, people, animals, boats, daylight and weather, the night, and the soundscape. Written for the
simulation systems in `src/sim/` (traffic, transit, pedestrians, animals, birds, boats), for `src/render/` (sky,
lighting, weather) and for `src/audio/`. Companion to `docs/style/architecture.md` (houses) and
`docs/style/street.md` (everything fixed to the street). Where this document needs a fixed object (a stop, a wire,
a lamp, a railing) it points there and gives only what moves or changes.

**Contents.** §0 how to read · §1 what makes the city's life look like itself · §2 the master clock (seasons, day
types, hourly activity) · §3 road vehicles · §4 public transport · §5 horse carriages · §6 people · §7 animals ·
§8 water traffic · §9 light and weather · §10 the night · §11 sound · §12 the calendar of special days ·
§13 budgets, draw distances and spawn rules · §14 the most common mistakes · §15 sources and gaps.

## 0. How to read this document

**Provenance marks.** Every number carries one of these. A table header with a mark applies to the whole table
unless a cell says otherwise.

| mark | meaning | trust |
|---|---|---|
| **[S:key]** | read on 2026-12-14 in a publication; key → §15. Keys flagged "summary" in §15 were read only as a search-result summary, not as the page itself | fact (summary keys: probably right) |
| **[C]** | computed by me on 2026-12-14 with the NOAA solar-position formulas for 59.939° N, 30.316° E, clock = UTC+3. Checked against two published values: day length 5 h 53 min / 18 h 50 min (published 5 h 51 / 18 h 50) and midnight sun depression 6.6° (published 6°38′) | exact to ±1 min, ±0.1° |
| **[N]** | a reference figure quoted from memory: a vehicle data sheet, a national standard (GOST), a textbook value in acoustics, photometry or zoology. Not re-read today | very likely right |
| **[E]** | my own estimate from general knowledge of the city | sensible default, ±25 % |
| **[E−]** | an estimate I am unsure of | fallback only |

**Units and frame.** Metres, seconds, m/s unless a cell says km/h. World frame as in `CLAUDE.md` (+X east, +Y up,
+Z south). Compass azimuths in degrees clockwise from north. Colours are sRGB hex in dry overcast daylight.
Sound levels are A-weighted decibels at the listener unless a reference distance is given.

**Time.** The city clock is UTC+3 all year (no summer time). `ctx.env.time` is that clock in hours,
`ctx.env.dayOfYear` is 1..365. Solar noon is at **12:43–13:13** on the clock, not at 12:00 [C], so "morning" light
lasts until about 13:00. Day of week, when a rule needs one: `dow = (dayOfYear + 2) mod 7` with 0 = Monday (true
for 2026).

**Inputs the systems have** (`docs/data-format.md`): `Way` (class `k`, name `n`, lanes `ln`, width `w`, one-way
`ow`, bridge `br`), `Rail` (`k: tram`), `BridgePiece` (`n`, `rise`, `th`, `ax`), water polygons (`k`, `n`), `Prop`
(`stop`, `subway`, `bench`, `fountain`, `memorial`, `tree`, `crossing`, `signal`), `Poi` (`k`, `n`), buildings
with wall flags, `manifest.landmarks`, `manifest.sim`, and the navigation graph in `nav.vwz` (not yet specified at
the time of writing; rules here are written against street classes and names so they can be bound to it later).

**Street tiers.** This document uses the tiers of `street.md` §2.1 unchanged: **A** parade, **B** main,
**C** ordinary, **D** lane or yard, **P** pedestrian, **E** Soviet district. Three sub-zones of Nevsky are added
because its life differs along its 4.5 km [S:WP-NEV]: **N1** Admiralty → Fontanka (the tourist core, 2.0 km),
**N2** Fontanka → площадь Восстания (1.0 km), **N3** "Old Nevsky", площадь Восстания → Lavra (1.5 km, tier B).

**Randomness.** Deterministic where it affects what stands in the world (which window is lit, where a busker
plays today): seed `core/rng.js` from a stable id plus `dayOfYear`. Free-running agents (a pigeon's next hop) may
use a per-system seeded stream.

**How densities are given.** "Per 100 m" always means per 100 m of **one pavement** for people and per 100 m of
**one lane** for vehicles, at the *real* level. Every system multiplies by its own density setting
(§13 gives defaults below 1.0 and hard caps).

---

## 1. What makes the city's life look like itself

Sixteen invariants. A simulation that gets these right will be recognised even with crude models.

1. **Low light from the side, all year.** The sun never climbs above 53.5° and from 20 November to 20 January
   never above 10° [C]: winter days are one long sunrise that runs into sunset. Shadows are 0.74 × the height of
   the caster at best and 8.6 × at the winter noon [C]. Streets lie in shade; spires and domes catch the sun.
2. **White Nights.** From 25–26 May to 16–17 July the night is twilight only [S:CL][S:WN]. At the solstice the
   sun at 01:00 is 6.6° below the horizon due north [C]: the northern sky stays peach and turquoise, the lamps
   look pale, and thousands of people stand on the embankments at one in the morning.
3. **The bridges open.** Every night from April to November the Neva bridges rise for ships (Palace Bridge at
   01:10) [S:MOST]. Crowds, boats, lit steel leaves standing against the sky, a queue of taxis, then a convoy of
   cargo ships sliding through the middle of the city.
4. **Boats everywhere, with loudspeakers.** 678 passenger vessels, 5.2 million passengers in a season
   [S:DP26]. On the Moika a low white boat passes every minute or two, and from each comes the amplified voice
   of a guide. On the Nevsky bridges barkers with megaphones sell the trips.
5. **Gulls over the roofs.** You hear the sea in the middle of the city: herring and common gulls [S:GULL]
   wheel over every canal and laugh from the roofs at four in the morning in June.
6. **Wires and poles in motion.** Blue trolleybuses [S:FL] under paired wires run the whole length of Nevsky;
   red-and-white and retro green trams [S:F13][S:RET] ring along Sadovaya. Turquoise ("лазурный") gas buses
   [S:WB-BUS] are the third colour of the street.
7. **The noon gun.** At 12:00:00 a howitzer fires a blank from the Peter and Paul Fortress [S:NS]. Pigeons
   lift off all over the centre, tourists flinch, residents check their watches.
8. **A grey, white and black car fleet, parked nose to tail.** 71 % of cars are grey, white or black
   [S:TJC]; from November to March they share one more colour, road dirt.
9. **Dark clothes, bright rain capes.** Residents dress in black, graphite and navy [E]; when it rains the
   tourists turn yellow, blue and pink in thin plastic ponchos [E].
10. **Crowds are lumpy.** Nevsky's north pavement carries a hundred people per 100 m while a lane thirty metres
    away is empty and a courtyard behind an arch holds one cat (§6.2). Density must fall by a factor of 20
    within one block.
11. **People sit on stone.** On the granite steps down to the water, on the Strelka, on the parapet of Palace
    Embankment, on the steps of Kazan Cathedral, on the grass of the Field of Mars [E].
12. **Costumes and carriages around the palaces.** A "Peter I" and a "Catherine II" pose for photographs at
    Palace Square, Kazan Cathedral, St Isaac's and the Bronze Horseman [S:F24R]; white carriages with a pair of
    horses wait for fares at the edge of the squares (§5).
13. **The courtyard hush.** Step through an arch and the traffic drops by 20–25 dB and loses its treble (§11.4);
    what remains is pigeons, a door, a radio, steps echoing between four walls.
14. **Drizzle, not downpour.** Precipitation falls on about 200 days and 1 300 hours of the year but totals only
    666 mm [S:CL]: the typical rain is fine, slanting and long, and the asphalt is wet far more often than it
    is raining.
15. **Winter is dark, wet and lamp-lit.** Sunset at 15:54 on 21 December [C], snow that turns to brown slush on
    the roadway within a day, steam from manholes, garlands over Nevsky, scraping shovels at six in the morning.
16. **Rats, cats, crows.** About 400 000 rats, 300 000–350 000 crows and 300 000–500 000 pigeons share the city
    with 5.6 million people [N]; a rat along a canal wall at dusk and a cat on a courtyard windowsill are
    part of the picture.

---

## 2. The master clock

One table drives every population. Each system multiplies its real densities (§3–§8) by the factor of the current
hour, by the season factor and by the weather factor. Interpolate linearly between the hours.

### 2.1 Seasons [E, boundaries anchored on S:CL, S:MOST]

| name | dates | day of year | what changes |
|---|---|---|---|
| deep winter | 1 Dec – 15 Mar | 335–74 | snow and slush, no boats, ice on canals, down coats, lamps on by 16:00–17:30, New Year lights 1 Dec–15 Jan |
| spring | 16 Mar – 20 May | 75–140 | dirty thaw, then dust; boats from 20 Apr; leaf-out 5–15 May (street.md §11.6); smelt fishermen on the embankments |
| summer | 21 May – 10 Sep | 141–253 | White Nights 25 May–17 Jul; full boat traffic; terraces; tourists at maximum; poplar fluff to end of June |
| autumn | 11 Sep – 30 Nov | 254–334 | rain, wind from the gulf, leaf fall 25 Sep–31 Oct, boats thin out and stop by mid November |

### 2.2 Month factors

| month | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec | source |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| tourists | 0.45 | 0.30 | 0.35 | 0.50 | 0.85 | 1.00 | 1.00 | 0.95 | 0.65 | 0.45 | 0.35 | 0.40 | [E]; 1–8 Jan use 0.9, 25–31 Dec 0.7. Anchor: 12.5 million visitors in 2025 [S:TUR] |
| residents on foot | 0.85 | 0.85 | 0.90 | 1.00 | 1.05 | 1.00 | 0.90 | 0.90 | 1.05 | 1.00 | 0.95 | 0.95 | [E]; July–August the city empties to the dachas |
| cars | 0.95 | 1.00 | 1.00 | 1.00 | 1.00 | 0.95 | 0.85 | 0.85 | 1.05 | 1.05 | 1.00 | 1.05 | [E] |
| excursion boats | 0 | 0 | 0 | 0.15 | 0.70 | 1.00 | 1.00 | 0.95 | 0.60 | 0.30 | 0.05 | 0 | [E]; season dates §8.6 [S:MOST] |
| scooters and bicycles | 0 | 0 | 0.2 | 0.6 | 1.0 | 1.0 | 1.0 | 1.0 | 0.9 | 0.5 | 0.15 | 0 | [E]; kick-sharing opens in early March [S:KICK] |
| street musicians, costumed figures, artists | 0.15 | 0.15 | 0.25 | 0.5 | 0.9 | 1.0 | 1.0 | 1.0 | 0.7 | 0.4 | 0.2 | 0.25 | [E] |

Of the visitors, 94 % are Russian: 433 000 came from CIS countries and 341 000 from other countries in 2025
[S:TUR]. Guide flags, signs held up by greeters and speech babble are therefore Russian first.

### 2.3 Hourly activity factors [E]

Each column is relative to its own peak (1.00). "wd" = Monday–Friday, "we" = Saturday, Sunday and holidays.

| hour | cars wd | cars we | residents wd | residents we | tourists | transit in service | boats | nightlife (Fri, Sat) |
|---|---|---|---|---|---|---|---|---|
| 00 | 0.15 | 0.25 | 0.10 | 0.25 | 0.30 | 0.30 | 0.35 | 1.00 |
| 01 | 0.10 | 0.18 | 0.05 | 0.15 | 0.25 | 0.05 | 0.50 | 1.00 |
| 02 | 0.07 | 0.12 | 0.03 | 0.10 | 0.15 | 0 | 0.40 | 0.80 |
| 03 | 0.05 | 0.08 | 0.02 | 0.06 | 0.08 | 0 | 0.20 | 0.50 |
| 04 | 0.05 | 0.06 | 0.02 | 0.04 | 0.04 | 0 | 0.10 | 0.30 |
| 05 | 0.10 | 0.07 | 0.04 | 0.03 | 0.03 | 0.15 | 0 | 0.10 |
| 06 | 0.30 | 0.10 | 0.15 | 0.05 | 0.04 | 0.60 | 0 | 0 |
| 07 | 0.60 | 0.18 | 0.45 | 0.10 | 0.08 | 0.90 | 0 | 0 |
| 08 | 0.90 | 0.30 | 0.85 | 0.20 | 0.15 | 1.00 | 0 | 0 |
| 09 | 1.00 | 0.45 | 0.90 | 0.35 | 0.30 | 1.00 | 0.05 | 0 |
| 10 | 0.90 | 0.60 | 0.65 | 0.55 | 0.55 | 0.85 | 0.25 | 0 |
| 11 | 0.85 | 0.75 | 0.60 | 0.75 | 0.75 | 0.80 | 0.50 | 0 |
| 12 | 0.85 | 0.85 | 0.70 | 0.90 | 0.90 | 0.80 | 0.70 | 0 |
| 13 | 0.85 | 0.90 | 0.80 | 1.00 | 1.00 | 0.80 | 0.85 | 0 |
| 14 | 0.88 | 0.95 | 0.75 | 1.00 | 1.00 | 0.80 | 0.95 | 0 |
| 15 | 0.90 | 1.00 | 0.75 | 1.00 | 1.00 | 0.85 | 1.00 | 0 |
| 16 | 0.95 | 1.00 | 0.80 | 1.00 | 1.00 | 0.95 | 1.00 | 0 |
| 17 | 1.00 | 1.00 | 0.95 | 1.00 | 1.00 | 1.00 | 1.00 | 0.10 |
| 18 | 1.00 | 0.95 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 0.20 |
| 19 | 0.90 | 0.90 | 0.95 | 0.95 | 0.95 | 0.95 | 0.95 | 0.35 |
| 20 | 0.70 | 0.80 | 0.80 | 0.90 | 0.90 | 0.80 | 0.85 | 0.50 |
| 21 | 0.55 | 0.65 | 0.60 | 0.75 | 0.80 | 0.65 | 0.70 | 0.65 |
| 22 | 0.40 | 0.50 | 0.40 | 0.55 | 0.65 | 0.50 | 0.50 | 0.80 |
| 23 | 0.25 | 0.35 | 0.22 | 0.40 | 0.45 | 0.40 | 0.40 | 0.95 |

Corrections:

- **White Nights** (25 May–17 Jul): multiply the tourist column by 1.6 for hours 22–02, and never let it fall
  below 0.10 at any hour on embankments and squares.
- **Boats at night** exist only in the navigation season and only on the Neva: after 23:00 the canals are empty.
- **Winter**: shift the tourist column so that it peaks 12–16 and is 0.3 of its table value after 20:00, except
  25 December–8 January.
- **Nightlife** applies only to the streets listed in §6.2 and adds to the resident column there.

### 2.4 Weather factors [E]

| condition | residents | tourists | sitting and standing | cars | boats | notes |
|---|---|---|---|---|---|---|
| dry, calm, ≥ 15 °C, sun | 1.1 | 1.3 | 1.5 | 1.0 | 1.2 | the first such day in April or May: ×1.4 for everything on foot |
| dry overcast | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 | the reference state |
| drizzle | 0.9 | 0.75 | 0.3 | 1.05 | 0.8 | hoods up, 30 % umbrellas |
| rain | 0.8 | 0.55 | 0.05 | 1.1 | 0.6 | 65 % umbrellas, 15 % of tourists in ponchos; boats with glass roofs keep running |
| shower, thunderstorm | 0.4 | 0.25 | 0 | 1.1, speeds ×0.8 | 0.3 | people run for arches, awnings, doorways and bus shelters and stand there until it eases (10–30 min) |
| wind ≥ 10 m/s | 0.9 | 0.7 | 0.3 | 1.0 | 0.5, none in the Neva above 14 m/s | embankments and bridges empty first |
| frost below −10 °C | 0.8 | 0.5 | 0.02 | 1.0 | — | faster walking (+10 %), breath vapour, nobody stands still |
| snowfall | 0.9 | 0.8 | 0.1 | 0.9, speeds ×0.7 | — | |
| fog | 1.0 | 0.9 | 0.8 | 1.0, speeds ×0.85 | 0.7 | |

---

## 3. Road vehicles

### 3.1 What drives through the centre: body types [shares E; dimensions N unless marked]

Shares are of **moving light vehicles** on tier A and B streets in the daytime. Parked rows (street.md §2.2) use
the same mix without the taxi and service rows.

| class | share % | length | width | height | wheelbase | shapes to model it on |
|---|---|---|---|---|---|---|
| small sedan / liftback | 26 | 4.40 (4.2–4.7) | 1.72 | 1.47 | 2.60 | Hyundai Solaris, Kia Rio, VW Polo, Skoda Rapid and Octavia, Lada Vesta and Granta |
| hatchback | 12 | 4.05 (3.6–4.3) | 1.70 | 1.50 | 2.52 | Kia Ceed and Rio X, Lada Granta, Renault Sandero, VW Golf, small city cars 3.6 long |
| compact crossover | 30 | 4.40 (4.2–4.6) | 1.82 | 1.63 | 2.65 | Hyundai Creta, Renault Duster, Haval Jolion, Chery Tiggo, Geely Coolray, Kia Sportage, VW Tiguan, Toyota RAV4; the boxy Lada Niva (3.74 × 1.68 × 1.64) is 1 in 25 of them |
| large SUV | 9 | 4.90 (4.7–5.1) | 1.96 | 1.80 | 2.85 | Toyota Land Cruiser and Prado, BMW X5, Mercedes GLE, Haval H9, Lexus RX |
| large sedan | 8 | 4.90 | 1.86 | 1.46 | 2.85 | Toyota Camry, Kia K5, BMW 5, Mercedes E; black ones with dark glass around government buildings |
| estate | 3 | 4.55 | 1.78 | 1.52 | 2.65 | Skoda Octavia Combi, Lada Largus (4.47 × 1.75 × 1.65, tall and square) |
| people carrier | 3 | 4.95 | 1.93 | 1.93 | 3.00 | VW Multivan and Caravelle, Mercedes V, Hyundai Staria: the tourist transfer and hotel shuttle |
| large van (GAZelle class) | 6 | 5.6–6.0 | 2.07 | 2.5–2.8 | 3.15–3.75 | GAZelle Next (cab 2.14 high, box body up to 3.0), Ford Transit, Mercedes Sprinter (5.93 × 2.02 × 2.6); half are plain white |
| small van | 2 | 4.47 | 1.75 | 1.85 | 2.90 | Lada Largus van, VW Caddy |
| medium truck | 1 | 7.5 | 2.5 | 3.4 | 4.2 | box trucks supplying shops, mostly 05:00–10:00; none in the daytime on N1 |

An old Zhiguli now and then [E]: 0.8 % of the moving and of the parked cars, taken from the small sedans (which
are then 25.2 %), so about one car in 125. The classic three-box saloon of the 1980s, 4.14 × 1.62 × 1.44, wheelbase
2.42 [N], upright and square, plain glass lamps without a strip of diodes, a whip aerial on the wing, mud flaps;
solid paint only, in the colours of its years: white `#E9E7DD` (two in nine), beige `#CBB994`, cherry `#6E1218`,
blue `#23466E`, sea green `#1F5A52`, dark green `#2F4A3A`, red `#A41E1C`, pale grey-blue `#8F9AA0` [E]. Reason: the
owner asked on 2026-12-27 for the classes really seen, an old Zhiguli among them; the share is a guess from street
photographs of the centre, where one turns up in a long row, and may be tuned.

Add in May–September: motorcycles 1 % (2.1 × 0.8 × 1.2, loud: §11.2) and mopeds of food couriers 1 %
(1.8 × 0.7 × 1.1 with a 0.45 m cube box behind the rider).

**Taxis are 12–18 % of moving cars by day and about 60 % between 00:00 and 05:00** [E]. The city register held
62 000 taxis at the start of 2025 [S:TAXI]. Their makes: Kia 19.8 %, Hyundai 17.8 % (Solaris is the most
common single model), Volkswagen 14.3 %, Skoda 8.8 %, Lada 6.4 % [S:DPTX]; so model a taxi as a small sedan in 7
cases out of 10 and a compact crossover or large sedan otherwise. Car-sharing cars are another 2–3 % [E].

**Do not spawn route minibuses (маршрутки).** The commercial minibus routes were closed in the transport
reform of April–July 2022 [S:WB-BUS]; yellow and white minibuses with route numbers no longer exist in the centre.

### 3.2 Colours

The Russian car fleet at the start of 2026: grey (with silver) 27 %, white 24 %, black 20 %, blue 10 %, all other
colours together under 19 %; among cars built in 2025: grey 33 %, white 28 %, black 23 %, blue 4.8 % [S:TJC]. The
centre of Petersburg has a newer fleet than the country, so the table leans slightly towards the second set.

| colour | weight % | hex (pick one per car) | note |
|---|---|---|---|
| white | 24 | `#F1F2F0`, `#E8E9E6` (pearl) | 61 % of GAZelle-class vans are white [S:TJC]: use 60 % for the van rows |
| dark and mid grey | 16 | `#474B50`, `#5F6368`, `#6E7276` | "wet asphalt"; crossovers of Chinese makes are grey in about 40 % of cases [S:TJC] |
| silver, light grey | 13 | `#B4B7BA`, `#9EA2A6` | older cars |
| black | 21 | `#0E0F11`, `#1A1B1E` | more than a third of BMW, Mercedes and Infiniti [S:TJC]: use 40 % for the large sedan and large SUV rows |
| blue | 8 | `#1E2F4F`, `#2B4C7E`, `#3C6EA5` | navy dominates |
| red, burgundy | 5 | `#9E1B1E`, `#6B1420` | |
| brown, beige, bronze | 5 | `#5A4636`, `#8C7B66`, `#B8A88E` | peak of fashion 2015–2016 [S:TJC] |
| dark green | 2.5 | `#2F4A3A`, `#4B5D3C` | 11 % of UAZ [S:TJC] |
| orange, yellow | 1.5 | `#D9531E`, `#E0B01C` | private cars only; taxis are separate |
| other | 4 | `#6FA8C8`, `#2E8C8C`, `#4D3B6B` | light blue, turquoise, violet |

Finish and state [E]:

- 70 % metallic (roughness 0.25–0.35, clear-coat highlight), 30 % solid. Near the camera the paint is two
  layers: the colour coat (roughness 0.42 metallic, 0.55 solid) under a lacquer of roughness 0.08, reflectance 0.06
  at a right angle (0.04 is the physical value; 0.06 reads better against the small reflection map), which mirrors
  the sky, a line of fronts either side of the car and the roadway. What it mirrors is drawn 1.9 times brighter
  when seen square on, falling to 1 at a grazing angle [E, 2026-12-27: the real sky and sunlit fronts are many
  times brighter than paint, our tone-mapped ones are not, and at 1 the lacquer did not show by day]. One car in six is old and its lacquer has gone
  dull (roughness 0.16); road dirt takes the lacquer away where it lies.
- **Dirt.** From 1 November to 31 March and for a day after any rain, 80 % of cars carry a grey-brown film on the
  lower body: blend the albedo towards `#6B655C` by 0.3–0.7 below the window line and by 0.1–0.3 above it,
  roughness 0.8; rear panel and number plate worst. In summer 30 % carry pale dust (`#8D877C`, 0.15).
- **Snow.** From December to March parked cars carry a snow cap 0.03–0.25 thick on roof, bonnet and boot after
  each snowfall; 1 car in 12 has not moved for weeks and is a white mound with a dark ring of thaw around it.
- **Lights.** Dipped headlights or daytime running lights are on at all times, day and night [N: traffic rules].
  Half the fleet has cold white LED or xenon lamps (`#EAF2FF`), half warm halogen (`#FFE2B0`). Rear lamps
  `#D01818`, indicators `#FF9A1A` at 1.5 Hz.
- **Plates** [N]: front and rear, 0.52 × 0.112, white `#F4F4F2` with black characters in the pattern
  `А 123 ВС` and a region box at the right (`78`, `98`, `178`, `198` for the city; `47`, `147` for the region)
  over `RUS` and a small flag. Each car has its own number, the same front and rear; only the twelve letters with
  a Latin twin are used (`А В Е К М Н О Р С Т У Х`). Shares [E]: the city 70 %, the region 24 %, visitors 6 %
  (`77`, `750`, `53`, `10`: Moscow and its region, Novgorod, Karelia). A police car carries a blue plate
  `#264C95` with white characters, a letter and four digits [N: the pattern; the shade E]. Buses carry yellow plates `#F2C200` in the pattern `АВ 123` + region. Trams and
  trolleybuses have no plates: a four-digit fleet number is painted in black or white on the front, both sides
  and the rear.

### 3.3 Vehicles with a livery

| vehicle | body, dimensions | livery | where and when | source |
|---|---|---|---|---|
| taxi, city livery | small sedan | **white body with a yellow reflective stripe** along both sides (`#FFD400`, about 0.18 high at door-handle height [E]), an orange-yellow roof lamp 0.30 × 0.12 × 0.12, an aggregator sticker on the rear doors (yellow-black-red or yellow-black checkers) | mandatory for new licences from 1 September 2023; half of the fleet complied by February 2025. Of 100 taxis: 50 city livery, 15 wrapped fully yellow `#F7C600`, 35 ordinary cars of any colour with only a sticker and a roof lamp | rule and share [S:TAXI]; stripe size and split [E] |
| car-sharing | small sedan or compact crossover, clean, recent | white with one fleet colour as a large door graphic and bonnet logo: teal `#19B5C8`, orange `#FF6B1A` or violet `#5B3FD6` | parked at kerbs like private cars, 1 in 30 parked cars on tier B/C | [E−] colours are approximate brand colours |
| parcel and grocery vans | large or small van | white with one logo colour on the sides: blue `#005BFF`, magenta-purple `#A6119F`, green `#1AB248`, yellow `#FFCC00` with black, green `#2D8B4E` | double-parked with hazard lights for 2–6 min outside shops and entrances, 08:00–21:00; 1 per 150 m on tier B/C at any time | [E] |
| post | large van or 7 m box truck | blue `#0055A6` with a white band and `ПОЧТА РОССИИ` in white | by post offices | [E] |
| police patrol | small sedan (Lada Vesta 4.41 × 1.76 × 1.50), UAZ Patriot 4.75 × 1.90 × 1.91, grey UAZ van 4.36 × 1.94 × 2.06 | white body, a blue band `#1D3F9A` 0.25 high along each side with `ПОЛИЦИЯ` (traffic police: `ДПС`) in white, blue bonnet stripe, a low light bar: blue, with red on traffic-police cars | one parked at each end of Palace Square and at площадь Восстания; a patrol car passes a tier A point every 10–15 min; flashing lights without siren when parked at an incident | scheme [N: GOST R 50574]; frequencies [E] |
| ambulance | large van: GAZelle Next, Ford Transit, Mercedes Sprinter, 5.6–6.0 × 2.07 × 2.6–2.8 | white (85 %) or lemon yellow `#E6E32A` (intensive care, 15 %); red band `#D0181C` 0.25 high along the waist with white `СКОРАЯ МЕДИЦИНСКАЯ ПОМОЩЬ`, `103` on the sides, mirror-written text on the bonnet, blue light bar | one passes a tier B point with siren every 15–25 min by day; traffic pulls to the kerb | scheme [N: GOST R 50574]; frequency [E] |
| fire engine | 8.0 × 2.5 × 3.3, three axles, crew cab | red `#C8201E` with white bands and `101`, ladders on the roof, blue beacons | rare: one run per 1–2 h within earshot | [N] |
| watering and washing truck | three-axle truck with a cylindrical tank, 8.2 × 2.5 × 3.1 | **orange cab and orange tank** `#F26B1D`, black chassis, front spray bar 2.6 wide, amber beacon | 23:00–07:00 in echelon of 2–3 staggered across the lanes of tier A/B at 15–25 km/h, leaving the roadway wet (set local `wetness` 0.8 for 20 min in summer); at midday in heat one alone. In winter the same trucks carry a front plough blade 3.0 wide and a rear sand spreader | [E] |
| kerb sweeper | compact machine 4.5 × 1.5–1.8 × 2.2 with two rotating gutter brushes | orange or white with orange | 5–10 km/h along the kerb of tier A/B, 05:00–09:00, one per 2 km | [E] |
| pavement tractor | wheeled tractor 3.9 × 1.97 × 2.8 with a front rotary brush or blade | blue cab `#2F5FA8` or red `#B5322B`, large rear wheels 1.5 in diameter | winter: on pavements, squares and in yards 05:00–10:00, one per 500 m of tier A | [E] |
| snow removal convoy | a loader with two feeding arms and a conveyor (7.5 × 2.6 × 3.6) and 3–6 orange tipper trucks 6.7 × 2.5 × 2.9 queueing behind it | orange | nights after snowfall on tier A/B, moving at walking pace along the kerb | [E] |
| refuse truck | rear loader 7.6–8.5 × 2.5 × 3.5 | white or orange cab, white or green body with the operator's name | 06:00–09:00 on tier B/C; smaller 6 m trucks back into yards through the arches | [E] |
| overhead-line tower truck | 7.0 × 2.5 × 3.6 with a scissor platform | orange with white | 01:00–05:00 on wired streets, 1 per night per 5 km | [E] |
| tourist coach | 12.0–12.3 (some 13.9 on three axles) × 2.55 × 3.5–3.8 | white, silver, dark red or blue, tinted glass, the operator's name large on the sides | rows of 3–15 standing with engines running at: Исаакиевская площадь (south side), Конюшенная площадь (for the Church of the Saviour), Дворцовая набережная and Дворцовый проезд (Hermitage), проезд along Сенатская площадь, Биржевая площадь (Strelka), Кронверкская набережная (fortress). Season factor = tourists | [E] |
| sightseeing double-decker | 10.6–11.5 × 2.55 × 4.0–4.2, three doors, upper deck open at the rear half | **red** `#D5111E` with yellow and white graphics | a loop of 14 stops past the main sights; every 30 min May–September and over New Year, every 50–60 min October–April, 09:00–20:00 | route and interval [S:DS]; size [E] |
| cash van | small van or SUV | white or beige with a green band `#1A9F29` | by banks, 2 guards standing | [E] |
| wedding cars | large sedans and a white stretch limousine 8.5–10 × 1.9 × 1.5 with ribbons and rings on the roof | white or black | Friday and Saturday 12:00–18:00, parked in a row at the Strelka, Сенатская площадь, Дворцовая набережная | [E] |

### 3.4 How much traffic, how fast

Density on a lane follows from flow and speed: `k [veh per 100 m of lane] = q [veh/h per lane] / v [km/h] × 0.1`.

| street | lanes [E] | flow per lane at factor 1.00, veh/h [E] | cruise between signals, km/h [E] | average in the peak, km/h [E] | moving cars per 100 m of lane: peak / 13:00 / 03:00 |
|---|---|---|---|---|---|
| Nevsky N1, N2 | 3 each way; the kerb lane is a bus lane marked `A` (street.md [V:P14]) | 550 | 40 | 12–18 | 3.7 / 2.3 / 0.1 |
| Nevsky N3, tier B | 2–3 each way | 600 | 45–55 | 18–25 | 2.9 / 1.6 / 0.1 |
| Neva embankments (Дворцовая, Адмиралтейская, Английская, Университетская) | 2–3 each way | 700 | 50–60 | 20–30 | 2.8 / 1.4 / 0.2 |
| Fontanka, Moika, Griboyedov embankments (one-way, one or two lanes) | 1–2 | 350 | 30–40 | 10–20 | 2.3 / 1.2 / 0.05 |
| tier C | 1 moving lane between parked rows | 60–200 per street | 25–30 | 15–20 | 0.6 / 0.4 / 0.02 |
| tier D | — | 2–6 per hour | 5–10 | — | one car manoeuvring per yard per 10 min by day |
| tier E | 2 each way | 450 | 50–60 | 30 | 1.5 / 0.8 / 0.05 |

Rules:

- **Speed limit** 60 km/h unless signed; 40 on signed central streets; 20 in residential yards [N: traffic rules].
  Drivers cruise at limit +5…+15 when the road is free at night [E].
- **Signals** (`Prop.signal`): cycle 70–110 s on tier A/B, 90–110 on Nevsky; pedestrian green 20–30 s across
  Nevsky with a countdown [E]. Queue spacing 6.8 m per car, 13 m per bus; discharge one car per 2.0 s per lane
  after a 2 s start-up delay [N: traffic engineering]. On Nevsky in the peak every signal holds a full queue:
  the picture is platoons, not a stream.
- **Zebra without a signal**: 85 % of drivers stop for a waiting pedestrian [E].
- **Acceleration** 1.5–2.5 m/s² for cars, 0.9–1.1 for buses; comfortable braking 2.0–3.0 [N].
- **Horns**: rare. One short horn per 5 min at a busy junction; a chorus only when a van blocks a tier C street [E].
- **Wet road**: speeds ×0.9, spray plumes 0.5–1.5 high behind wheels above 30 km/h, a splash fan when a wheel
  crosses a kerbside puddle (pedestrians within 2 m flinch aside) [E].
- **Night**: when the bridges are up (§10.4), cars queue at each bridgehead before the mid-night closing and
  before 04:50: 20–60 cars per approach, engines idling, drivers standing beside open doors [E].
- **Parked rows** are specified in street.md §2.2 (85–95 % kerb occupancy on tier C). One parked car in 40 has
  its hazard lights flashing; 1 in 200 has someone loading the boot [E].

---

## 4. Public transport

Three modes share the streets, and each has its own colour. Getting the three colours and the two kinds of
current collector right is most of the job.

### 4.1 Liveries

| mode | body colour | layout | source |
|---|---|---|---|
| **bus** | "лазурный": a saturated turquoise, `#1F9AA6` (shade `#17808B`, highlight `#3CB4BF`) | the whole body turquoise including front and rear; glazing reads as one dark band `#15181B`; black wheel arches and bumper line; roof turquoise or white with a long fairing over the gas cylinders; small white pictograms by the doors; nothing else, no advertising wraps | colour name and rule: required of every carrier since the 2022 reform [S:WB-BUS], chosen by public vote in 2019 as one of the colours of the Zenit football club [S:F19][S:DP20]. Hex and layout [E−]: I found no colour code |
| electric bus (older batch) | blue `#2B6FC2` | as above | "blue electric buses" [S:DP20]; hex [E−] |
| electric bus (newer batches) | "весенний зелёный", a fresh light green, about `#7BC043` [E−] | as above | fact check: in a city vote of August 2023 "spring green" won with 39.69 % against 39.38 % for "sea wave" (Fontanka, 04.08.2023). Not verified: how many such buses run and on which routes; give them at most 1 bus in 10 until checked |
| **trolleybus** | blue, or blue with white: `#1C6DB5` and `#F1F1EE` | two variants, half and half: (a) blue body with a white roof and white roof boxes; (b) blue below the window sills, white window band and roof. Dark glazing band. Fleet number in white on blue | "blue and blue-white" [S:FL]; hex, layout and split [E−] |
| **tram, modern low-floor** | white `#F2F2F0` with red `#C8102E` | white body; red front mask, red skirt below the floor line and red door leaves; glazing band dark grey `#2A2D31`; grey roof equipment `#8A8D90` | "red and white" [S:F13]; layout [E−] |
| tram, older high-floor (ЛМ-68М, ЛВС-86, ЛМ-99) | red `#B3202A` and cream `#EDE6D2` | red up to the window sills, cream window band and roof, or white with a red skirt and a red stripe under the windows; visibly worn, rust at the sills | [S:F13] for the colours; layout [E] |
| **retro tram** («Достоевский», «Довлатов») | deep green `#1E5E50` with beige `#E6DCC2` | styled after the Leningrad trams of the 1950s–60s without copying them: green below the windows, beige window band and roof, a chrome or cream "whisker" line sweeping down the front, round headlamps, chrome lettering | green-beige livery chosen by a vote of 32 000 people (deep green 12 000, cherry 10 000, scarlet 10 000) [S:KG22][S:RET]; one report calls the prototype turquoise like the ЛМ-57 [S:RET]; hex [E−] |

Dirt applies as for cars (§3.2) but only to the skirt: the fleets are washed nightly.

### 4.2 Vehicles in service

Counts are the city fleet in 2026 [S:WP-TM][S:WP-TB]; use them as spawn weights for vehicles of that mode.

| mode | model | fleet | length × width × height | form | source of dimensions |
|---|---|---|---|---|---|
| tram | 71-923М «Богатырь-М» | 141 | 27.0 × 2.5 × 3.6 | three sections, low floor | [N] |
| tram | 71-931М «Витязь-М» (and 12 earlier «Витязь») | 103 | 27.5 × 2.5 × 3.5 | three sections, 100 % low floor, six doors on the right side (two single 0.73, four double 1.30), 75 km/h | [S:WP-931] |
| tram | ЛВС-86 (all variants) | 111 | 22.5 × 2.55 × 3.15 | two sections on three bogies, high floor, four doors, boxy with a flat front | [N] |
| tram | 71-932 «Невский» | 61 | about 22 × 2.5 × 3.6 | two sections, low floor | [E−] |
| tram | ЛМ-99 | 58 | 15.3 × 2.55 × 3.1 | single car, rounded front | [N] |
| tram | 71-431Р «Достоевский» (retro) | 42 | 26.95 × 2.5 × 3.8 | three sections, four doors a side, 75 km/h | [S:WP-431]; width [E] |
| tram | 71-421Р «Довлатов» (retro) | 34 | 18–21 × 2.5 × 3.8 | the short two-section version | count [S:WP-TM]; "two-section" [S:WP-431][S:RET]; length [E−] |
| tram | ЛМ-68М2/М3, ЛМ-2008, ЛВС-2005, «Львёнок» and others | 215 | 15.0–16.7 single, 22.6 articulated | | [N] |
| trolleybus | ВМЗ-5298.01 «Авангард» | 251 | 12.95 × 2.47 × 3.37 to the roof | three double doors, 70 km/h | [S:WP-VMZ] |
| trolleybus | БКМ-321 (all variants) | 227 | 12.1 × 2.5 × 3.4 | three doors, slightly wedge-shaped front | [E] |
| trolleybus | Тролза-5265 «Мегаполис» | 193 | 12.3 × 2.55 × 3.5 | three doors, large curved windscreen | [E] |
| trolleybus | ПКТС-6281 «Адмирал» | 87 | 12.4 × 2.55 × 3.5 | three doors | [E] |
| trolleybus | Синара-6254, МАЗ-303Т | 38 | 12.4 × 2.55 × 3.5 | | [E] |
| trolleybus, articulated | ВМЗ-6215 «Премьер», БКМ-433 | 43 | 18.7 × 2.55 × 3.5 | four doors, bellows at 0.55 of the length | 43 articulated in service [S:FL]; size [E] |
| bus | ЛиАЗ-5292 | most common | 11.99–12.41 × 2.5 × 2.88; 3.14 with gas cylinders | three double doors | [S:WP-LIAZ] |
| bus | МАЗ-203, Volgabus-5270, НефАЗ-5299 | common | 12.0–12.3 × 2.55 × 3.0–3.3 | three doors; the fleet runs on natural gas, hence the roof fairing | models and gas [S:WB-BUS]; size [E] |
| bus, articulated | ЛиАЗ-6213, МАЗ-216, Volgabus-6271 | on the busiest routes | 18.0–18.75 × 2.55 × 3.0–3.3 | four doors | models [S:WB-BUS]; size [N] |
| bus, medium | ЛиАЗ-4292, МАЗ-206, Volgabus-4298 | minor routes | 8.6–9.5 × 2.5 × 2.9 | two doors | models [S:WB-BUS]; size [E] |

All are low-floor: floor 0.34–0.37 above the road at the doors [S:WP-931 for the tram: 0.37], windows from 0.9
to 2.2, no steps. Doors are on the right side only (trams included: stops are always on the right).

Network size, for sanity: 45 tram routes with 765 trams on 231 km of track, 1 524 mm gauge, 550 V
[S:WP-TM]; 48 trolleybus lines with over 800 vehicles, about 3 million rides a week [S:FL]; 388 city bus routes
[S:WB-BUS].

### 4.3 What a passenger reads on the vehicle [E]

| element | bus and trolleybus | tram |
|---|---|---|
| front | LED board across the top of the windscreen, 1.6–1.9 × 0.25: route number at the left in digits 0.22 high, then the final stop in capitals. Amber `#FFB000` on older vehicles, white `#F4F6FF` on those built after 2020 | the same; **plus two coloured route lamps** at the top corners of the front |
| right side | LED board 0.9 × 0.2 in the top of the first window behind the front door: number and destination; a number-only board 0.3 × 0.2 by the rear door | the same on each section |
| rear | number-only board 0.3 × 0.2 in the top left of the rear window | number-only board, and the two route lamps again on older cars |
| fleet number | four digits, 0.12 high, front right, both sides behind the first door, rear | the same |
| other marks | a yellow or blue wheelchair pictogram at the middle door; `А` plate on some bus lanes is on the road, not the bus | |

**Tram route lamps** are a Petersburg peculiarity: two lamps whose colours identify the route at night. Five
colours are used (white, blue, red, green, orange-yellow), so pairs repeat between distant routes; the custom
almost died and has been coming back since 2006 [S:AC-TM]. I did not find the table of pairs. Generate:
`left = palette[route mod 5]`, `right = palette[floor(route / 5) mod 5]` with palette `#FFFFFF`, `#2F6BFF`,
`#FF2A2A`, `#22C55E`, `#FFA51F`; lamp diameter 0.12, lit always.

### 4.4 Which routes run where

Bind these to `nav.vwz` routes when they exist; until then they tell the transit system which mode belongs on
which street.

| street | mode | routes | source |
|---|---|---|---|
| Невский проспект N1–N2 | trolleybus | **1, 5, 7, 10, 11, 22** | 1, 7, 10, 11, 22 named on Nevsky in route-change notices; 11 "via Nevsky and Palace Bridge", 5 "Конногвардейский бульвар – Смольный" [S:NEV][S:WP-TB]; the set of six [E] |
| Невский проспект N1–N2 | bus | **3, 7, 22, 24, 27, 191** | all six were among the routes diverted when Nevsky was closed from the Admiralty to Liteyny in August 2025, with 2, 10 and 181 [S:NEV]; which of the nine run along rather than across [E] |
| Невский проспект | tram | **none**: no rails | street.md §6.5 |
| Дворцовый мост | trolleybus, bus | 7, 10, 11 and buses; no tram | [S:WP-TB]; [E] |
| Литейный, Владимирский, Загородный, Суворовский проспекты; Гороховая, Кирочная улицы | trolleybus | lines exist on all of these; 17 and 90 terminate at Kazan Cathedral, 5, 11, 12, 15 at Smolny, 33 at Литейный проспект | [S:WP-TB] |
| Садовая улица | tram | 3 (площадь Репина – Финляндский вокзал, over Trinity Bridge since 2016), 16; 41 ends at Сенная площадь | [S:WP-TM] |
| Средний проспект В.О., Кронверкский проспект | tram | 6 (улица Кораблестроителей – площадь Ленина), 40 | [S:WP-TM]; streets of each route [E] |
| Лиговский проспект | tram | 25 and 49 end at улица Марата; a combined bus-and-tram lane since 2007 | [S:WP-TM] |
| Литейный проспект | tram rails without regular service | draw rails, run no trams | [S:WP-TM] |
| **retro trams** | tram | routes 3, 6, 16 and 40, i.e. exactly the lines through the old centre | [S:RET] |

Battery trolleybuses run off the wires on 18 lines for a total of 190 km, with 7.5–30 km of range [S:FL]. So a
trolleybus with its poles **down** on a street without wires is correct, not a bug: if the route leaves the
overhead (street.md §6.5), fold the poles flat on the roof.

### 4.5 How they move [E unless marked]

| property | bus | trolleybus | tram |
|---|---|---|---|
| cruise between stops, km/h | 35–45 | 30–40 | 30–40 on straight track, 10–15 through points and curves, 5 over crossings |
| average with stops in the centre, km/h | 12–16 | 11–15 | 10–14; schedules elsewhere keep buses under 20–25 [S:WB-BUS] |
| acceleration / braking, m/s² | 0.9 / 1.1 | 1.0 / 1.1 | 1.1 / 1.2 |
| stop spacing, m | 350–500; six stops on Nevsky between the Admiralty and площадь Восстания (3.0 km [C]) | same | 300–450 |
| dwell at a stop, s | 15–25; 25–40 on Nevsky and at metro stations | same | 15–30 |
| headway of one route, min | peak 6–10, day 10–15, evening 15–25 | peak 5–8, day 8–12, evening 12–20 | peak 6–10, day 8–12, evening 15–20 |
| combined frequency | Nevsky: 40–55 buses and trolleybuses per hour each way at the peak, one every 65–90 s; they travel in bunches of 2–3 and queue at the stops | | Садовая: a tram every 4–6 min each way |
| service day | first departures 05:30–06:00, last arrivals 00:30–01:00; nothing runs 01:00–05:30 (the night bus routes ended in 2020 [S:WB-BUS]) | same | same |
| at a stop | pulls to the kerb in the bus lane, kneels 0.07, doors open 1.5 s after standstill and close with a three-tone chime; 3–15 people waiting at an ordinary stop, 10–30 on Nevsky | same; stays under the wires, so it stops 0.3–0.8 from the kerb | stops in the roadway where there is no platform: cars behind must wait while people cross the lane (street.md §9.8) |
| people aboard | 20–60 visible through the windows by day, standing in the peak; 3–10 after 22:00 | same | 30–120 |

### 4.6 The moving parts of the overhead

Fixed wires, spans and poles are specified in street.md §6.5; contact wire height 5.8 above the road [S:WP-TM].

| part | geometry | behaviour | source |
|---|---|---|---|
| trolleybus poles | two tubes 6.0–6.2 long, 0.05 thick, grey, 0.52 apart at the tips; hinged on a roof base 0.55–0.60 of the vehicle length from the front; tips trail 3–4 m behind the base | they rise at 25–30° to reach the wire and swing sideways as the vehicle changes lane: the vehicle may stand up to 4.5 m either side of the wire. Two thin ropes run from the tips down to two drums on the rear panel. On articulated vehicles the base is on the rear section | [N]; spacing from street.md |
| pole heads on the wire | a shoe 0.12 long | at frogs and crossings a blue-white arc flash `#BFD8FF` for 0.05–0.2 s, visible at night, with probability 0.3 (0.7 in frost or rain); a soft "tick-tack" every span as the shoe passes a hanger (§11.2) | [E] |
| tram pantograph | modern cars: a single-arm pantograph on the first or middle section, head 1.6–1.8 wide with two carbon strips, folding at a knee; old cars: a diamond frame 1.6 wide | pressed up to the wire at all times; sparks as for the trolleybus, more in frost | [N] |
| the wires themselves | — | the contact wire dips 0.02–0.05 and springs back as a collector passes; cheap to fake with a vertex offset near the vehicle and worth it at night | [E] |

### 4.7 The metro as a source of people

Metro vestibules are fixed props (street.md §10.5). For the pedestrian system each `subway` prop is a pump:
it emits and absorbs people in pulses, one pulse per train.

| property | value | source |
|---|---|---|
| pulse period | 2–3 min at the peak, 3–5 by day, 5–7 late evening | [E] |
| pulse size at a central station (Невский проспект, Гостиный двор, Адмиралтейская, Площадь Восстания, Сенная) | 60–150 people leaving over 60–90 s, the same number entering as a steady trickle | [E]; the stations along Nevsky together handle about 595 000 people a day [S:RRG] |
| hours | open about 05:45–00:20; closed doors and an empty forecourt at night | [E] |
| what stands at the doors | 5–20 people waiting for someone, a flower seller, two or three people handing out leaflets, a busker (§6.4), a cluster of rental scooters | [E] |
| effect on the street | opening Адмиралтейская raised the count at the nearest corner of Nevsky from 12 800 to 29 500 people a day in two months [S:RRG]: a station doubles the foot traffic within about 150 m | |

---

## 5. Horse-drawn carriages

The owner asked for these by name. The real situation, so that the simulation errs on the right side:

- One long-standing operator has worked the centre since 1987: about 17 horses and about 100 carriages of many
  types (coaches, open carriages, sleighs, a 20-seat horse omnibus) [S:CAR23].
- A route with stops and stands was laid down by a governor's order of 1999; **Palace Square was one of the
  stands** [S:CAR23]. After an incident at the New Year tree in January 2023 the carriages were quietly kept off
  Palace Square [S:CAR23][S:DP23], and regulation has been argued over since. Rides are still sold: 18 000 ₽ per
  hour for the carriage with a route Palace Square → Admiralty → St Isaac's → Blue Bridge → Kryukov Canal →
  Theatre Square → New Holland → Nicholas Palace → Senate Square [S:P24]; 25 000 ₽ for one to four people
  behind one horse [S:TRIP].
- **Carriages go anywhere in the historic centre except Nevsky Prospekt** [S:P24].

The simulation shows the city as visitors remember it: carriages stand at Palace Square. Follow the rule about
Nevsky. (`cities/spb/city.json` lists a carriage stop "Невский проспект / Казанский собор"; treat it as a stop on
Казанская улица beside the cathedral, not on Nevsky itself.)

### 5.1 The vehicles [E unless marked]

| type | share | body | size | colours |
|---|---|---|---|---|
| open carriage (ландо, фаэтон) | 55 % | a boat-shaped body on four elliptic springs, two facing bench seats for four, a folding leather hood at the rear (up in rain), a raised box seat for the driver in front, two carriage lamps beside the box, mudguards curving over the wheels | body 2.6 × 1.5; floor 0.75 above the road; top of seat backs 1.6; hood up 2.3; box seat at 1.35; front wheels 0.90 in diameter, rear 1.15, 14 and 16 spokes, iron or rubber tyres 0.04 wide; track 1.45 | **white with gilt lining** 50 %: `#F3F0E8` body, `#C9A227` lines, burgundy `#7A1F2B` or cream upholstery; black lacquer `#141414` with red wheels `#A3161A` 35 %; dark green `#1F3B2D` or burgundy 15 % |
| closed coach ("Cinderella" coach) | 30 % | a rounded glazed body with a door each side, a curved roof with a finial or crown at each corner, a box seat in front, a footboard behind | body 2.4 × 1.6, roof at 2.5–2.7; wheels as above | white and gold 70 %, black and gold 30 % |
| sleigh | winter only, replaces 30 % of the open carriages when snow lies | a curved body on two steel runners | 2.8 × 1.3 × 1.4 | dark red or green with gilt |
| pony cart, ridden horses and ponies | alongside | a child's cart 1.6 long behind a pony 1.1 at the withers; saddled horses led by a girl in riding boots | | |

With shafts and horses a turnout is **6–8 m long** [S:CAR23]: the reason they cannot use ordinary parking.

### 5.2 The horses [E unless marked]

| property | value |
|---|---|
| number | one (60 %) or a pair side by side (40 %); a coach always has a pair |
| build | heavy cross-breds, 1.60–1.70 at the withers (1.65 [S:CAR23]), head carried at 2.0–2.2, body length 2.4 |
| coat | grey to white 40 % (`#D9D6CF` with darker dappling, dark muzzle), bay 30 % (`#6B3A22`, black mane, tail and legs), black 15 % (`#1B1816`), piebald 15 % (white with brown or black patches) |
| harness | black leather collar harness with brass fittings; blinkers; a red or white plume on the headstall for coaches; a rug over the back when standing in the cold; a hay net and a bucket at the stand |
| gaits | walk 1.5–1.8 m/s, four hoof beats per stride at 0.9–1.0 strides per second; trot 3.0–3.6 m/s, two beats per stride at 1.3 strides per second. In traffic: walk at junctions and among pedestrians, trot on clear stretches; average 8–10 km/h |
| at the stand | weight shifted to three legs, one hind hoof resting on its toe; head lowers; tail swishes every 5–20 s; ear flicks; a head toss when people come within 1.5 m; chocks under the wheels [S:CAR23] |

### 5.3 The driver [E]

One of three looks, fixed per carriage: (a) eighteenth-century livery: a knee-length coat in red, green or blue
with gold braid, a tricorn hat, white stockings (50 %); (b) a black caped coat and top hat (30 %); (c) ordinary
dark jacket and a flat cap, in winter a sheepskin coat and felt boots (20 %). Sits on the box holding the reins
and a long whip held upright; at the stand, stands by the horse's head or calls to passers-by.

### 5.4 Where and when [E unless marked]

| stand | position | carriages waiting |
|---|---|---|
| Дворцовая площадь | along the west edge, by the garden side towards the Admiralty, clear of the paving pattern | 2–4 in season, 1–2 in winter, plus 2–4 ridden horses and ponies |
| Исаакиевская площадь | the north-east corner by the Alexander Garden | 1–2 |
| Сенатская площадь | the roadway side of the Bronze Horseman lawn | 1–2 |
| Казанская улица beside Kazan Cathedral | | 0–1 |
| Марсово поле, corner towards the Summer Garden | | 0–1 |
| Конюшенная площадь, by the Church of the Saviour | | 0–1 |

- **Hours** 11:00–23:00 in summer (to 01:00 in the White Nights), 12:00–20:00 in winter; none in rain heavier
  than drizzle or below −15 °C.
- **Rides.** A short loop of 10–15 min around the nearest landmark, or the one-hour route in §5 above
  [S:P24]. A carriage leaves a stand every 10–20 min in season; so 3–6 are moving in the whole centre at once.
- **In traffic** they keep to the right-hand lane at 8–10 km/h; cars queue behind and overtake when the next
  lane clears. They stop at red lights, the horse at the stop line.
- **Traces.** A manure catcher (a canvas bag) hangs behind each horse; droppings on the roadway near a stand
  with probability 0.2 per hour, removed within the hour.
- **Sound**: §11.2 (hooves, harness bells, iron tyres on setts).

---

## 6. People

### 6.1 Who is on the street [E]

Shares of people on foot, by zone, at 15:00 on a July weekday. In January move half of the tourist share to
"residents walking with purpose".

| kind | N1, squares, tier A | N2, tier B | tier C, D | embankments, gardens |
|---|---|---|---|---|
| residents walking with purpose | 30 | 60 | 75 | 15 |
| tourists strolling: pairs, families | 40 | 20 | 8 | 45 |
| guided groups | 8 | 2 | 1 | 10 |
| students and teenagers in groups | 8 | 7 | 4 | 10 |
| people working on the street (§6.4) | 4 | 3 | 3 | 3 |
| elderly, slow | 5 | 6 | 7 | 7 |
| with a pram or small children | 5 | 2 | 2 | 10 |

Group sizes: alone 45 %, two 35 %, three or four 15 %, larger 5 % [E]. People in a group walk abreast up to three
wide and fall into file to pass.

### 6.2 How many: people per 100 m of one pavement

Real densities at month factor 1 (July), dry overcast weather, weekday. Multiply by §2.2 and §2.4; use the
weekend columns of §2.3 by scaling the 10–20 h values by 1.15. These are people **present** (walking and
standing); sitting people are in §6.5.

| zone | 02–06 | 06–08 | 08–10 | 10–13 | 13–17 | 17–20 | 20–23 | 23–02 | basis |
|---|---|---|---|---|---|---|---|---|---|
| **N1** Nevsky, Admiralty–Fontanka | 3 | 10 | 40 | 65 | 90 | 110 | 80 | 30 | see the calibration below |
| **N2** Nevsky, Fontanka–Восстания | 2 | 8 | 35 | 45 | 55 | 70 | 50 | 20 | [E] |
| **N3** Old Nevsky | 1 | 4 | 14 | 15 | 16 | 22 | 14 | 5 | [E] |
| other tier A streets (Большая and Малая Морская, Большая Конюшенная, Михайловская, Итальянская) | 1 | 3 | 14 | 25 | 35 | 40 | 30 | 10 | [E] |
| tier P: Малая Садовая, Малая Конюшенная (per 100 m of the whole street) | 2 | 4 | 15 | 40 | 60 | 70 | 60 | 20 | Малая Садовая: 14 500 a day [S:RRG] |
| Griboyedov Canal embankment, Nevsky → Church of the Saviour (both banks together) | 1 | 2 | 8 | 40 | 70 | 70 | 45 | 10 | [E] |
| tier B (Садовая, Литейный, Владимирский, Лиговский, Большой П.С., Средний В.О.) | 0.5 | 4 | 14 | 12 | 14 | 18 | 11 | 3 | 700–750 an hour on Большой проспект П.С. and the 6th–7th lines of V.O. [S:RRG] |
| around `subway` props and on Сенная площадь, площадь Восстания | tier B × 2.5 within 80 m | | | | | | | | §4.7 |
| tier C | 0.2 | 1.5 | 5 | 4 | 4 | 7 | 5 | 1.5 | [E] |
| nightlife streets on Friday and Saturday (улицы Рубинштейна, Некрасова, Белинского, Жуковского, Ломоносова, Думская) | 10 | 1 | 4 | 8 | 15 | 35 | 70 | 80 | [E]; Рубинштейна has had partial traffic limits since 2020 [S:F25P] |
| tier D yards (people per yard) | 0 | 0.3 | 0.5 | 0.3 | 0.3 | 0.6 | 0.4 | 0.1 | [E] |
| Neva embankments, water side (Дворцовая, Адмиралтейская, Английская, Университетская) | 1 | 2 | 5 | 15 | 25 | 30 | 30 | 15 | [E]; ×2 for 23–02 in the White Nights |
| other embankments (Moika, Fontanka, outer Griboyedov, Kryukov) | 0.3 | 1 | 4 | 6 | 8 | 10 | 8 | 3 | [E] |
| tier E | 0.2 | 3 | 6 | 3 | 4 | 7 | 4 | 0.5 | [E] |

**Calibration of N1.** Counts by a retail consultancy: 39 500 people a day past Nevsky 32–34, the busiest
stretch; 40 000–55 000 a day for the avenue as a whole; "up to 2 500 an hour" as a general figure [S:RRG].
Taking 39 500 as one pavement and a day as twelve peak-equivalent hours gives 3 300 an hour; at a walking
speed of 4.5 km/h that is 73 people per 100 m as a yearly average at the peak, and about 100–110 with the
summer uplift. The counts are from 2012 and their method is not published, so the row is an estimate anchored
on them.

**Sides of Nevsky.** The north (even-numbered) pavement faces 194° and is in the sun from about 10:30 until the
evening [C: the avenue runs 104°–284°]; it is "the sunny side" and carries 1.3 × the table, the south side 0.8 ×
[E]. The stretch from houses 32–34 to the Admiralty is the busiest [S:RRG].

**Squares and gardens**: people per 1 000 m², July, 13:00–20:00. Winter × 0.25; 23:00–06:00 × 0.07 (White Nights
× 0.3).

| place | people per 1 000 m² | pattern | basis |
|---|---|---|---|
| Дворцовая площадь (54 000 m² [street.md]) | 12–18, i.e. 650–1 000 people | a ring of 80–150 around the Alexander Column; a stream along the diagonal from the Arch to the palace gate; clusters round each busker and each costumed pair; the rest scattered, photographing | [E] |
| Сенатская площадь | 10 | 30–80 within 30 m of the Bronze Horseman, all facing it | [E] |
| Исаакиевская площадь and the lawn before the cathedral | 8 | queue at the ticket kiosks (§6.5) | [E] |
| Казанская площадь (lawn and fountain) | 15 | sitting on the lawn edge and the colonnade steps | [E] |
| площадь Искусств, площадь Островского | 5–6 | bench sitters, chess players under the lindens | [E] |
| Сенная площадь, площадь Восстания | 15–20 | commuters crossing, no one lingering | [E] |
| Стрелка В.О. | 12; 20 in the evening | wedding parties by day; at sunset the granite semicircle fills | [E] |
| Марсово поле (lawns) | 2–6; 10 on a warm evening | groups sitting on the grass in circles | [E] |
| Летний сад, Михайловский сад, Александровский сад (paths) | 5–8 | strollers at 0.9 m/s; shut at night and in April | [E]; closing street.md §11 |
| Peter and Paul Fortress: cathedral square | 10 | groups with guides | [E] |
| Peter and Paul Fortress: beach under the wall | 5–15 on any sunny day from March | **people sunbathing standing up against the granite wall** even with ice on the river | [E] |
| Новая Голландия | 12 | lawn sitters, children | [E] |

### 6.3 How they move

| property | value | source |
|---|---|---|
| free walking speed | mean 1.34 m/s, standard deviation 0.26 | [N: Weidmann] |
| by kind | commuters 1.4–1.6; tourists 0.8–1.1; elderly 0.8–1.0; with children 0.9–1.1; in frost +10 %; on ice and slush −20 % with short steps | [E] |
| in a crowd | `v = 1.34 × (1 − exp(−1.913 × (1/ρ − 1/5.4)))`, ρ in people per m². On N1 at the peak ρ ≈ 0.5–0.8 on a pavement 5–8 m wide, so 1.0–1.25 m/s | [N: Weidmann]; ρ [E] |
| running | joggers 2.8–3.5; someone running for a bus 3.5–5 for under 10 s | [E] |
| which side | keep right; two opposed streams form on any pavement wider than 3 m, with a slow lane at the shop windows and a fast lane at the kerb | [E] |
| crossing | wait at the kerb at signalled crossings (90 % comply on Nevsky, 60 % on tier C at an empty road); cross tier C anywhere | [E] |
| stopping | tourists stop every 40–120 m for 5–30 s to photograph, turned towards the nearest landmark of `manifest.landmarks` within 300 m or towards the water; residents stop only at crossings, shop windows (3–8 s) and to look at a phone | [E] |
| phone | 25 % of people walking alone hold a phone in front of them; 10 % have it at the ear | [E] |
| carrying | a bag or backpack 70 %; a paper cup 8 % in the morning; shopping bags 10 % on tier A; a suitcase on wheels 3 % near stations and hotels | [E] |
| body sizes | adult men 1.76 ± 0.07, women 1.65 ± 0.06, shoulder width 0.40–0.50; children 10 % of the daytime summer crowd (0.9–1.5 tall); prams 2 % | [N] heights; [E] shares |

### 6.4 Clothing

**Choose clothing from the air temperature**, not from the date; the monthly means are in §9.5.

| air temperature | outer layer | legs and feet | head | notes |
|---|---|---|---|---|
| ≥ 22 °C | T-shirt, shirt, summer dress 70 %; light shirt-jacket carried or tied at the waist 15 % | jeans and trousers 50 %, shorts 25 %, skirts and dresses 25 %; trainers, sandals | caps and sun hats 10 %, sunglasses 25 % | fewer than 20 such days a year [S:CL: 16 days above 25 °C] |
| 15–22 °C (the normal summer day) | thin jacket, denim jacket, hoodie, trench coat, windbreaker 65 %; the rest in long sleeves | long trousers 85 % | — | evenings on the embankments are cold: everyone has a second layer |
| 5–15 °C | jacket, quilted jacket, wool coat, raincoat | trousers, ankle boots | scarves 40 %, knitted hats 25 % | |
| −5…5 °C | padded jacket or coat to the hip or knee | boots | hats 60 %, hoods 20 %, scarves 70 %, gloves 40 % | the commonest winter state; slush, so dark footwear |
| below −5 °C | long down coat (on women often to the calf), fur-trimmed hood | lined boots | hats 85 %, hoods up 30 %, gloves 80 % | breath vapour puffs 0.3 m, every 3–4 s |

Colours of the outer layer [E]:

| colour | autumn, winter, spring % | summer tops % | hex |
|---|---|---|---|
| black | 38 | 20 | `#17181A` |
| graphite, grey | 14 | 10 | `#4A4D52`, `#8A8D91` |
| navy, denim blue | 12 | 14 | `#1F2A44`, `#4F6D93` |
| beige, camel, sand | 10 | 8 | `#C8B391`, `#B08D5E` |
| khaki, olive | 7 | 4 | `#5B5F45` |
| white, cream | 5 | 22 | `#EDEBE4` |
| brown | 4 | 2 | `#5A4030` |
| burgundy, red | 4 | 5 | `#7A1E2B`, `#C22A2A` |
| bright: yellow, pink, sky blue, emerald, orange | 6 | 12 | `#E8C21E`, `#E58AAE`, `#69A9DA`, `#2E9C74`, `#E8742A` |
| stripes and prints (the blue-and-white sailor stripe is the local souvenir) | 0 | 3 | `#F2F2F0` with `#1E3A6E` |

Trousers: blue denim 40 %, black 35 %, grey 10 %, beige 8 %, other 7 %. Footwear: black 50 %, white trainers
30 % (15 % in winter), brown 12 %, other 8 %. Hair: dark brown 35 %, light brown 35 %, blond 15 %, black 8 %,
grey 4 %, red 3 %.

**Rain** [E]: umbrellas for 65 % in rain and 30 % in drizzle (the rest raise hoods): black 40 %, navy 15 %,
transparent dome 10 %, checked or patterned 20 %, bright single colour 15 %; canopy 0.95–1.1 across, held at
1.9–2.1, tilted into the wind and turned inside out in gusts above 12 m/s. Tourists buy thin polythene ponchos
from hawkers at the metro: translucent yellow `#F2D21B`, blue `#3B8FE0`, pink `#F06FA8`, green `#58B86B`; 15 % of
tourists in rain, whole guided groups in one colour.

### 6.5 Figures of the street

Each row is a spawnable behaviour. "Where" binds to data; counts are at tourist factor 1. All [E] unless marked.

| figure | look | where | how many, when | behaviour |
|---|---|---|---|---|
| guided group | 15–35 people in a loose clump 6–10 m across; the guide in front holds up a closed umbrella, a paddle with a number or a small flag at 2.3 m; many wear earpieces on lanyards | tier A, squares, embankments, fortress | 1 group per 300 m of N1; 3–6 on Palace Square at once; 10:00–19:00 | moves at 0.8 m/s; halts 3–6 min at each landmark in a semicircle facing it, guide with back to the landmark; then moves on |
| school excursion | 20–30 children in pairs in a column, two adults; bright hats or vests | museums, September–May weekdays 10:00–15:00 | 1 per 500 m of tier A | 0.9 m/s, stops at every crossing |
| photographer and subject | one poses against a railing or a landmark, one crouches or backs away with a phone | bridges, embankments, the Arch, the Column, the Italian Bridge view of the Church of the Saviour (street.md §8.3) | 1 pair per 60 m of railing with a view | 20–60 s, then swap |
| costumed pair | **"Peter I"**: dark green uniform coat `#254B36` with red cuffs and lapels, gold buttons, black tricorn, white jabot, black boots to the knee, moustache, cane, very tall. **"Catherine II"**: a hooped gown 1.3 wide at the hem in pale blue `#9FC1DE`, gold or white, a high powdered wig, a fan. Sometimes a hussar or a courtier in a wig | Palace Square, Kazan Cathedral by the Kutuzov monument, St Isaac's, the Bronze Horseman [S:F24R] | 2–4 pairs on Palace Square, 1–2 at each of the others; 10:00–21:00 in season, weekends in winter | stand together; when someone passes within 5 m one steps forward, bows and gestures towards the other; poses with visitors for 20–40 s. They charge for the photograph (reported 250–800 ₽) [S:F24R] |
| dove handlers | a person with two or three white doves on the arm and shoulder | Palace Square, Kazan Cathedral [S:F24R] | 1–2 per place | places a dove on a visitor's hand for a photograph |
| plush animals | a person in a full plush costume (a zebra, a horse, a bear) | Nevsky corners, Palace Square | 1 per 400 m of N1 | waves, hands out leaflets |
| boat-trip barkers | a person in a bright vest or a sailor's striped shirt and captain's cap with a hand megaphone or a small amplifier; beside them an A-board with a map of the route and prices and a ticket booth 1.2 × 1.2 × 2.3 | **every corner of the three Nevsky bridges** (Зелёный over the Moika, Казанский over the Griboyedov Canal, Аничков over the Fontanka) and each pier | 2–4 per bridge corner; boat season, 10:00–23:00 | repeats a pitch through the megaphone every 15–25 s (§11.2); steps towards passers-by |
| street musicians | see below | | | |
| street artists | a row of easels and folding stools with finished portraits and city views propped up; the artist sits, a sitter opposite | the pavement by the Catholic church at Nevsky 32–34; the garden side of площадь Островского; by the Church of the Saviour | 6–15 easels at the first, 3–6 at the others; 11:00–21:00 in season | sitter poses 10–20 min, a few onlookers behind |
| souvenir stalls | folding tables with nesting dolls, fur hats, magnets under umbrellas | Конюшенная площадь and the canal bank by the Church of the Saviour | 15–30 stalls | |
| leaflet distributors | hold out leaflets to everyone passing | metro doors, N1 corners | 2–3 per metro door | |
| street cleaners | orange or lime high-visibility vest over dark work clothes; a birch broom and a long-handled dustpan, in winter a wide plywood or aluminium snow shovel and an iron ice-breaking bar | all tiers | 1 per 200–300 m of tier A, one per block elsewhere; 06:00–10:00 and after snowfall | sweeps towards the kerb; in winter scrapes and chips: the sound of the winter morning (§11.2) |
| police on foot | pairs in dark navy `#1B2233`, peaked or field caps, summer in light blue shirts | N1, squares, metro doors | 1 pair per 400 m of N1; 2–3 pairs on Palace Square | stand at corners, walk slowly |
| naval cadets and sailors | black uniforms with white-topped caps in summer, black greatcoats in winter; boys of the naval school among them | embankments, tier A, Vasilievsky Island | 1 group of 2–6 per km | walk in step |
| newlyweds | white dress, dark suit, a photographer, 5–20 guests with glasses | Strelka, Bronze Horseman, Palace Embankment, the Summer Garden railings | Friday and Saturday 12:00–18:00: 2–5 parties at the Strelka at once | pose, release doves, drink; a limousine waits (§3.3) |
| dog walkers | one dog on a lead 1.5–3 m: small breeds 55 % (terriers, spitz, dachshund, corgi; 0.25–0.35 at the shoulder), medium 30 % (0.45–0.55), large 15 % (retriever, husky, shepherd; 0.55–0.65) | tier C, D, embankments, gardens that allow dogs | 1 in 12 walkers on tier C at 07:00–09:00 and 19:00–23:00, 1 in 40 otherwise | 1.0–1.3 m/s with halts of 5–40 s at trees, posts and corners; two dogs meeting circle each other for 5–15 s |
| cyclists | city and mountain bikes, a third with helmets | the cycle lanes on both Fontanka embankments [street.md], the Neva embankments, tier B roadway edge; on pavements where the road is hostile | 1 per 2–3 min past a point on the Fontanka in summer; one tenth of that on tier C | 12–22 km/h; walk the bike across Nevsky |
| scooter riders | rental electric kick scooters (deck 1.1, stem 1.2; fleets in yellow, purple and white-black, street.md §10.12); mostly under 30 years old, sometimes two on one | pavements and cycle lanes of tier A/B/C, embankments | the three fleets have 17 000, 13 500 and 12 000 scooters city-wide [S:KICK]: 1 rider per 1–2 min past a point on N2 in summer. Season from early March; parking in the centre was banned in 2026 and the services switch off in the two central districts on days of mass events [S:KICK] | 15–20 km/h, 10 in crowds; weave between walkers, who step aside late |
| food couriers | a cube backpack 0.45 on each side: **yellow** `#FFDD2D` with a yellow jacket 55 %, **pink-red** `#FF335F` 25 %, green `#21A038` 10 %, blue or orange 10 %; on foot, bicycle, electric bicycle or moped | everywhere, concentrated near cafes and on tier C | 1 per 100 m of tier B/C at 12:00–14:00 and 18:00–22:00, a third of that otherwise; all year, all weather | fast: 1.6–1.8 m/s on foot, 18–25 km/h on wheels; stand at entrance doors with a phone, waiting to be let in |
| smokers | stand 1–3 m from a door, alone or in twos | every office and bar door | 1 per 4 doors by day; 3–8 outside each bar at night | 3–5 min |
| fishermen | a folding stool, a rod or two propped on the parapet, a bucket | Neva embankments and bridges, the fortress shore | April–May (the smelt run) 1 per 40 m of parapet at dawn and dusk; otherwise 1 per 300 m | motionless; gulls wait near them |
| queue | a line one or two abreast, 0.6–0.8 m per person | Hermitage gate on Palace Square and the Great Courtyard: 50–300 people in season; Kunstkamera along the embankment: 30–100; St Isaac's ticket kiosks: 20–60; Church of the Saviour: 20–50; the doughnut cafe at Большая Конюшенная 25: 10–30 out of the door at any season; bus stops §4.5 | 10:30–17:00 | shuffles forward 2–3 m every 20–40 s |
| bridge watchers | dense standing crowd along the parapets, phones raised | Дворцовая and Адмиралтейская набережные within 300 m of Palace Bridge, the Strelka, Troitsky Bridge approaches | 150–300 per 100 m of parapet from 00:30 to 02:00 in the White Nights, 30–80 in May, August and September, a handful in October | §10.4 |

**Street musicians.** Performances need an application approved by the city's culture committee (about 2 000 a
year); amplifiers are not allowed near churches and social buildings, and unapproved "shadow" concerts are
common [S:PTV]. Spots and acts [E]:

| spot | typical act | audience |
|---|---|---|
| under the Arch of the General Staff | a brass quartet, a violinist or a singer: the vault gives a 2.5 s reverberation | 10–30 standing along the walls |
| Palace Square near the Column | a rock band with battery amplifiers in the evening; the standard repertoire is Soviet rock sung along by the crowd | a circle of 30–150 |
| Малая Садовая, Малая Конюшенная | guitar and voice, an accordion, a string duo | 5–25 |
| Griboyedov Canal by the House of Books and on the Italian Bridge | saxophone, violin, guitar | 5–20 |
| metro doors and the underpass under Nevsky at Sadovaya | guitar, accordion, a flute | passers-by slow, few stop |
| Anichkov Bridge, the Strelka, the fortress beach at sunset | drums, guitar, a fire show after dark at the Strelka | 10–60 |

One act per spot, 12:00–23:00 in season (to 01:00 in the White Nights), a 40–60 min set, then 10–20 min empty.
An open instrument case lies 1.5 m in front; the audience stands in an arc 3–6 m away; one in ten passers-by
stops for 20–90 s.

**People sitting** [E]:

| where | how many on a warm summer evening | how |
|---|---|---|
| granite steps of each descent to the water (спуск) on the Neva and canals | 3–15 per descent | on the steps facing the water, feet on the next step; cups and bottles beside them |
| the semicircular descent of the Strelka | 30–80 | in a row along the bottom steps |
| the parapet of Дворцовая набережная and Университетская набережная | 1 per 5 m | sitting on the parapet with legs towards the pavement, or leaning on elbows facing the river |
| canal railings | 1 per 8 m leaning on the rail, facing the water | |
| steps of the Kazan Cathedral colonnade | 20–60 | |
| benches (`Prop.bench`) | 70 % occupied in gardens by day, each by 1–3 people | elderly by day, couples in the evening |
| lawns of the Field of Mars, New Holland | §6.2 | circles of 3–8 |
| cafe terraces (street.md §10.13) | 60–90 % of chairs taken 13:00–23:00 in dry weather | blankets over shoulders when under 15 °C |

**The walk from the Kazan Cathedral along the Griboyedov Canal to the Church of the Saviour** (looked up in December 2026; the
places of the figures on the ground are [E], they live in `src/cities/spb/sites.js`):

| what | fact | source |
|---|---|---|
| costumed pairs | two pairs at the Church of the Saviour, one on the canal side and one behind the church on the square; a pair by the Kutuzov monument at the Kazan Cathedral, still at work in January 2024; over twenty such performers in the centre on a day, the "Peters" about two metres tall | [S:F24R] |
| souvenir rows by the church | the stalls on the embankment were a fair of matryoshkas, fur hats, Soviet badges and chess sets, open 09:00–22:00. **The city began to pull them down on 21 January 2025** (the lease had ended in 2023); what stands there now was not found. The simulator keeps the rows as the place was known for decades: an open question for the owner, like the rental scooters | [S:DP25S] [S:IYP] |
| artists | the artists' row by the Catholic church on Nevsky (since the early 1990s) kept its place in court when the souvenir carts beside it lost theirs in February 2025 | [S:DP25S] |
| musicians | at the Italian Bridge musicians play in the evenings among visitors, sellers and artists; musicians play among the visitors at the church; since 2025 the city permits and raids "shadow" concerts | guides, [S:PTV]; which evenings [E] |
| queue at the church | the museum is open 10:30–18:00, the last visitors go in at 17:30, closed on Wednesdays; the line of 20–50 is [E]. Its head stands at the ticket pavilion by the north wall of the church: our map data has there a point `shop=ticket` named after the church and a small building of 8.7 × 6.8 m, 5.8 m high, a few steps from the entrance. Which side the window is on and the course of the line (east along the fence of the Mikhailovsky Garden, then round the apse) are [E] | [S:SP8C]; OpenStreetMap as baked (`tools/dump_area.py cities/spb --en 740,118 --radius 115`) |
| the square round the church | the paving round the church (the strip before the south front, the band round the apse along the garden fence, the piece before the ticket pavilion; 1 550 m² by the map data) is not a pedestrian square in the walk data, so it is added in the city module (`people.squaresMore`). Density at the peak of a summer day 100 people per 1 000 m², the thickest of the walk, [E]. Groups of 8–14 round a guide who stands with the back to the church, and pairs of which one photographs the other against it, stand on the canal bank south-west of the church, before the south front and behind the apse (`sites.gatherings`); how many and where are [E] | map data; [E] |
| glances | a passer-by looks at whoever comes within two steps before them, visitors look up at the church as they walk, anyone may look into a shop window; a glance of one to two seconds, not by those who read a phone | [E] |

### 6.6 How a person walks

What a walking body does in one cycle (from one heel strike to the next of the same foot), for the figure shader and its
twin in JavaScript (`src/sim/people/gait.js`; measured by `scripts/people/gait-measure.mjs`, drawn by
`scripts/people/gait.mjs`). The published values are textbook figures of level walking of healthy adults at the pace they
choose; all marked [N] are quoted from memory and were not re-read. "Ours" is a man of 1.75 m at 1.3 m/s in the near
levels of detail, measured on 2026-12-28. The plot of the three joint curves beside the published ones:
`.shots/p2-gait/curves.png` (made by `node scripts/people/gait-measure.mjs --plot=…`).

| property | published | ours (before → now) | source |
|---|---|---|---|
| stance and swing | stance 60–62 % of the cycle, swing 38–40 %, two double supports of 10–12 % each; the stance shortens as the pace grows and is under 40 % in a run, which has a flight instead | 61 % at every pace → 65 % at 0.8 m/s, 62 % at 1.3, 59 % at 1.8, 38 % in a run | [N: Perry & Burnfield 2010] |
| speed people choose | 1.24 ± 0.14 m/s for 24 adults of 21–37 years and 1.26 ± 0.18 for 18 of 50–84 walking over ground; asked to walk slowly 0.88, fast 1.57 | the speeds of §6.3 are kept | [S:FUK] |
| stride and cadence | both grow with the pace: about 1.0–1.1 m and 85–90 steps a minute at 0.8 m/s, 1.35–1.45 m and 108–115 at 1.3, 1.6–1.7 m and 125–135 at 1.8; the stride goes with the length of the leg (0.516 of the height in [S:FUK]) | 1.17 m, 82 / 1.39 m, 112 / 1.60 m, 135 → 1.08 m, 89 / 1.38 m, 113 / 1.62 m, 133; ours: stride = height × 0.7 × √speed, times 0.92–1.08 by the person, 0.84 for the old, 0.94 for a child (the factors are [E]) | ranges [N: Winter 1991] from memory, treat as [E] |
| knee | 5° at heel strike, bends to 15–20° as the leg takes the weight (12 % of the cycle), straightens to 5° in mid-stance, 40° at toe-off, 60° at the top of the swing (about 72 %), straight again before the strike | 4 / 21 / 10 / 4 / 50 at 79 % → 6 / 17 / 6 / 34 / 63 at 74 % | [N: Perry & Burnfield 2010] |
| thigh to the vertical | 20° forward at strike, −20° back at 50 %, 25° forward late in the swing | −29…29° → −16…30° | [N: Perry & Burnfield 2010] |
| ankle | heel strike on a foot 0–5° toe-up, the sole comes down by 8–12 %, the shin rolls forward over the foot to 10° of dorsiflexion at 48 %, the heel rises from about 35–40 %, 15–20° of plantarflexion at toe-off, toes up again in the swing | −12…28° with the foot flat from strike to lift-off → −21…16° with a roll from the heel to the toes: the heel strikes with the toes 18° up, the sole is down at 7 %, the heel leaves the ground at 37 % | [N: Perry & Burnfield 2010] |
| rise and fall of the body | about 5 cm at an ordinary pace [S:THO]; 2.7 cm at 0.7 m/s growing to 4.8 cm at 1.6 m/s [N: Orendurff 2004]; highest over the standing leg, lowest in double support | 4.5 cm at every pace → 2.0 cm at 0.8, 3.5 at 1.3, 4.8 at 1.8; no more than the leg allows with the knee nearly straight at the strike | [S:THO], [N] |
| sway to the sides | about 6 cm in all at an ordinary pace [S:THO], more when slow (7.0 cm at 0.7 m/s, 3.9 cm at 1.6) [N: Orendurff 2004]; towards the leg that stands | 4.4 cm at every pace and **towards the swinging leg** → 6.1 / 4.9 / 3.7 cm towards the standing leg | [S:THO], [N] |
| pelvis | turns about ±4° with the step (the side of the leading leg goes forward); the side of the swinging leg drops about 5° just after the other foot has taken the weight | ±4.0° of turn; 4.0° of list **with the wrong side up** → ±4.4° of turn; the swinging side down by 3.8° (7.5° from the drop of one side to the drop of the other) | [N: Saunders, Inman & Eberhart 1953] |
| shoulders and arms | the shoulders turn against the pelvis; an arm swings with the opposite leg, about 24° back and 8° forward of the hanging line at the shoulder, more when fast, the elbow bending as the arm comes forward | 41° about the hanging line → 41° in all, shifted back (32° at 0.8, 49° at 1.8); by the person ×0.7–1.3 | [N: Perry & Burnfield 2010] |
| head | stays nearly level: the trunk and neck take up most of the rise and fall and the sway | follows the hips less the lean of the spine against the list; not measured against a source | [N] |

What a foot on the ground may not do (the limits of `tests/people.gait.test.js`): slide more than 2 cm, sink more than 1 cm
or float more than 1 cm, and nothing may jump over the phase or between speeds, standing, walking and running. Before:
slide 4–5 cm at a steady pace and 22–70 cm when the pace or the direction changed, a jump of 8.9 cm once a cycle. Now, for
the people of the two near levels of detail (35 to 85 m by the preset) whose steps are planned one by one (`Steps` in `gait.js`: a foot is put down in the world and
stays there until it is lifted): 0.1–0.2 cm at a steady pace, in starting, stopping, changing pace and stepping aside;
6.7 cm in one stance of a sharp turn and 9.1 cm in a turn on the spot, where the foot turns on its ball. Further away the
simpler walk of the far levels slides 6–8 cm at a steady pace and up to 32 cm when the pace changes (too small there to see).

Estimates of this section [E]: the stride factors by person, age and ice (×0.82 on ice and slush, with the speed of §6.3);
the rates at which a body turns (2.2 rad/s walking, 1.8 standing, 4 beyond a quarter turn); the weight resting on one leg
for 6–16 s when standing; that one who stands sets a foot down afresh when it is 11 cm from its place or turned 20° from
the body, in a step of a third of a second, and that a standing foot lets the body turn 49° over it before it turns on its
ball; who reads a phone walks a fifth
slower; in rain those without an umbrella walk 12 % faster and lean 3° into it; of two who stand and talk, one in two
speaks with a hand (it beats for some six seconds, then rests).

Not yet in the walk (2026-12-28): the lean of the body into a turn, raised shoulders in rain, the body leaning away from a
heavy bag, couples in step, the pull of a dog's lead on the arm, stairs (a foot lands on the ground that is there, but the
body does not climb step by step).

---

## 7. Animals

City-wide numbers: pigeons 300 000–500 000, crows 300 000–350 000, brown rats about 400 000, about 10 000
mallards wintering (10 300 in one annual count), about 260 bird species recorded of which 190 breed or pass
through regularly [S:DPB][S:F25B]. Nobody counts the gulls; ornithologists say only that pigeons and gulls far
outnumber the ducks [S:F25B]. Sizes, speeds and colours below are [N] (field-guide values); where, how many and
how they react are [E] unless marked.

### 7.1 Birds

| species | size: length / wingspan | colours | speeds, m/s | group | where (binding) | when | reaction to a person |
|---|---|---|---|---|---|---|---|
| **feral pigeon** | 0.32 / 0.65 | five morphs: blue-grey with two black wing bars 40 % (`#7F8791` body, `#4F5661` head, neck sheen green `#4E7F6B` to purple `#7A4F8A`), chequered 30 %, almost black 15 %, red-brown 5 %, pied with white 10 %; red feet `#B0403A` | walk 0.2–0.4 with a head bob on every step; fly 12–18; flock circuits at 10–14 | 3–8 foraging on any pavement; 10–60 at a feeding spot; 80–200 on big squares | squares and around every `memorial` statue (on its head and shoulders), `bench` and `fountain` props; cornices, window ledges and roof ridges in rows; yards near bins; they nest in attics [S:F25B]. Monuments on площадь Искусств, in Пушкинский сквер and on Театральная площадь are the worst fouled [S:F25B] | civil dawn to dusk; none on the ground at night | walks aside at 2–3 m; the flock flushes at 1.0–2.5 m from a walker, 4–6 m from a runner or dog, with a clatter of wings (§11.2); circles 1–3 times at 15–30 m height on a radius of 30–60 m for 20–40 s; 60 % land where they were, 40 % on the nearest roofline. People who feed them (mostly elderly [S:F25B]) stand in the middle of 30–80 birds |
| **hooded crow** | 0.50 / 1.00 | ash grey body `#9A9C9F`; black head, bib, wings and tail `#141517` | walk 0.5 with a rolling stride, sidelong hops; fly 10–14 with slow deep beats, 3–4 per second | alone or in pairs by day; hundreds to over a thousand at winter roosts [S:GULL] | lawns, parapets, bins, tree tops, aerials, the crosses and domes of churches (they slide down gilded domes [S:DPB]); stick nests 0.6 across in the forks of tall garden trees, 1 per 15–20 big trees, obvious when the trees are bare | all year, all day; from October to March they gather at dusk, wheeling and calling for 20–30 min before dropping into park trees | walks away at 5–8 m, flies if approached straight on to under 4 m; carries rubbish off to open it [S:DPB]; in May–June a pair dives at heads near a fledgling on the ground |
| jackdaw | 0.33 / 0.70 | black with a grey nape and pale eye | fly 12–15, agile, tumbling | flocks of 10–40 | bell towers, domes, chimney stacks; with the crows at roosts | all year | as crow, shyer |
| **house and tree sparrow** | 0.15 / 0.23 | brown streaked back `#8A6A4B`, grey-buff underparts, male with grey crown and black bib | hop 0.3–0.5; fly 8–11 in a bounding line | 5–30 | bushes and hedges in gardens (lilac, clipped hedges), under terrace tables, railings, the ivy and creeper of yard walls | all year, daylight | flush at 1.5–3 m into the nearest bush as one cloud, back within 30 s |
| swift | 0.17 / 0.45, sickle wings | sooty brown, looks black | 15–25, never lands | screaming parties of 5–20 | racing at roof height round the yard wells and along streets at dawn and from two hours before sunset; high over the city by day | **15 May–15 August only** | none |
| **black-headed gull** | 0.38 / 1.00 | white; pale grey back `#C9CED4`; chocolate hood April–July (a dark ear spot otherwise); dark red bill and legs; black wing tips | fly 9–13; hover into the wind | 5–40 | **the canal gull**: over every canal and river, behind excursion boats at 3–10 m above the stern, on railings and bridge parapets; takes bread from the hand in flight | April–October; a few in winter | lifts off a railing at 2–3 m and settles 10 m on |
| common gull | 0.43 / 1.15 | white head, mid-grey back `#A9B0B8`, greenish-yellow bill and legs | 9–13 | 2–20 | Neva, embankments, lawns after rain | all year | flush at 4–6 m |
| **herring gull** | 0.60 / 1.40 | pale grey back `#B4BAC1`, white head and body, yellow bill with a red spot, pink legs; **one in three is a mottled brown young bird** `#8B7B68` | 9–14; soars on the updraught along the embankment fronts and over bridges without a wing beat | 1–5 on a perch; hundreds on the water at night | tops of lamp posts, mooring posts, statues, chimneys and roof ridges; flat roofs, where it now nests; 30 years ago it only passed through [S:GULL][S:F25B]. Roosts in flocks on the Neva and leaves for the rubbish tips in the morning [S:GULL] | all year where there is open water | stands its ground to 3–5 m, then drops off the perch and glides away; the loudest voice in the city (§11.2) |
| **mallard** | 0.56 / 0.90 | drake: bottle-green head `#1F5A3A`, white collar, chestnut breast `#6B3A2A`, pale grey flanks `#B9B9B4`, yellow bill; duck: mottled brown `#7A6248`, orange bill; drakes look like ducks in July–August | swim 0.3–0.6, sprint 1.2; fly 18–22, rising straight off the water | 4–30; in winter 50–300 at each patch of open water | every canal and river; the ponds of the Summer, Mikhailovsky and Tavrichesky gardens; the lower steps of the descents and the pontoons of the piers, where they sleep | all year; **a duck with a string of 6–10 ducklings from late May to July** | swim towards anyone who stops at a descent or leans on a railing and wait at 2–4 m for bread; paddle to the wall when a boat passes; flush from dogs |
| tufted duck, coot, goldeneye | 0.40–0.45 | black and white diving ducks; coot black with a white bill shield | dive for 10–20 s | 3–15 | the Neva and the wider Fontanka, among the mallards | common now [S:DPB]; goldeneye in winter | keep 10 m off |
| great and blue tits | 0.14 / 0.24 | yellow breast with a black stripe; blue cap | flit branch to branch | 3–10 | gardens and yard trees | most visible October–April | come to a hand with seeds in the gardens |

Easter egg with a source: a mandarin duck turned up in the city centre in 2022 [S:DPB]; one drake among the
mallards of the Лебяжья канавка would be true to life.

**Noon gun rule.** At 12:00:00 + distance / 340 s every pigeon flock, and gulls and crows on perches, within
1 500 m of the Naryshkin Bastion take off at once and circle for 30–60 s.

**Budget.** At the real density a 250 m tile of the old centre holds 60–90 pigeons in 2–4 groups, 5–10 crows,
20–40 sparrows in 1–3 bushes, 5–15 gulls if it touches water and 10–30 ducks per 250 m of canal. Draw birds on
the ground and on perches as instances within 150 m, flocks in the air as a particle system to 600 m, gulls over
water to 800 m (they are white against dark water and show far).

**Insects and fluff** [E]: poplar fluff drifts from about 10 to 30 June: white tufts 0.02 across at 0.1–0.5 m/s,
5–20 in view, gathering in windrows along kerbs. In the second half of May columns of midges stand over the
embankment trees and lamp posts at dusk: a wavering dark smoke 1–2 m wide and 3–6 m tall, one per 30–50 m of
Neva embankment.

### 7.2 Rats

The brown rat displaced the black rat here because it loves water and swims well [S:RAT]; rats are present in 19 %
of residential buildings, and the city poisons them twice a year, in April–May and October–November, without
reducing their number [S:RAT].

| property | value | source |
|---|---|---|
| size | body 0.20–0.27, tail 0.17–0.22, height at the back 0.07; 0.25–0.45 kg | [N] |
| colour | grey-brown `#6B5D4F`, paler belly `#A69A8B`, bare pink-grey tail and feet | [N] |
| gait | explores at 0.5–1.0 m/s in short runs with pauses of 0.5–3 s, nose up; sprints at 2–3 m/s, body low, tail straight; swims at 0.4 m/s with only the head showing | [N]; swimming [S:RAT] |
| where | (1) the foot of embankment walls at the waterline and the bottom steps of the descents; (2) rubbish container enclosures in yards (architecture.md §6.3) and the back doors of restaurants; (3) the foot of hedges and shrubs in gardens: a colony was reported in the garden of Kazan Cathedral [S:RAT]; (4) storm-drain gratings and basement vent windows, which are their doors | [E] |
| when | from sunset to sunrise, most in the first three hours after dark and the hour before dawn; by day only in empty yards, 1/20 as often | [E] |
| how many | 1–3 seen at once, from a colony of 5–15 | [E] |
| spawn probability per hour of darkness | 0.25 per container enclosure; 0.15 per 100 m of canal wall; 0.10 per 100 m of garden hedge; ×2 in October–November | [E] |
| reaction | freezes for 0.5–1 s when a person comes within 6–8 m, then runs **along the wall** to the nearest hole, never more than 15 m away, and never across open ground when a wall route exists; ignores people who stand still more than 10 m away | [E] |

### 7.3 Cats

| property | value | source |
|---|---|---|
| size | body 0.46, tail 0.30, 0.25 at the shoulder, 3–5 kg | [N] |
| coats | tabby `#6E6558` with dark stripes 35 %, black and white 20 %, black 15 %, ginger `#C47A3A` 10 %, tortoiseshell or calico 10 %, grey-blue `#7C8794` 7 %, white 3 % | [E] |
| yard cats | one per yard in 1 yard out of 3: on a ground-floor windowsill, on a basement vent ledge, on the warm bonnet of a parked car, by a back door with a saucer. **Twice as many sit inside, behind the glass of a lit window** (cheap: a silhouette in 1 lit ground- or first-floor window out of 60) | [E] |
| Hermitage cats | at most 50 by a rule of 2014; they live in the cellars (nearly 20 km of them) and are not allowed in the halls; in summer they spend their time on the lawns and in the courtyards [S:HC]. Spawn 2–5 lying in the Great Courtyard and along the foot of the palace walls on dry days from May to September, 0–1 otherwise | [S:HC]; counts [E] |
| behaviour | sits or lies 80 % of the time; walks 0.6–1.0 m/s, trots 2, sprints 8–10 for under 3 s. Watches a person from 6 m, turning its head. 40 % are tame: stay, and after the person stands still for 5 s come over with the tail up. 60 % are shy: at 3–4 m they slip under a car or through a vent window. Out at dawn and dusk; not in rain or hard frost | [E] |
| bronze cats | two small bronze cats sit on first-floor ledges facing each other across Малая Садовая: a landmark detail worth a prop | [N] |

Dogs are in §6.5 (always on a lead with an owner; there are no stray dogs in the centre [E]).

---

## 8. Water traffic

678 passenger vessels worked the city's waters in 2025, 13 % more than a year before, and carried 5.2 million
people [S:DP26]; more than 400 of them are small craft [S:DP25]. The city has more than 300 landing places at
the granite descents, of which shipping companies rent 121 [S:DP25].

### 8.1 Vessels

| type | fleet | length × beam × height above water | look | where | speed | source |
|---|---|---|---|---|---|---|
| **canal boat, "Фонтанка" type** | 57 | 20–22 × 5.0–5.4 × 2.3–2.6; draught 0.7–0.9 | one deck, built low and shallow to pass under the bridges; forward half a glazed saloon with a flat roof, aft half open with rows of benches for 40–90; wheelhouse amidships or aft barely higher than the roof | the standard loop (§8.2), Fontanka, Moika, Kryukov Canal, Neva | 6–8 km/h on canals, 10–12 on the Fontanka, 12–15 on the Neva | fleet and "low, shallow" [S:DP25][S:DP26]; sizes [E] |
| canal boat, "Мойка" type | 33 | 17–19 × 4.4–4.8 × 2.2–2.4 | open along its whole length, benches in rows facing forward, a canvas or glass canopy on thin posts, low wheelhouse | Moika, Griboyedov Canal, Winter Canal | 6–8 km/h | fleet [S:DP25]; sizes [E] |
| measured example | 1 | **18 long, 2.47 high overall, freeboard 1.32, saloon headroom 1.85** | a real canal boat (type ПС-83) | | | [S:SP8] |
| small craft (up to 20 m and 12 passengers by legal definition [S:DP26]) | over 400 | open launches and cabin boats 6–9 × 2.4–2.8 × 1.4–1.8; varnished mahogany runabouts 7–8 × 2.3; rigid inflatables 6–8 | 2–12 passengers on cushioned seats, a skipper standing at a console; many with a soft bimini top that folds for the bridges | everywhere, including the narrow Griboyedov Canal | 6–10 km/h on canals; 30–50 on the open Neva | [E] |
| Neva excursion ship, "Москва" and "Нева" types | 28 (average age 30 years) | 27–38 × 5.5–6.5 × 5.5–6.0 | two decks, the upper open or glazed, white with a blue band, a short mast that folds | Neva only: under the closed Neva bridges (Palace Bridge gives 6.3 m in its navigation span when closed [S:WP-PA]), not under any canal bridge | 12–20 km/h | fleet [S:DP25]; sizes [E] |
| banquet ship | a few dozen | 35 × 9 (one named example, 10 km/h, 50 guests) | one or two decks, wide, glazed, lit from inside in the evening, music | Neva, Bolshaya Nevka | 10 km/h | [S:SP8] |
| **hydrofoil "Метеор"** | 29 | **34.6 × 9.5; 5.63 high at rest, 6.78 on its foils; draught 2.35 at rest, 1.2 foilborne** | a long white aluminium hull with a blue or red stripe, a streamlined glazed cabin rounded like an aircraft nose, an open stern deck; two diesels of 1 000 hp; on the foils the hull rides clear of the water with a white plume behind | Admiralty Embankment 2 (the pier at Palace Bridge), the Senate pier, Palace Embankment 36 → west along the Bolshaya Neva to Peterhof | 60–65 km/h cruising, 75–77 maximum; inside the city reach, past Blagoveshchensky Bridge, 20–25 km/h off the foils | [S:WP-MET][S:SP8][S:DP25]; city speed [E] |
| catamaran to Kronstadt | few | 25–30 × 9 × 6 | twin hulls, glazed saloon | from Palace Embankment 36, six departures a day | 35–45 km/h outside the centre | departures [S:F24B]; size [E] |
| river-sea cargo ship | 5–25 pass per night | 114 × 13.2 and 138 × 16.7 dry-cargo ships, 133–141 × 16.9 tankers; hull 4–6 above water in ballast, superstructure aft to 13–16 | dark red, black or blue hull with a white four-storey deckhouse at the stern, hatch covers along the deck, a short foremast with a white light | the Neva fairway, **only while the bridges are open** (§10.4) | 10–12 km/h | [N] sizes; count [E] |
| tug, pilot boat, rescue boat, police boat | 5–10 active | 8–25 long | black tugs with white houses; orange-and-white rescue inflatables; grey-blue police launches | Neva | 15–40 km/h | [E] |
| jet skis | groups of 3–6 | 3.3 × 1.2 | | Neva and, illegally, canals | 40–70 km/h | [E] |
| paddle boards, kayaks | groups of 5–20 | 3.2 × 0.8 | a guide in front, everyone standing | canals at 06:00–09:00 in summer, before the boats start | 4–5 km/h | [E] |

Look of the canal fleet [E]: hull white 60 %, navy 15 %, varnished wood 10 %, dark red or green 15 %; a broad
contrasting band at the sheer; name in Cyrillic capitals on both bows («Фонтанка», «Мойка», «Ладога», «Онега»,
«Чайка», «Альбатрос», «Гардемарин», «Корюшка», «Кронверк», «Растрелли», «Росси», «Кваренги», «Монферран»,
«Ассоль», «Аврора»); the Russian tricolour on a staff at the stern, a company pennant at the bow; car tyres or
rope fenders along the sides; **red tartan or grey fleece blankets** on the benches, worn over the shoulders by
half the passengers below 18 °C; a guide standing at the front with a microphone, facing the passengers (or a
recorded guide). At night: red port and green starboard lights, a white stern light, a string of warm bulbs or
coloured LED strip under the canopy; party boats after 21:00 pulse blue and magenta and carry music.

### 8.2 Routes and schedules

| service | route | timetable | source |
|---|---|---|---|
| the standard "rivers and canals" loop | from the piers at Anichkov Bridge north along the Fontanka → the Neva (Peter and Paul Fortress and the Strelka in view) → the **Winter Canal** (Зимняя канавка) → the Moika → the Kryukov Canal → back along the Fontanka; 60–75 min | from the Fontanka piers daily 11:00–21:00; from the Moika (набережная Мойки 12) every 30 min 12:00–19:30 | [S:F24B] |
| Griboyedov Canal tour | from the pier at Садовая 62, under about 30 bridges; "passengers may need to lower their heads" | hourly 11:15–20:40, 75 min | [S:F24B] |
| Neva cruises | a loop between the Blagoveshchensky and Bolsheokhtinsky bridges, or out round Vasilievsky Island into the gulf | from the English Embankment at 11:30, 14:30, 17:30, 20:30 (2 h); others 12:00–18:00 | [S:F24B] |
| night "bridges" cruises | depart 23:30–23:59, wait on the Neva for Palace Bridge to open at 01:10, return by 01:30–02:30 | every night of the navigation season | [S:F24B] |
| hydrofoils to Peterhof | 30–40 min each way | every 30 min, out 10:00–17:30, back 11:00–18:00; May to the end of September | [S:F24B][S:SP8] |
| catamarans to Kronstadt | 60 min | 10:10, 11:40, 13:10, 14:45, 16:10, 17:40 | [S:F24B] |

### 8.3 How many, per waterway [E]

Boats under way at boat factor 1.0 (a dry summer afternoon). After 23:00 the canals are empty.

| waterway (`water.n`) | boats per km | a boat passes a point every | notes |
|---|---|---|---|
| Мойка, from the Winter Canal to the Kryukov Canal | 6–10 | 1–2 min | the most crowded water in the city; queues form at the bends and at the Winter Canal |
| Зимняя канавка (228 m long, 20 m wide [N]) | 1–2 in it at a time | 2 min | one-way at a time: boats wait at either mouth and sound a horn before entering |
| Фонтанка, Anichkov Bridge to the Neva | 4–6 | 2–3 min | 2–5 boats rafted side by side at each pier, waiting their turn |
| канал Грибоедова | 3–4 | 3–5 min | small craft and "Мойка" boats only; tight bends |
| Крюков канал | 2–3 | 4–6 min | |
| Нева between Trinity and Palace bridges | 15–25 vessels in view | — | canal boats crossing, Neva ships, speedboats, a hydrofoil leaving every 30 min |
| Малая Нева, Большая Невка, Кронверкский пролив | 2–4 per km | 5–10 min | |
| Обводный канал, Смоленка, Карповка | 0–1 | — | almost none |

### 8.4 Rules of movement

- **Keep right.** Overtaking only on the Neva and the wide Fontanka.
- **Speed.** Canals 6–8 km/h (1.7–2.2 m/s) [E; I believe the legal limit on the small rivers is 8 km/h, not
  verified]. A boat doing more drags a wake that slaps the walls.
- **Bridges.** A boat may use a waterway only if its height above water is at least 0.3 m less than the
  clearance of every bridge on the way: clearance = (`curbHeight` + `rise` − `th`) − `waterLevel` from the
  `BridgePiece`. Real boats clear by 0.2–0.5 m; the guide tells people to stay seated, skippers duck, canopies
  fold. A skipper misjudging it and smashing a windscreen under Ново-Конюшенный мост made the news in June
  2026 [S:F26B].
- **Horn.** One long blast (2–3 s) before a blind bend, before the Winter Canal and before any bridge whose arch
  hides the far side [E].
- **Night ban.** Since 1 March 2026 small craft may not be on the central Neva, between the Blagoveshchensky,
  Birzhevoy, Sampsonievsky and Liteyny bridges, from 23:00 to 05:00 [S:DP26]. The boats that watch the bridges
  open are therefore the larger excursion ships: 30–60 of them holding station in two loose ranks either side
  of Palace Bridge, 40–100 m from it, bows to the bridge [count E].
- **Wake** [N][E]: a V of 19.5° each side of the track; a canal boat at 2 m/s raises 0.15–0.25 m, which reflects
  between the granite walls as a cross chop for 30–60 s and slaps the walls and the moored boats (§11.2);
  ducks ride it; a speedboat on the Neva sends 0.4–0.6 m against the descents, wetting the lower steps.
- **Piers.** A floating pontoon 12–24 × 4–6 with its deck 0.6 above the water, moored to the granite wall at a
  descent, with a gangway, a ticket kiosk, banners and flags; 5–40 people queueing on the descent steps in
  season.

### 8.5 Ships that do not move

Moored or anchored hulls that belong to the picture [N for identities and sizes, E for look and position]:

| ship | where | size | look |
|---|---|---|---|
| cruiser «Аврора» (in `city.json` landmarks) | Петроградская набережная, at the fork of the Bolshaya Nevka | 126.8 × 16.8, three funnels | grey hull and upperworks `#8B9299`, green below the waterline, three tall yellow-buff funnels with black tops, two masts with flags, floodlit at night |
| icebreaker «Красин» | набережная Лейтенанта Шмидта, downstream of Blagoveshchensky Bridge | 99.8 × 21.6, two funnels | black hull, cream upperworks, two buff funnels |
| museum submarine | набережная Лейтенанта Шмидта | 76 × 6.3 | black, low, a sail 5 high |
| sailing ships | a three-masted frigate replica used as a restaurant at Мытнинская набережная opposite the Strelka; visiting sail-training ships at набережная Лейтенанта Шмидта and the English Embankment in summer | 50–60 long hulls with masts to 35–40; visiting barques 100–117 long with masts to 50–55 | dark hull with a white or ochre gun-strake, yellow masts and yards, rigging lit with strings of lamps at night |
| floating restaurants and landing stages | Neva embankments on the Petrograd side, Университетская набережная | pontoons 30–60 long with one- or two-storey glazed houses | white, lit warm at night |
| cruise ships | Английская набережная and набережная Лейтенанта Шмидта, summer | river liners 125–129 × 16.7 with four decks; sea ships to 200 | white, rows of lit windows |
| warships for Navy Day | **anchored in line along the middle of the Neva** from Blagoveshchensky Bridge to Trinity Bridge for the week before the last Sunday of July | 5–8 grey ships 60–130 long and one submarine | dressed overall with signal flags from stem to stern over the mastheads |

### 8.6 Season and ice

| period | state | source |
|---|---|---|
| navigation on the Neva | 10 April – 30 November (2026) | [S:MOST] |
| navigation on the small rivers and canals | 20 April – 15 November (2026) | [S:MOST] |
| excursion traffic | first boats in the last week of April; full from late May to early September; thin by October; the last in the first half of November | [E], month factors §2.2 |
| hydrofoils | May – end of September, some into October | [S:SP8] |
| freeze | ice begins to form at the start of December on average; in 2025 it began in early December and going onto the ice was banned until 15 January | [S:CL][S:F21N] |
| winter | canals freeze first: white, snow-covered, with dark thaw holes under bridges and at outfalls where the ducks gather. The Neva often does not close completely even in hard frost, because an icebreaker keeps a channel and warm outfalls enter it [S:F21N]: draw plates of white ice with dark leads, drifting at 0.3–0.6 m/s when it breaks | [S:F21N]; look [E] |
| break-up | April; a second run of thick grey-white Ladoga ice passes down the Neva in late April for several days | [E] |

---

## 9. Light and weather at 60° north

### 9.1 The sun through the year [C]

Clock times (UTC+3). Azimuth clockwise from north. "Lamps" is the moment the sun passes −2°, which is when
street lighting switches (`ctx.env.night` ≈ 0.39 by the formula in `core/env.js`).

| date | sunrise (azimuth) | sunset (azimuth) | day length | highest sun, at | lowest sun | civil dawn – dusk (sun at −6°) | lamps off / on |
|---|---|---|---|---|---|---|---|
| 21 Dec | 10:01 (140°) | 15:54 (220°) | 5 h 53 | **6.6°** at 12:57 | −53.5° | 09:03 – 16:52 | 09:46 / 16:08 |
| 20 Jan | 09:38 (131°) | 16:43 (229°) | 7 h 05 | 10.0° at 13:10 | −50.2° | 08:47 – 17:34 | 09:26 / 16:55 |
| 20 Feb | 08:24 (111°) | 18:03 (250°) | 9 h 39 | 19.2° at 13:13 | −41.1° | 07:41 – 18:46 | 08:14 / 18:13 |
| 20 Mar | 07:01 (89°) | 19:13 (272°) | 12 h 12 | 30.0° at 13:07 | −30.3° | 06:20 – 19:55 | 06:52 / 19:23 |
| 20 Apr | 05:29 (65°) | 20:29 (296°) | 15 h 00 | 41.7° at 12:58 | −18.6° | 04:41 – 21:17 | 05:18 / 20:40 |
| 20 May | 04:11 (45°) | 21:42 (315°) | 17 h 31 | 50.1° at 12:55 | −10.1° | 03:03 – 22:51 | 03:58 / 21:56 |
| 11 Jun | 03:38 (36°) | 22:20 (324°) | 18 h 42 | 53.2° at 12:58 | −7.0° | 02:02 – 23:58 | 03:22 / 22:37 |
| **21 Jun** | 03:36 (35°) | 22:26 (325°) | **18 h 50** | **53.5°** at 13:01 | **−6.6°** at 01:00 | the sun is below −6° only from 00:11 to 01:51 | 03:19 / 22:43 |
| 2 Jul | 03:43 (36°) | 22:23 (324°) | 18 h 40 | 53.1° at 13:03 | −7.0° | 02:07 – 23:58 | 03:27 / 22:39 |
| 20 Jul | 04:13 (43°) | 21:57 (317°) | 17 h 44 | 50.7° at 13:05 | −9.4° | 03:01 – 23:08 | 03:59 / 22:10 |
| 20 Aug | 05:25 (63°) | 20:38 (297°) | 15 h 13 | 42.4° at 13:02 | −17.5° | 04:36 – 21:27 | 05:15 / 20:49 |
| 22 Sep | 06:43 (88°) | 18:59 (272°) | 12 h 16 | 30.3° at 12:51 | −29.6° | 06:02 – 19:41 | 06:34 / 19:09 |
| 20 Oct | 07:50 (109°) | 17:37 (250°) | 9 h 47 | 19.7° at 12:43 | −40.3° | 07:08 – 18:19 | 07:41 / 17:46 |
| 20 Nov | 09:09 (131°) | 16:20 (230°) | 7 h 11 | 10.3° at 12:44 | −49.7° | 08:18 – 17:11 | 08:57 / 16:32 |

Sun altitude / azimuth by the clock on the four cardinal days [C]:

| clock | 21 Dec | 20 Mar | 21 Jun | 22 Sep |
|---|---|---|---|---|
| 00:00 | −52° / 339° | −29° / 341° | −5.7° / 346° | −29° / 345° |
| 02:00 | −52° / 24° | −29° / 15° | −5.7° / 14° | −28° / 19° |
| 04:00 | −42° / 62° | −22° / 48° | 1.1° / 40° | −20° / 51° |
| 06:00 | −27° / 90° | −8° / 76° | 13° / 65° | −6° / 79° |
| 08:00 | −13° / 115° | 6.5° / 102° | 28° / 90° | 9° / 105° |
| 10:00 | −1° / 140° | 20° / 129° | 42° / 119° | 22° / 133° |
| 12:00 | 5.8° / 167° | 29° / 161° | 52° / 157° | 30° / 165° |
| 14:00 | 5.6° / 195° | 29° / 195° | 52° / 202° | 29° / 200° |
| 16:00 | −1° / 221° | 21° / 228° | 42° / 241° | 20° / 231° |
| 18:00 | −13° / 246° | 8° / 256° | 28° / 269° | 6.5° / 259° |
| 20:00 | −28° / 271° | −7° / 282° | 13° / 294° | −8° / 285° |
| 22:00 | −42° / 300° | −20° / 309° | 1.2° / 319° | −21° / 313° |

What follows from the geometry [C]:

- **Shadow length** as a multiple of the caster's height: 0.74 at the June noon, 1.1 at the April and August
  noon, 1.7 at the equinox noon, 2.8 at the February and October noon, 5.7 with the sun at 10°, **8.6 at the
  December noon**. A 23 m house then throws a 200 m shadow: from mid November to late January the ground of
  every street, most of Palace Square and all north-facing embankment fronts are in shade all day, and only
  roofs, upper storeys, domes and spires are sunlit. Light the city accordingly: sun on top, sky-blue below.
- **The sun stays under 10° from 20 November to 20 January** and under 6° for all but 100 minutes of
  21 December (12:07–13:47). The whole winter day has the colour of sunrise.
- **Twilight is long**: from sunset to the end of civil twilight takes 42 min at the equinox and 58 min at the
  winter solstice (21 min at the equator); in June it never ends.
- **Sunrise and sunset swing through 180° of the horizon**: the June sun rises in the north-north-east (35°) and
  sets in the north-north-west (325°); the December sun rises in the south-east (140°) and sets in the
  south-west (220°).
- **Nevsky runs 104°–284°.** Its north pavement faces 194° and has the sun from late morning to evening.
  The sun **sets exactly along the avenue behind the Admiralty spire on 7–9 April and 2–4 September** (at
  19:45–19:50) and **rises along it over площадь Восстания on 3–5 March and 9–10 October** (07:35–08:00). In
  June it stands on the axis at 19:10, 19° high, and rakes both facades for the length of the avenue.
- **Solar noon is at about 13:00 clock time**, so at 12:00 the sun is still 13–23° east of south.

### 9.2 The White Nights

| fact | value | source |
|---|---|---|
| common dates | 25–26 May to 16–17 July, when the sun at midnight is no more than about 9° down | [S:WN][S:CL] |
| "official" dates | 11 June to 2 July: the midnight sun no more than 7° down | [S:WN]; 7.0° on both dates [C] |
| the lightest night | 21–22 June: sunset 22:26, sunrise 03:36, the sun 6.6° down at 01:00 in the north (published 6°38′) | [C][S:WN] |
| strictness | at this latitude civil twilight does give way to nautical twilight, for 1 h 40 min on the solstice (published 1 h 44) | [C][S:WN] |

How dark it gets [N: standard twilight illuminance on a clear day]:

| sun altitude | horizontal illuminance | when in Petersburg |
|---|---|---|
| +10° | about 10 000 lx | |
| 0° | 400–700 lx | sunset |
| −3° | 35–40 lx | 23:00 on 21 June; lamps have just come on |
| −6° | 3.4 lx | 00:11 and 01:51 on 21 June |
| **−6.6°** | **about 2 lx**: eight times a full moon. A newspaper headline can be read, faces are clear at 30 m, colours are still visible | 01:00 on 21 June |
| −7° | 1.4 lx | midnight on 11 June and 2 July |
| −9° to −10° | 0.1–0.2 lx | midnight on 25 May and 17 July: a dark blue night with a bright northern horizon |
| −12° | 0.008 lx | ordinary night elsewhere |
| full moon | 0.25 lx | |

How it looks [E]:

| element | value |
|---|---|
| the glow | stands over the sun's azimuth and travels with it along the northern horizon: 346° at 00:00, due north at 01:00, 14° at 02:00 [C]. Sunset runs into sunrise without a gap; the eastern end of the glow brightens as the western fades |
| sky gradient at 01:00, clear | horizon under the glow `#F3B48E` (peach) → 10° up `#E9C9A8` → 25° up `#B9CFC8` (pale turquoise) → zenith `#6E8FB5` → southern horizon `#6A7895` (blue-grey) |
| sky at 01:00, overcast | an even luminous pearl grey `#8D94A0`, slightly warmer to the north; no gradient |
| ground light | shadowless, from the whole sky; facades lose a third of their saturation and shift cool; the pastel walls look chalky |
| water | mirrors the sky: the Neva is a sheet of pale gold to the north and steel to the south; the dark silhouette of the fortress and its spire stand on it |
| gold | spires and domes still shine: they reflect the bright northern sky |
| stars | only the ten or so brightest, high in the south; no Milky Way from mid May to late July |
| noctilucent clouds | on 15 % of clear nights from June to July: thin electric-blue ripples `#CFE6FF` 5–20° above the northern horizon [N for the phenomenon] |
| lamps | on for about 4 h 40 min at the solstice (22:43–03:19 [C]) but they add little: warm dots, no pools of light. Floodlit landmarks read as gently warmed, not as glowing |
| windows | half as many lit as on a dark evening (§10.5); curtains drawn |

**Note for the sky and lighting systems.** `env.night` reaches 1.0 at a sun altitude of −6° and so reports full
night at 01:00 on 21 June. Use it for switching lamps, but drive sky brightness, star visibility and exposure
from the sun's altitude: `skyDark = smoothstep(−5°, −14°, altitude)` gives 0.08 on the solstice midnight, 0.58
on 20 May and 20 July, 0.87 at −12°. Mean rendered scene brightness relative to an overcast noon: 0.18 at the
solstice midnight, 0.05 on a lamp-lit December night [E].

Light on the street in twilight [E, wave p2]: with the sun between 0° and −9° the street takes all of the light of
its sky (`ambientGainDusk` 1.0 in `src/render/sky/atmosphere.js`; the dark of night keeps 0.62), and the roadway
throws the low sky back at a glancing angle (§9.3). Measured [V] on a photograph of Nevsky at dusk without lamps
(18 July 2005, long lens): sky overhead 136/129/138, the glow 197/145/124, unlit fronts 93/85/85, the roadway
94/97/102, half as light as the sky. Ours at 01:00 on 21 June was 164 for the sky and 46 for the roadway; it is now
153–166 for the sky, 44–54 for asphalt near the eye and 55–57 far ahead, 62–88 for granite paving near and 85–100 far
ahead. Asphalt near the eye stays three times darker than the photograph's: that is its albedo under a sky, and the
photograph looks along the whole avenue at a glance.

### 9.3 Sky palette [E]

Hex values are display colours for a neutral exposure, zenith / horizon.

| state | zenith | horizon | sunlight colour | notes |
|---|---|---|---|---|
| clear, June noon | `#3973C1` | `#8DB8E8` | `#FFF7EA` | a northern blue that keeps its colour down to the roofs: 10° up it is still saturated 0.5 and only 1.5 times as light as overhead (measured below). Was `#3E78C4` / `#A9C6E6` with a wide pale band (saturation 0.28, twice as light as the zenith), which read as a painted backdrop |
| clear, December noon | `#6F9BCB` | `#E8D4BE` | `#FFD7A0` | sun at 6°: the horizon is peach all the way round, the light is amber, shadows are blue `#7C8FB0` |
| broken cloud, summer | `#4C80C2` | `#B7CCE2` | `#FFF4E2` | fast flat-bottomed cumulus `#F4F5F4` with grey bases `#9AA1A8`, moving at 5–15 m/s from the west; cloud shadows sweep the Neva |
| **overcast** (the commonest sky) | `#A9AEB4` | `#C2C5C8` | none: ambient only | no shadows; summer overcast is bright pearl, winter overcast is lead `#7F858C` / `#9A9EA3` and needs lamps by 15:00 |
| low cloud with drizzle | `#8C9299` | `#A7ABAF` | none | cloud base 100–300 m: the top of the St Isaac dome (101.5 m) fades, the Lakhta tower is cut off |
| golden hour, sun 0–6° | `#5F86B9` | `#F2B27A` | `#FFB869` | 80 min at each end of the June day, 55 min at the equinox |
| blue hour, sun −2° to −6° | `#2D4D8A` | `#5E77A8` (and `#E9A27A` under the sun) | — | lamps and windows at their best against it; lasts 32 min at the equinox, 45 min in December, hours in June [C] |
| clear winter night | `#0F1626` | `#4A3E39` [E] | moon `#C8D4E8` | the lamps of the city lie over the roofs as a dim warm haze, never a black sky; 100–200 stars at most, none in the haze: limiting magnitude about 3.5 in the centre |
| overcast winter night | `#4A4144` | `#6E5548` | — | **the cloud glows orange-brown** with the city's light, brighter over snow; this, not black, is the normal winter night sky |

How the picture is exposed [E, tuned on the medians of photographs of the city, `src/render/sky/atmosphere.js`,
`src/render/adapt.js`]. A sunlit street is the reference (1). Under a closed overcast the exposure rises to 1.4 in June
and to about 1.9 at a December noon, whose deck is a third darker: in photographs of both the sky over the roofs is
nearly white (200–225 of 255), snow reads about 200, dry asphalt about 118. Rain cloud takes only a tenth of it back.
Where most of what is in view on a clear day lies in the shade of the houses, the exposure opens by up to 0.55 of a
stop: asphalt in full shade then reads about 55, a sunlit front at the end of the lane is almost white. Lamps lit by
day in shops and offices read 120–170 behind the glass.

**Light measured on photographs [V] and what the picture is tuned to [E]** (wave p2, `src/render/sky/atmosphere.js`
`TUNE` and key rows, `src/render/sky/patches.js`, `src/render/post.js`, `src/render/post/final.js`). Measured as the
mean of a region of the picture, display values 0–255, luminance Y linear 0–1, saturation as in HSV. Photographs:
A1 the Savior from the south-west, sun, 12 May 2016 (Commons, plain exposure); A2 the canal from Nevsky, sun, 25 June
2003 (plain exposure, 1/250 s f/8 ISO 200); B Nevsky at dusk, 18 July 2005, lamps not yet lit; C the canal bank on an
overcast October day (dashcam); D Nevsky at the Singer house, wet, 27 December 2014; F Kazan Cathedral, snow, 27 December
2005 17:09 (1/4 s ISO 800). Photographs taken after about 2009 by the same hand are tone-mapped (HDR) and were used for
colour only, never for contrast.

| what | on photographs [V] | ours before | ours now |
|---|---|---|---|
| clear sky 40–50° up | 54–71 / 102–122 / 147–193, saturation 0.56–0.72, Y 0.12–0.19 | 72–92 / 125–140 / 200–206, s 0.55–0.64, Y 0.20–0.25 | 56–65 / 118–127 / 204–209, s 0.69–0.73, Y 0.18–0.21 |
| clear sky 8–12° over the roofs | 73–96 / 121–154 / 153–222, s 0.52–0.57, 1.4–1.6 × the zenith | 143–165 / 162–195 / 195–229, s 0.27–0.29, 1.7–2.3 × | 118–141 / 151–186 / 200–234, s 0.40–0.43, 1.7–2.0 × (2.4 at the very horizon) |
| sun : shade on one wall paint | 2.3 (brick, the square throws light back) – 4.9 (plaster across a street) | 1.8–2.7 | 1.8–3.0 |
| sun : shade on paving | 3.0 | 4.7 | 3.1–5.6 |
| colour of shade, red : blue | wall 0.89–0.93, paving 1.03 (in the sun 1.03–1.41) | paving 1.04, a grey wall 1.2 | paving 0.92–1.01, a grey wall 1.09 |
| darkest twentieth of a sunny picture | 24–25 | 48–55 | 39–40 (15 where an arch or a fence is in view) |
| spread of a sunny picture (standard deviation of luma) | 43–49 | 33–36 | 35–38 (49 with an arch in view) |
| mean saturation of a sunny picture | 0.44–0.50 | 0.24–0.46 | 0.30–0.49 |
| overcast: sky overhead / wall / dry ground | 236 / 163 / 124 | 202 / 138 / 118 | 205 / 135 / 124 |
| dusk without lamps: sky overhead / roadway far ahead | 131 / 97 (long lens: all of the roadway is seen at a glance) | 164 / 46 | 153–166 / asphalt 44–54 near and 55–57 far ahead, granite paving 62–88 near and 85–100 far ahead |

What was changed for it, all [E]:

- **the lower sky** keeps its blue: horizon keys of a sun at 20° and more `#9EC0E6`, `#90BAE8`, `#8DB8E8` (were
  `#B4CAE2`, `#ABC7E6`, `#A9C6E6`), the pale band narrower (exponent 3.3–3.6, was 2.8–3.0), the zenith a shade deeper;
- **shade is lit by the blue sky**: the ambient light keeps 40 % of the sky's colour by day (`ambientDesatDay` 0.6, was
  0.84: grey). The light of the sky alone then reads red : blue 0.46, on a wall, with the warm light the ground throws
  back, about 0.7; it is 15 % weaker than before because the sky that lights it is deeper;
- **where no sky is seen** (deep yards, under arches) 40 % of the ambient light is left, was 52 % (`FLOOR` in
  `sky/skylight.js`);
- **occlusion** in recesses, under cornices, between columns, at the foot of walls and under feet and cars: one screen
  pass (N8AO) at half the size of the frame, 8 depth samples a pixel and 4 for its denoise on «высокое», 12 and 6 on
  «ультра», off on «низкое» and «среднее» (settings `post.ao`, `post.aoSamples`); strength 2.4, reach 1.6 m. It works
  where the sky lights the street and is switched off whole under the lamps of a dark evening (sky light × exposure
  under 0.10: a winter evening 0.07–0.09, a wet October dusk 0.09, a White Night 0.19), so the night costs nothing more.
  Its code (0.23 MB) is asked for after the first frame of the game is out, never in the first load;
- **the grade** is firmer: S-curve 0.30 (was 0.16), mid-tone colour +10 % (was +6 %);
- **air**: fog now takes `1 − exp(−x·(x + 0.7))` with `x = density × distance` (was `1 − exp(−x²)`): at the
  visibility V it is as closed as before, at a tenth of V it takes 16 % of the contrast instead of 4 %, at 500 m of a
  clear day 3 % instead of 0.2 %. The far end of an avenue is paler and bluer than the near end, as on every
  photograph; the squared law alone gave nothing for two kilometres and then a wall;
- **the sky lying on the ground**: a rough surface that faces up throws back 0.24 of the low sky at a full glance,
  falling with the fifth power as a Fresnel term does (`SHEEN` in `sky/patches.js`), 3.2 times that when wet (§9.8).
  0.34 was tried and made the dry paving of an overcast day glare white in the distance.
  A roadway runs lighter into the distance and is no black floor under the light sky of a dusk;
- **twilight** (sun 0° to −9°, every dusk and the whole of a White Night, §9.2): the street gets all of the sky's
  light (`ambientGainDusk` 1.0) instead of 0.62 of it as in the dark of night, whose gain is unchanged.

For those who measure colours: one paint in the same place changed by this much in the picture (June noon, display
values): a sunlit ochre front 219/187/122 → 215/186/121 (−1 %), the same paint in shade 130/121/108 → 120/114/110 (−6 %
in value, red : blue 1.20 → 1.09), a pink front in full shade 120/82/65 → 110/75/66 (−8 %), a stone wall facing north
91/81/68 → 78/73/68 (−11 %), dry asphalt in the sun 102/101/99 → 97/98/101, paving in a house's shadow 78/76/75 →
71/69/70 near a wall and 76/77/83 in the open. Walls do not take the sheen; the two ground values were read with it at
0.34 and lie within 2 of that at 0.24.

The same view as the photograph, whole picture (luma percentiles 5 / 50 / 95, spread, mean saturation) [V against ours]:
the Savior in sun, photograph 18 / 99 / 173, 52, 0.41, ours 38 / 109 / 161, 34, 0.50; Nevsky at dusk, photograph
30 / 98 / 164, 42, 0.16, ours 6 / 73 / 174, 49, 0.29; Kazan Cathedral on a winter evening, photograph 33 / 61 / 135,
36, 0.45, ours 51 / 98 / 157, 38, 0.34; wet Nevsky in December, photograph 24 / 55 / 125, 34, 0.39, ours
20 / 73 / 152, 37, 0.24. What is left of the difference by day is in the surfaces (deep window reveals, carved
relief, dark glass: the photograph's darkest quarter lies under 47, ours under 94), by night in the colour of lamp-lit
snow and of the lamps in a wet roadway.

### 9.4 Weather states

Climate [S:CL]: average cloud cover 7.3 tenths; over 80 % in winter, about 50 % in summer; about 30 cloudless
days and about 75 sunny days a year against roughly 180 overcast ones [S:CL2]; precipitation on about 200 days (180 at
Pulkovo in 2011–2020) for a total of 1 300 hours and 666 mm; fog on about 32 days; thunderstorms are a summer
event. Hence the instantaneous probabilities below [E, built so that precipitation occupies 15 % of the year, the
sourced 1 300 hours]:

| state | Dec–Feb | Mar–May | Jun–Aug | Sep–Nov | `cloudCover` | typical spell |
|---|---|---|---|---|---|---|
| clear | 8 % | 22 % | 25 % | 10 % | 0–0.2 | 4–30 h |
| broken cloud | 12 % | 28 % | 35 % | 20 % | 0.3–0.7 | 3–12 h |
| overcast, dry | 58 % | 38 % | 28 % | 48 % | 0.9–1.0 | 6–72 h |
| fog or mist | 2 % | 2 % | 2 % | 3 % | 1.0 | 2–6 h, from before dawn; over the water in August–October |
| drizzle (морось) | 4 % (with wet snow) | 4 % | 3 % | 9 % | 1.0 | 2–12 h |
| rain | — | 4 % | 4 % | 7 % | 1.0 | 1–6 h |
| shower or thunderstorm | — | — | 3 % | — | 0.8–1.0, dark base | 10–40 min, then sun on wet streets |
| snow | 16 % | 2 % (March) | — | 3 % (November, wet) | 1.0 | 2–10 h |

Transitions: clear ↔ broken ↔ overcast ↔ precipitation; never clear → rain directly except the summer shower,
which arrives as a dark wall from the west in 10–15 min. Share of daylight hours with direct sun, by month, for
checking a generator: 10, 21, 34, 41, 49, 49, 48, 44, 34, 23, 12, 7 % for January…December [N: monthly sunshine
hours from memory, summing to the sourced 1 628 h; divided by day lengths C].

### 9.5 The months in numbers

Temperature and precipitation are the 1991–2020 normals of the central station; days with precipitation are
Pulkovo 2011–2020; snow depth is the 1890–2016 mean [S:CL]. Sunshine hours [N].

| | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mean daily maximum, °C | −2.5 | −2.4 | 2.3 | 9.5 | 16.3 | 20.5 | 23.3 | 21.4 | 15.9 | 8.7 | 2.8 | −0.5 |
| mean, °C | −4.8 | −5.0 | −1.0 | 5.2 | 11.5 | 16.1 | 19.1 | 17.4 | 12.4 | 6.2 | 0.9 | −2.5 |
| mean daily minimum, °C | −7.2 | −7.6 | −4.0 | 1.7 | 7.2 | 12.2 | 15.3 | 13.9 | 9.4 | 4.1 | −0.9 | −4.5 |
| precipitation, mm | 46 | 36 | 35 | 37 | 47 | 69 | 83 | 86 | 57 | 63 | 56 | 51 |
| days with precipitation | 22 | 17 | 12 | 13 | 11 | 12 | 14 | 13 | 13 | 15 | 16 | 21 |
| mean snow depth, cm | 25 | 31 | 30 | 10 | 0 | 0 | 0 | 0 | 0 | 3 | 11 | 18 |
| sunshine, hours | 21 | 54 | 124 | 180 | 260 | 276 | 267 | 213 | 129 | 70 | 27 | 13 |
| Neva water, °C | 0.1 | 0.0 | 0.1 | 2.0 | 9.0 | 15.0 | 18.5 | 17.9 | 13.7 | 7.8 | 2.7 | 0.5 |

Humidity 60–70 % in summer, 80–96 % in winter [S:CL]. Record day of rain 76 mm, in August [S:CL]. The mean
January maximum of −2.5 °C means that **thaws are normal in mid winter**: several times each winter the snow
turns to slush and freezes again.

### 9.6 Wind

| property | value | source |
|---|---|---|
| mean speed | 2.2 m/s in the city, 1–2 m/s less than in the open | [S:CL] |
| direction (where it blows from) | west, north-west and south-west together 46 % (about 50 % in autumn); north and east 28 %; south and south-east 26 % | [S:CL] |
| speed distribution | under 1 m/s 20 %, 1–3 m/s 45 %, 3–6 m/s 27 %, 6–10 m/s 7 %, over 10 m/s 1 %; gusts 1.5–2 × the mean | [E] |
| by place | open Neva, bridges, Strelka, Palace Square: × 1.6. A street within 30° of the wind: × 1.2 (it funnels). A street across the wind: × 0.4 with eddies at corners. Courtyards: × 0.15, and fluff and leaves circle in them | [E] |
| **wind from the gulf** (240°–300°) | blows up the Neva against the current: short steep waves 0.3–0.5 m with white caps from 8 m/s, spray over the lower steps of the descents, the water level up by 0.3–1.0 m (flooding is counted from 1.6 m above datum [S:CL]); it brings the low grey cloud and the drizzle | [E] |
| what shows it | flags on facade brackets and on boats, the tricolours on bridges; trees (street.md §11); awnings; umbrellas; hair, scarves and coat skirts; the plume of the hydrofoil; smoke and steam; gulls hanging still into it; ripples racing across puddles | |

### 9.7 Rain, snow and fog as particles [N for fall speeds; E for the rest]

| state | `rain` / `snow` | intensity | fall speed, m/s | look | visibility | `wetness` reaches |
|---|---|---|---|---|---|---|
| mist | 0 | — | — | distant spires gone, lamp halos | 1–2 km | 0.3 |
| fog | 0 | — | — | the far bank of the Neva gone; sounds close and flat | 200–800 m | 0.4 |
| drizzle | rain 0.15 | 0.1–0.5 mm/h | 1–2 | no visible streaks: a grain in the air against dark backgrounds, drifting sideways; everything shines | 3–5 km | 0.7 in 20 min |
| rain | rain 0.5 | 1–4 mm/h | 5–7 | streaks 0.2–0.4 long, slanted by `atan(wind / fall speed)`; rings in puddles 3–8 per m² per second | 2–4 km | 1.0 in 5 min |
| shower | rain 1.0 | 10–30 mm/h | 8–9 | dense streaks, spray bouncing 0.1 off the asphalt, a haze at knee height, water sheeting to the gutters, sky nearly black in the west with sun behind the viewer; lightning 1–3 times a minute at the peak, thunder 3–20 s later | 500–1 500 m | 1.0 in 1 min |
| wet snow | snow 0.5, rain 0.2 | — | 2–3 | large clumped flakes 10–20 mm that vanish on the roadway and lie on lawns, cars and shoulders | 1–2 km | 1.0 |
| snow | snow 0.6 | 1–2 cm/h | 0.8–1.5 | flakes 3–8 mm drifting and swirling at corners; a 12 m cone of them under every lamp at night | 600–1 500 m | 0 on snow, 0.6 on salted roadway |
| frost haze, below −15 °C | 0 | — | — | sparkling ice crystals in sunlight, light pillars over lamps at night, vertical plumes of steam from every chimney, manhole and exhaust | 5–10 km | 0 |

Fog density for the engine's fog (`1 − exp(−(density · distance)²)`): `density = 1.98 / V`, where V is the
distance at which contrast falls to 2 % [N]. So: a clear day V = 25 km → 0.00008 (the engine default 0.00012 is
V = 16 km, a normal day); haze 10 km → 0.0002; drizzle 4 km → 0.0005; rain 2.5 km → 0.0008; snow 1 km → 0.002;
fog 400 m → 0.005.

### 9.8 Wet granite, wet asphalt, puddles [E]

Wet ground also throws back more of the low sky at a glancing angle: the sheen of §9.3 is 3.2 times as strong at full
wetness (`SHEEN_WET` 2.2 in `src/render/sky/patches.js`) [E]. Measured [V] on a photograph of wet Nevsky on a winter
evening (27 December 2014): the sky overhead 53 of 255, the wet pavement 73 with a spread of 27, the roadway 79 with a
spread of 34 and the orange of the lamps in it (saturation 0.47). Ours before: sky 74, roadway 24 with a spread of 5.
Ours now: sky 71; the wet pavement far ahead under the lamps 70–98 (was 23–43); the roadway near the eye is as it was
(24, spread 6): the lamps are not mirrored in it, which is the ground material's part (street.md §12), not the light's.

Material response is in street.md §12 (albedo × 0.6–0.7, roughness 0.2–0.35 when wet). The dynamics:

| property | value |
|---|---|
| how often the ground is wet | summer 25 % of the time; September–November 60 %; December–March 70 % (melt water and slush); April–May 30 % |
| wetting | `wetness` rises as in §9.7 |
| drying time constant | sun and above 15 °C: 40 min. Summer overcast: 2.5 h. Autumn and winter above 0 °C: 8–12 h, so it rarely dries between rains. Shade dries three times slower than sun: after a shower the sunny pavement of Nevsky is dry while the shady one is still a mirror |
| where puddles stand | (1) along the kerb in the gutter, 0.3–0.8 wide, broken at each storm grating; (2) in the worn hollows of asphalt pavements, 0.5–2 m across; (3) in tram-rail grooves and along the rails; (4) in a fan below every drainpipe outlet (street.md §10.15); (5) across the low point of every arch passage; (6) on yard asphalt, the largest, 2–5 m; (7) on the diabase setts of Palace Square as a film between the stones rather than pools |
| coverage after rain | 5–15 % of pavement area, 20–30 % in yards; depth 5–30 mm |
| lifetime | 1–2 h in summer sun, 6–12 h under cloud, days in autumn |
| what a puddle shows | the sky, and at night every lamp, sign, window, signal and headlight as a vertical streak twice as long as the source is tall; rings in rain; wind ripples; splashes from wheels |
| pink granite | from `#B5958A` dry to `#7A5E55` wet, with the crystals standing out; polished faces (pedestals, the Column, parapet tops) turn to dark mirrors |
| diabase setts | from `#595A5D` to near black `#1E2126` and glossy: Palace Square after rain reflects the whole Winter Palace |
| plaster walls | darken in vertical streaks below every cornice break, sill and drainpipe; dry in an hour |
| drainpipes | run with a rattle and gush onto the pavement for 30–60 min after rain stops (§11.2) |

### 9.9 Snow and ice as events [E unless marked]

Static winter ground is in street.md §9.10. Lasting snow cover forms at the start of December and lies until late
March, 110–145 days [S:CL].

| event | course |
|---|---|
| a snowfall | 2–10 cm in 2–10 h. Roadway: white for 1–3 h at night, brown slush within hours by day, black and wet a day later with brown ridges between the lanes. Pavements: white, then a trodden grey path with a sanded brown stripe. Roofs, parapets, railings, statues, parked cars, tree branches: white for days |
| clearing | street cleaners with shovels from 06:00 (§6.5); tractors on pavements; the loader convoy at night (§3.3); heaps 0.5–1.2 high along the kerb |
| roof clearing, February–March | two men roped on a roof ridge push snow and knock icicles down to the pavement, which is closed with red-and-white tape while a third stands guard and shouts; lumps burst on the asphalt (§11.2) |
| thaw | water drips from every cornice, drainpipes run, icicles 0.3–1.5 long grow on the sunny side, slush 3–8 cm deep at every crossing, huge puddles over blocked gratings |
| refreeze | black ice on pavements, sand and granite grit scattered; people shuffle (§6.3) |
| steam | below −5 °C white plumes rise from manholes of the heating mains, from exhausts (a 2–4 m cloud behind every waiting car) and from mouths |
| the canals | ice with snow on it, footprints of ducks and crows, thaw holes under bridges; nobody walks on it officially (banned until mid January in 2025–26 [S:F21N]) |

### 9.10 The colour of the water [E]

| water | overcast | sun | night |
|---|---|---|---|
| Neva | steel `#5F6B75`, flat and bright near the far bank | blue `#4A6C92` with a glitter path | black `#0B0F16` with long reflections of the embankment lamps, each a shivering column |
| canals and small rivers | green-brown `#5A6353`, opaque: nothing is visible below 0.5 m | olive `#66704F` with the sky in it; the facades reflected whole when no boat has passed for a minute | black with gold lamps |
| under bridges | near black; light ripples reflected onto the vault of the arch (a moving caustic net: cheap and telling) | | |

How light: in 15 photographs of the city by day the water reads 0.15–0.7 of the light of the low sky (median 0.4,
linear), so it is never the darkest thing in the frame. The colours are for water seen 20–40° down; towards the far
bank it lightens to the colour of the low sky.

Current of the Neva 0.8–1.2 m/s towards the west [E]; the canals have no visible current.

---

## 10. The night

### 10.1 The order in which the city lights up [E; clock times from §9.1 C]

| moment | sun | what happens | 21 Dec | 20 Mar | 21 Jun |
|---|---|---|---|---|---|
| golden light | +6° | long shadows, gold on the west faces | 13:47 | 18:19 | 21:07 |
| sunset | −0.8° | lit signs and shop windows begin to carry; headlights noticeable | 15:54 | 19:13 | 22:26 |
| **street lamps on** | −2° | all at once along a street, sodium lamps warming up over 3–4 min from dull pink to orange (street.md §6.4) | 16:08 | 19:23 | 22:43 |
| architectural lighting on | −3° to −4° | landmark by landmark over 10 min | 16:20 | 19:35 | 23:00 |
| blue hour ends | −6° | sky no longer brighter than the lit facades | 16:52 | 19:55 | 00:11 |
| most windows lit | — | §10.5 | 19:00–22:00 | 20:30–22:30 | 23:00–00:00 |
| transit stops | — | last buses, trolleybuses and trams, metro shut | 00:30–01:00 | | |
| architectural lighting off | — | at about 01:00, except the Neva ensemble and the bridges, which stay lit while the bridges are open in the navigation season [E−] | 01:00 | 01:00 | stays on to sunrise along the Neva |
| bridges open | — | §10.4 | not in winter | not before 10 April | 01:10 |
| darkest and emptiest hour | — | taxis, cleaning trucks, a few walkers, rats | 03:00–05:00 | 03:00–04:30 | none: it is light again by 02:30 |
| lamps off | −2° | | 09:46 | 06:52 | 03:19 |

### 10.2 Floodlit buildings

The city runs about 400 000 luminaires and floodlights, and all the facades of Nevsky have had unified lighting
since 2005 (street.md §6.1). The usual colour temperature of architectural lighting here is 3 000–4 000 K
[S:HAB]: warm to neutral white, never coloured on historic buildings except on holidays. New installations go on
every year: the Nikolsky Naval Cathedral got 100 LED luminaires in January 2026 in place of a scheme about 30
years old [S:LGT]. Per-object treatment [E]:

| object | how it is lit | colour of the light |
|---|---|---|
| ordinary facades of tier A streets | a row of small floods on the main cornice shining down and another on the first-floor belt shining up, so that each storey has a soft gradient and the relief stands out; window reveals dark | 3 000 K, `#FFE2B8` |
| Winter Palace | washed evenly from the ground and from the cornice; columns and window surrounds glow cream, the turquoise wall reads grey-green `#8FA89A`; the statues and vases on the roof picked out one by one | 3 000 K |
| General Staff and its Arch | facade washed; the vault of the Arch brighter than the walls; the chariot on top lit from below | 3 000 K |
| Alexander Column | four narrow beams; the angel the brightest thing on the square | 4 000 K, `#FFF1DC` |
| Admiralty | **the spire and the tower colonnade brilliantly lit** and visible down the three avenues that converge on it; the wings dim | 2 700–3 000 K on gold: reads `#FFD27A` |
| St Isaac's Cathedral | the gilded dome the brightest object in the night skyline; drum colonnade and the four porticoes washed; the red granite columns read dark | dome `#FFCF6E`; stone 3 000 K |
| Kazan Cathedral | each column of the colonnade lit from its base, the dome washed | 3 000 K |
| Church of the Saviour on the Blood | neutral white so that the coloured domes keep their blues, greens and golds | 4 000 K |
| Peter and Paul Fortress | **the spire a gold needle** seen from every embankment; the granite curtain walls washed low along the waterline and doubled in the river | spire `#FFD27A`; walls 2 700 K `#FFD9A0` |
| Rostral Columns and the Exchange | red shafts washed warm, white colonnade of the Exchange neutral. On festival nights **gas torches burn on top of the columns** with real flames 3–5 m tall [E−] | 3 000 K; flame `#FF9A3C` |
| Mikhailovsky Castle | warm wash that turns the brick-pink walls to glowing orange | 2 700 K |
| Smolny Cathedral | white and pale blue baroque lit neutral white: the coolest landmark | 4 000 K |
| House of Books (Singer) | the glass dome and globe lit from inside, green-white | `#DFF3E4` |
| bridges with sculpture (Anichkov horses, Bank Bridge griffins, Lion Bridge) | one tight warm spot per statue | 3 000 K |
| Neva bridges | lines of historic lamps (street.md §8) plus floods on the piers and under the spans; Palace, Trinity and Betancourt bridges take coloured light on holidays, e.g. the tricolour on 12 June [S:LGT] | 3 000–4 000 K |
| television tower (326 m lattice mast at 59.977° N, 30.321° E [N]) | animated coloured LEDs over its whole height, changing every few seconds | any; it stands 4.6° above the horizon seen from Palace Bridge, 4.0 km to the north [C from the coordinates] |
| Lakhta Center (462 m, outside the data rectangle [N]) | a white-blue needle with a moving media band | add it to the far skyline at **bearing 305°, 8.9 km from Palace Bridge, 3.0° tall** [C from the coordinates]: it closes every view down the Neva to the west, by day and by night |

### 10.3 Other lights of the night [E]

| source | look |
|---|---|
| bus, trolleybus and tram interiors | cold white 5 000 K strip lights: each vehicle is a moving lit showcase with its passengers visible |
| traffic signals | red, amber and green smeared down the wet asphalt for 20–40 m |
| shop windows | lit until 22:00–23:00, a third all night (hours by trade: street.md §4.5); they light the pavement in front for 3–4 m; the glass reads three times as light as the lamp-lit wall beside it and seven times the road (photograph of Гривцова переулок on a winter evening) |
| signs | street.md §4; green pharmacy crosses blink |
| cafe terraces | strings of warm bulbs at 2.4 m |
| boats | §8.1 |
| phones | every third face in a night crowd is lit from below by a screen `#C9D8FF` |
| New Year lights, 1 December–15 January | §10.6: figures of gold rope light on the posts of Nevsky and on cables across it, stars over Liteyny, the great tree of 23–30 m on Palace Square, the Christmas fair |
| fireworks | from the beach of the Peter and Paul Fortress at **21:00 on 27 January** (the hour given in the city administration's announcements; fact-checked, the earlier "22:00" was wrong for this date) and at 22:00 on 9 May and Navy Day [N], and after midnight on New Year: 10 min, bursts 150–250 m up, each one mirrored in the Neva and echoing between the embankments (§11.2). Built by `src/world/fireworks.js` from `src/cities/spb/salute.js`; what the sources say about each show stands under the table |

**The shows** (built: `src/cities/spb/salute.js`):

- **27 January**: 21:00, twelve D-44 field guns on the Great Beach under the fortress wall, thirty volleys, fireworks with
  them [S:F250127][S:DP230128]. A volley every 20 s, which gives the ten minutes, is [E].
- **9 May and Navy Day**: 22:00, built in the same way [N]; number of volleys and guns not looked up.
- **New Year**: the city has had no fireworks in the centre in the nights to 2024, 2025 and 2026; the last one planned from
  this beach, for the night to 2024, was called off [S:F231228][S:F251225]. When there were any, the first salvo came at 03:00
  [S:KP]. The show at 00:05 in the game is **its own liberty**, asked for by the project, not a picture of these years.
- **Shells** [E]: 125–250 mm, open 150–250 m up after 4–6 s, 100–200 m wide: peonies, chrysanthemums, rings, palms with a
  golden stem, crossettes (every star breaks into four after a second), willows and brocades of gold that hang for 5–7 s,
  white strobes, fans of fire from the ground. Nobody who knows a real programme has checked ours.
- **Torches of the Rostral Columns**: 31 December 23:55 to 00:20 and 6 January 23:55 to 03:30 on the 7th [S:PB263]; the
  days of the other holidays as in §12, their hours [E].

Sources, read 2026-12-26: F250127 `fontanka.ru/2025/01/27/75036011` · DP230128 `dp.ru`, 28.01.2023 · F231228
`fontanka.ru/2023/12/28/73070717` · F251225 `fontanka.ru/2025/12/25/76189251` · KP `kp.ru/afisha/spb/prazdniki/salyut-na-novyj-god-v-sankt-peterburge`
(summary) · PB263 Peterburg2.ru, note 263326 of 23.12.2026.

**How light things are after dark** [E, measured on 59 photographs of the city at night, ratios of light inside one
frame, median and middle half; the display values are what the picture should read, 0–255]. The render is tuned to
this table (`src/world/lamps/light.js`, `src/world/landmark/material.js`, `src/world/landmark/frontLight.js`,
`src/world/water/lampColumns.js`, `src/render/sky/skylight.js` (yards), `src/render/post.js`):

| relation | photographs | reads as |
|---|---|---|
| floodlit front : the ground before it | 4.9 (3.3–18) | walls 150–185, granite paving near them 35–60: **a lit palace lights its square**, the ground is never black |
| inside one floodlit wall, bright tenth : dark tenth | about 9 | bright over the belts and at the foot, dark reveals and folds; never one flat glow |
| lit marble statue, bright tenth : dark tenth | 9–11 | 110–150 in the middle, one side in shade; its pedestal at most 0.8 of it |
| dark bronze or red granite : the lit stone beside it | 0.19 (0.14–0.28) | a statue of bronze is a dark shape with bright edges on a rock or pedestal of 110–150; it never goes out against the sky |
| pool under a lamp : ground between two lamps | 2.3 (1.3–2.6) | asphalt 80–115 under a lamp, 40–50 between, 20–35 in the middle of a wide crossroad |
| lamp-lit ground, red : blue | 5 | warm; the eye keeps the colour of a lamp's pool |
| overcast sky : lamp-lit ground | 0.21 (0.07–0.41) | the sky (45–70, brownish) is darker than the lit road; the city lights the bases of the clouds, their tops stay dark |
| clear sky : floodlit front | 0.03 (0.02–0.07) | 5–15 |
| lit window : the unlit wall round it | 2.6–5.9 | panes 120–190, uneven; only a bulb itself is white |
| water, column of a lamp : dark water beside it | 18 (6–36) | black water (4–18) with one long broken warm column to each lamp and window, 3–20 % of the surface; no glow along the bank by itself |

At dusk the lamps come on at −2° but the sky still gives the street more light than they do: the paving reads 20–50 and
shows no pools yet. The lamps win from about −6° (`lampAdapt` in `src/render/sky/atmosphere.js`: a quarter of their light
at −2.5°, all of it at −7.5°; cloud brings the change forward); floodlit fronts show sooner, half at −2.5° [E].

### 10.4 The drawbridges

Schedule for the 2026 navigation season [S:MOST]. Clock times; a second pair means the bridge closes for traffic
in between. Bridges are not raised on the nights of public holidays (1–2 May, 9–10 May) and the schedule shifts
for city events [S:MOST].

| bridge (`BridgePiece.n`) | arm of the river | opens – closes | opens – closes |
|---|---|---|---|
| **Дворцовый** | Bolshaya Neva | 01:10 – 02:50 | 03:10 – 04:55 |
| Благовещенский | Bolshaya Neva | 01:25 – 02:45 | 03:10 – 05:00 |
| Троицкий | Neva | 01:20 – 04:50 | |
| Литейный | Neva | 01:40 – 04:45 | |
| Большеохтинский | Neva | 02:00 – 05:00 | |
| Александра Невского | Neva | 02:20 – 05:10 | |
| Биржевой | Malaya Neva | 02:00 – 04:55 | |
| Тучков | Malaya Neva | 02:00 – 02:55 | 03:35 – 04:55 |
| Сампсониевский, Гренадерский, Кантемировский | Bolshaya Nevka | 01:30 – 04:30, only on a request made two days ahead: treat as closed | |
| Володарский (outside the data rectangle) | Neva | 02:00 – 03:45 | 04:15 – 05:30 |

Season: 10 April to 30 November [S:MOST]. The dates are calendar dates at the hour of the opening, both included:
every bridge opens after midnight, so the first opening of the year is in the small hours of 10 April (01:10 at
Palace Bridge) and the last in the small hours of 30 November; nothing opens in the small hours of 1 December
(decision for the simulation: the source gives only the two dates, and the boats of §8.1 keep the same calendar
days). The holiday nights are named by the evening they begin on. From December to early April all bridges stay down.

Palace Bridge as a mechanism [S:WP-PA]: five spans, the middle one a double-leaf bascule with a clear opening of
56.6 m; each leaf weighs about 700 t and is balanced by a counterweight of about 1 400 t that swings down into
a pit in the pier, to 6 m below the water; the navigation opening is 22 m wide and 6.3 m high when closed and
30 m wide when open; six traffic lanes. The published sources I read give neither the raised angle nor the time.

Choreography for the simulation [E]:

| time relative to opening | what happens |
|---|---|
| −30 min | the embankments within 300 m fill (§6.5 "bridge watchers"); excursion ships gather in two ranks (§8.4); buskers play to the crowd |
| −10 min | the last buses have long gone; taxis race to get across; a queue starts at each bridgehead |
| −5 min | barriers come down at both ends, signals turn red, staff walk the span to clear it; the roadway lamps on the draw span stay lit |
| 0 | the two leaves part at the centre and rise together, smoothly, **about 4 min** to reach **about 70°** [E−]. Everything bolted to the leaves rises with them: lamp posts, railings, tram-less roadway, the lit lamps tilting to point across the river. The crowd cheers; boat horns answer |
| +4 min | the leaves stand; their undersides, a lattice of riveted steel girders, are floodlit (white, coloured on holidays); the gap is 56.6 m at deck level |
| +10 to +40 min | the cargo convoy comes through in line ahead at 10–12 km/h, one ship every 3–6 min (§8.1): red and green side lights, a white masthead light, a lit wheelhouse, a slow deep engine note; downstream and upstream convoys alternate |
| +30 min | half the crowd has left; the excursion ships disperse |
| closing | the leaves come down in 4 min; barriers lift; the queued cars surge across |

Each bridge follows the same pattern at its own time; Trinity Bridge has a single leaf at its **south (left-bank)
end, by Suvorov Square and the Palace Embankment** (fact-checked against the Trinity Bridge articles; it agrees
with `landmarks.md` §4.2 and `street.md` §8.3), Liteyny Bridge likewise has one leaf at the left bank, and
Bolsheokhtinsky and Alexander Nevsky lift their centre between their towers and piers [N for the types].

### 10.5 Windows [E]

Share of windows of **residential** floors that are lit, by clock hour, in the dark season (sunset before 19:00):

| hour | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 00 | 01 | 02–05 | 06 | 07 | 08 | 09 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lit % | 20 | 35 | 50 | 60 | 68 | 70 | 62 | 45 | 28 | 14 | 4 | 12 | 35 | 40 | 25 |

Rules:

- A window is lit only when the sun is below +3° **or** the sky is heavily overcast in November–January (then
  use half the table value all day). In the White Nights multiply by 0.5.
- Decide per window from a seed of building id + window index + `dayOfYear`; change the state of at most a few
  windows a minute so that the facade twinkles slowly.
- **Colours**: warm white `#FFD9A0` 55 %; neutral `#FFF1DC` 20 %; cold white `#E8F0FF` 10 % (kitchens, energy-saving
  lamps); tinted by curtains 10 % (orange `#FF9E4A`, red, green, pink); the blue flicker of a television 5 %
  (0.5–3 Hz random steps of brightness).
- **What is seen through them**: ceilings. Rooms in the old houses are 3.2–4.0 m high (architecture.md), so
  from the pavement one looks up at a plaster ceiling rose and a chandelier, a pendant lamp or a bare bulb, the
  top of a bookcase, a curtain rail. Net curtains in 60 %, heavy curtains half drawn in 30 %, plants on the sill
  in 25 %, a cat in 1 in 60 (§7.3).
- **Stair windows** (the vertical row over each front door and on every yard stair) are lit all night with a
  dim cold or yellowish lamp: one lit column per stair. In yards these columns and one lamp over the arch are
  often the only light.
- **Ground floors** on tier A/B are shops and cafes: lit as in §10.3. On tier C a third are flats with drawn
  blinds and bars.
- **Offices, museums, schools**: lit 08:00–19:00 in the dark season, then dark except a guard's window and a
  cleaner moving floor by floor until 21:00.
- **Empty and dark**: 8–12 % of the windows of any old house never light (unoccupied flats, storerooms). Keep
  them: a fully lit facade looks like a hotel.

### 10.6 The city at New Year

What the winters 2023/24 to 2025/26 looked like, from the city's newspapers and their photographs (sources at the end).
Built by `src/world/festive.js` from `src/cities/spb/festive.js`.

**Calendar**

| what | dates |
|---|---|
| lights on the streets | on by 1–2 December (2 December 2025 at 16:00 on Nevsky), taken down from 14–15 January [S:F251202][S:DP260115] |
| great tree on Palace Square | lit 20 December 2025, 21 December 2024; stands until 14–15 January [S:DP251220][S:F241221] |
| Christmas fair | 14 December 2024–9 January 2025; 13 December 2025–11 January 2026; 12 December 2026–10 January 2027, 12:00–21:00 [S:DP260115][S:TT26] |
| New Year night | show on the front of the Guards Corps headquarters from 21:00 to 03:00 (2024/25) [S:F241221]; the torches of the Rostral Columns burn from 23:55 to 00:20 [S:PB263]; fireworks: §10.3 |

**Who is out** [E: hours from the fair's, numbers tuned to "busy, one can still walk"; nobody counted heads]. Built by
`src/sim/people/feast.js`: sellers, queues of 3–8 at the hot food, people with a steaming cup at the tables, groups round the
great tree and pairs who photograph each other, children with sparklers after dark, Father Frost and Snegurochka in costumes
of no particular troupe (20 December–8 January, 12:00–21:00, the last night till 01:30), skaters, riders of the carousel, sliders
on the ice slide. Fullest from 16:00 to 21:00 in the last days of the year and round midnight on the 31st. In the last ten
seconds of the year the crowd at the tree counts aloud; then the chimes of the fortress strike twelve (§11.5).

**What hangs and stands where**

| place | what | source |
|---|---|---|
| Nevsky Prospekt | 114 light compositions on the lamp posts, 21 on cables across the street, 16.5 km of garlands; steady warm gold, no running colours. On a post: a "fountain" of gold rope light that hugs the shaft, two tiers of openwork leaves, small red and gold balls at the tips, one glossy red ball of about 1 m below the lamp heads, a red cord wound round the shaft. On a cable: three hanging "palms" with a ball on top and a twisted tail, upright rods between them, nets of small warm lamps in sagging swags; above the trolleybus wires, at the second and third storey. By day a dark wire frame with balls | [S:F251202][V]; which posts and spans [E]: the 111 twin lamps from the Admiralty to Vosstaniya Square carry a figure, cables stand 30–50 m apart in groups |
| Nevsky, Vosstaniya Square | live firs in tubs | [S:PB251], places [E] |
| Liteyny and Vladimirsky | Christmas stars over the street (2024/25) | [S:F241210], spacing [E] |
| Palace Square | live spruce of 30 m (28 m in another report), lower boughs 10 m across; 2024/25: 23 m. On the axis between the Column and the arch. About 14 slanting rounds of large warm-white lamps in swags, an open five-pointed star of white wire, toys in the manner of the 1950s and 60s (snowmen, nutcrackers, huts, balls, sweets, horses, flags), a low blue fence, small firs inside it, figures on podiums. The lamps burn by day too | [S:DP251220][V]; exact place, a programme of colours: not found; steady white as photographed |
| Palace Square, the side of the Guards Corps headquarters | «Рождественская горка», an ice slide 65 m long and 8 m high, slatted timber sides with stars, stars on wires between masts, a gate of fir twigs with the name (2024/25) | [S:F241214][S:F250110] |
| Манежная площадь | the fair's centre: brown chalets of horizontal boards under dark gables with a warm lit counter, tables to stand at, a large fir, a ceiling of strings of bulbs, a rink, a yellow gate «Рождественская ярмарка» | [S:F250109][V]; the plan [E] |
| Малая Садовая улица | a vault of white openwork arches over the whole street every 10–15 m, joined by dense strings of lamps, chalets on both sides, a tiered fountain of light 6–7 m high | [S:F250109][V] |
| Кленовая улица | a two-storey carousel under a red-and-white tent roof with gilded cresting | [S:F250109][V]; in the game it stands on the wide east pavement, where it blocks nobody [E] |
| Blue Bridge, St Isaac's Square | a "winter garden": firs with red and gold balls in white tubs, white trees of light, white arches of branches, "lotus" flowers of light on round podiums | [S:F241210B][V] |
| Alexander Garden | a twinkling sky «Млечный путь» over an alley, arches of falling stars | [S:DP260423], which alley [E] |
| Конногвардейский бульвар | tunnels of light with the monograms of Peter I and Catherine II | [S:DP260423], length [E] |
| Площадь Искусств | two tents of light and an LED "starry sky" | [S:DP260423], places [E] |
| the Spit of Vasilievsky Island | «Парад планет», glowing planets | [S:DP260423], sizes and places [E] |
| Малая Конюшенная / Большая Конюшенная | a labyrinth of light / arches and glowing balls on the trees | [S:DP260423][S:PB251] |
| Winter Canal | arches of light over the water | [S:PB251] |
| shop fronts | garlands of fir round the doors with red, gold and silver balls and small warm lamps (Караванная, Большая Конюшенная) | [S:F251230]; which fronts, and icicles of lamps under the belt course [E] |

In all more than 700 addresses and 14 000 elements in 2025/26 [S:DP260423]. The fair of 2025/26 had 136 stalls: 57 with
hot food, 34 with groceries, 45 with goods [S:DP260115]: glass and painted toys, wooden figures, candles, ceramics,
mittens and scarves, gingerbread, honey, jam, pastila, tea, pancakes, sausages, pretzels, trdelník, waffles, hot chocolate
and mulled wine without alcohol. Not found and so not built: decoration of its own for DLT, Gostiny Dvor and the Passage;
found but not built: the 200 light firs of the Alexander Nevsky Bridge, Sennaya Square, the rink of New Holland, the
children's train on Манежная.

**How bright** [E, by eye on the photographs]: a figure on a post reads as bright as the opal globes above it; a net or a
sky of small lamps is a dotted texture, never a white sheet; the snow and the paving under a vault are lit like under a
street lamp, not brighter; by day the unlit strings are thin dark wire with grey glass.

Sources, read 2026-12-26 (page unless noted): F251202 `fontanka.ru/2025/12/02/76151310` · F241210 and F241210B
`fontanka.ru/2024/12/10/74862881`, `…/74863247` · F241214 `fontanka.ru/2024/12/14/74881391` · F241221
`fontanka.ru/2024/12/21/74909603` · F250109 `fontanka.ru/2025/01/09/74967101` · F250110 Fontanka 10.01.2025 (the slide) ·
F251230 `fontanka.ru/2025/12/30/76201800` · DP251220 `dp.ru/a/2025/12/20/na-glavnoj-jolke-peterburga` · DP260115
`dp.ru/a/2026/01/15/rozhdestvenskaja-jarmarka-v-peterburge` · DP260423 `dp.ru/a/2026/04/23/peterburg-na-prazdnikah-pogruzilsja`
· PB251 Peterburg2.ru, notes 207721 and 210000 (winter 2025/26) · TT26 `travelto.ru` (summary) · [V] the photographs in
these reports, looked at, not shipped.

---

## 11. Sound

The sounds are recordings under CC0 or in the public domain where there are any (`docs/sounds.md`), and synthesised in
the browser (WebAudio) where there are none. People say real sentences: lines written for the game and spoken by speech
synthesis beforehand (`docs/sounds.md`, Voices). This section gives what is heard where, how loud each thing is against
the others, when the timed sounds happen, and a recipe for the synthesis of each source.

### 11.1 Structure

| layer | what | how many |
|---|---|---|
| **beds** | continuous, one per kind, cross-faded by where the listener is: far traffic, crowd murmur, water, wind, rain, night hum | 6, always running at some gain |
| **emitters** | attached to simulated objects: vehicles, trams, horses, birds, people, boats, buskers, drainpipes | the 24 loudest at the listener, re-chosen twice a second |
| **timed events** | the noon gun, the fortress chimes, church bells, bridge openings, fireworks | from the schedule in §11.5 |
| **the listener** | own footsteps, own wind when flying | 2 |

Levels below are dB(A) at the listener. Convert to gain with `gain = 10^((L − 75) / 20)`: **75 dB(A), the kerb of
Nevsky on a weekday, is gain 1.0**. A student noise survey of Petersburg streets reports an equivalent level of
75 dB(A) on a busy street against norms of 55 by day and 45 at night [S:ITMO]; everything else in §11 is [N]
(typical textbook levels) or [E].

### 11.2 What is heard where

Typical daytime levels of each bed and the reverberation preset (§11.4).

| place | total | traffic | voices | birds | water | wind | what stands out | space |
|---|---|---|---|---|---|---|---|---|
| Nevsky N1, at the kerb | 72–76 | 72 | 64 | 45 | — | 45 | trolleybus whine, bus engines, a siren every 15 min, barkers' megaphones at the bridges, buskers, crossing chirps, suitcase wheels on the granite slabs | wide street |
| tier B street | 68–73 | 70 | 55 | 45 | — | 45 | trams on Sadovaya (the loudest thing in the centre), motorbikes | street |
| tier C street | 55–62 | 50, plus single cars at 65 | 45 | 50 | — | 40 | sparrows in a bush, a delivery van idling, a door-entry beep, steps | narrow street |
| **courtyard** | 40–48 by day, 32–38 at night | 38, muffled | 40 | 45 | — | 30 | pigeons cooing on a ledge, an entry-phone beep and a heavy door, a radio or a piano from an open window, a bottle bank, a drip; every sound has an echo | yard well |
| arch passage | 55; 78 when a car comes through | | | | | 50 (draught) | your own steps, doubled | arch |
| Palace Square, centre | 55–60 | 50 | 56 | 45 | — | 50 | a busker at 30–100 m, hooves, the flap of the flags, a guide's voice, at noon the gun | square echo |
| Neva embankment, water side | 62–68 | 64 | 50 | 60 in bursts | 52 | 55 | gulls, wash against the granite, the roar of a hydrofoil, halyards tapping, bells and the fortress chimes across the water | open |
| canal embankment | 58–64 | 58 | 50 | 50 | 48 | 40 | an amplified guide's voice passing every 1–3 min, a boat diesel, wake slapping the walls, ducks | street, one side open |
| in a boat on a canal | 66 | 50 | 60 | 55 | 55 | 45 | the guide, the engine underfoot, the echo under each bridge | under-bridge |
| garden interior | 45–52 | 42 | 45 | 50 | 45 (fountain) | 45 (leaves) | gravel underfoot, tits and sparrows, a crow, children | dry |
| tier B street at 03:00 | 45–50 | one car a minute at 65 | — | — | — | 40 | a washing truck, a far siren, in June gulls | street |
| Palace Embankment at 01:00 in the White Nights | 65–70 | 55 | 66 | 55 | 50 | 50 | a crowd, guitars, boat horns, motorbikes on the embankment | open |
| flying 50 m above the roofs | 55–58 | one broad hum | — | gulls level with you | — | own wind | sirens, bells, tram squeal, the gun; no single voices | none |
| flying 300 m up | 45–48 | hum, no detail | — | — | — | own wind 60–75 by speed | | none |

### 11.3 Sources and how to make them

Building blocks: `noise(white|pink|brown)` is a looped 3 s generated buffer; `bp(f, Q)`, `lp(f)`, `hp(f)` are
`BiquadFilterNode`s; `saw`, `sine`, `square` are `OscillatorNode`s; an envelope is a `GainNode` driven by
`setTargetAtTime`; "grains" are short enveloped bursts scheduled at random times; nearby emitters go through a
`PannerNode`. Levels are at the stated distance. All [E] unless marked.

| source | level | recipe | pattern |
|---|---|---|---|
| **far traffic bed** | `45 + 10·log10(N)`, N = vehicles moving within 300 m, at most 72 | `noise(brown)` → `lp(250)`, plus `noise(pink)` → `bp(800, 0.5)` at −10 dB; a random gain drift of ±2 dB at 0.1 Hz | continuous; at night it becomes a 40 dB hum `lp(150)` that never quite stops |
| car passing | 68 at 7.5 m and 50 km/h; `+30·log10(v/50)` [N] | tyres: `noise(pink)` → `bp(900, 0.7)`; engine: `saw` at `30 + 1.2·v[km/h]` Hz → `lp(400)` at −8 dB. Wet road: add `noise(white)` → `hp(2000)` at +4 dB, a long hiss that outlasts the car | a swell of 2–4 s with Doppler |
| gas bus | 74–78 at 7.5 m | as car, engine an octave lower and +6 dB; stopping: brake hiss `noise(white)` → `hp(3000)`, 0.4 s; doors: a 0.3 s "pshh" and three sine beeps 880, 698, 587 Hz of 0.15 s | |
| **trolleybus** | 66–70 at 7.5 m | tyres as a car; the drive is two detuned `saw`s → `bp(f, 4)` whose pitch glides 400 → 1 200 Hz as it accelerates to 20 km/h, then fades; older vehicles instead give a click every 0.5 s while accelerating and a motor howl of 200–600 Hz proportional to speed | at stops a compressor thumps at 2 Hz for 5–8 s |
| trolley shoes on the wire | 45 at 10 m | a double metallic tick: two 15 ms bursts of `noise(white)` → `bp(4000, 8)`, 80 ms apart | one per span wire passed (every 25–35 m); the wire itself "sings" for 1–2 s before the vehicle arrives: a faint `sine` wandering between 2 and 4 kHz |
| **tram** | old cars 80–85, new 72–76 at 7.5 m [N] | rumble: `noise(brown)` → `lp(120)`, gain ∝ speed; roar: `noise(pink)` → `bp(900, 1)`; rail joints: for each bogie a double thump (`sine` 70 Hz, 60 ms, with a click) spaced `1.9 / v` seconds; curve squeal: `sine` 2.2–3.5 kHz wobbling ±3 % at 6 Hz, only on curves under 50 m radius | joints every 12.5 m on old track, none on rebuilt track; the squeal on the curve at each end of Sadovaya carries 300 m |
| tram bell | 80 at 10 m | two strikes 0.25 s apart: `sine` 1 400 + 2 100 Hz, decay 0.4 s, with a 5 ms noise click | on leaving a stop and whenever someone is on the track within 15 m |
| siren | 100–110 at 10 m [N]; audible to 700 m | `square` → `bp(1200, 1)`: wail 650 ↔ 1 500 Hz with a 4 s period; at junctions a yelp at 5 Hz and a 0.3 s blast of 300 Hz | one within earshot every 15–25 min by day |
| motorbike | 85–95 at 7.5 m | `saw` 80 → 250 Hz rising in 2 s, through a waveshaper | summer, mostly 22:00–03:00 along the Neva embankments, one burst per 10 min |
| car horn | 90 at 5 m | `square` 420 + 500 Hz, 0.2–0.5 s | rare (§3.4) |
| **footsteps** (listener and anyone within 8 m in a quiet place) | 45–55 | one grain per step, step rate = speed / 0.72 m: asphalt `noise` → `bp(700, 1)`, 40 ms; **granite slab** add a hard heel tick `bp(2200, 6)`, 15 ms; setts: as granite with random level; garden gravel: 120 ms crunch `bp(3500, 1)` of 8 micro-grains; timber deck of a pier or terrace: `sine` 180 Hz, 80 ms thump; dry snow below −5 °C: a squeak, `bp` sweeping 900 → 2 200 Hz in 150 ms; slush: `lp(600)` squelch; puddle: a splash | in yards, arches and on Palace Square at night the echo of the step is as loud as the step |
| crowd murmur bed | `48 + 10·log10(P)`, P = people within 20 m, at most 68 | recorded beds of a dozen, forty and a hundred and fifty people, cross-faded by P (`src/audio/murmur.js`). Stand-in while they are missing: 8 voices, each `noise(pink)` → `bp(F, 3)` with F jumping among 400, 700, 1 200, 2 300 Hz every 100–200 ms and a syllable envelope of 3–6 Hz | add a laugh (three rising chirps) every 20–60 s and a child's shout every 1–3 min |
| suitcase wheels | 60 at 5 m | `noise(white)` → `bp(1800, 2)` amplitude-modulated at `v / 0.6` Hz (slab joints) | near hotels, stations, metro |
| megaphone voice (barkers, boat guides, tour guides) | 65–72 at 30 m | recorded lines (`docs/sounds.md`, Voices) through the band of a loudspeaker, from the figure with the megaphone or from the boat (`src/audio/voices.js`). The recipe without them, not in use: speech-like `saw` at 110–180 Hz (or 190–260) with a wandering pitch → three `bp` formants (300–800, 900–2 300, 2 500 Hz) retuned every 80–180 ms, noise bursts for consonants → `bp(1500, 0.7)` band-limit 500–3 500 Hz → soft clip → an 80 ms echo. | phrases of 3–6 s with 1–3 s gaps; a passing boat's guide is heard for 20–40 s, clearest under and just after a bridge |
| busker: guitar | 65–75 at 10 m, 75–85 amplified | Karplus–Strong strings strummed with 15 ms between strings; loops Am–F–C–G, Am–Dm–G–C or Em–C–G–D at 90–120 beats per minute | with the crowd-murmur bed raised 6 dB when the audience exceeds 20: they sing along |
| busker: saxophone, violin, accordion, brass | 75–80 at 10 m | sax: `saw` → `lp(1800)` + breath noise, 5 Hz vibrato, phrases from a minor pentatonic scale; violin: `saw` → `bp(2500, 2)` with vibrato; accordion: two `square`s 12 cents apart, a waltz in 3/4; brass: four `saw` voices → `lp(1200)`, a slow chorale | §6.5 for places |
| **pigeon** | coo 45 at 5 m | `sine` gliding 330 → 300 Hz with a 12 Hz tremolo, a phrase "oo-ROO-oo" of 1.2 s | 3–6 phrases with gaps of 2–4 s from ledges; the signature sound of a courtyard |
| pigeon flock flushing | 60 at 5 m | 8–12 claps at 10 Hz (20 ms bursts `bp(2500, 2)`) then a whoosh, `noise` → `lp` sweeping 800 → 300 Hz over 1.5 s | on every flush (§7.1) |
| sparrows | 50 at 5 m | chirps: `sine` 4 000 → 3 000 Hz in 60 ms | 2–6 a second from one bush |
| **hooded crow** | 65–70 at 10 m | `saw` 600 → 520 Hz over 0.35 s → `bp(1800, 2)`, amplitude-modulated at 80 Hz for the rasp | 3–5 calls 0.45 s apart, every 1–3 min by day; a roost at winter dusk is 50–200 calls a second from one direction |
| jackdaw | 60 at 10 m | 80 ms `saw` chirp 1 500 → 1 100 Hz | in twos and threes round bell towers |
| **herring gull, long call** | 75–80 at 10 m: the loudest bird | 2–3 low notes (500 Hz, 0.3 s) then 8–14 notes at 2.5 a second, each a `saw` gliding 1 100 → 750 Hz in 0.25 s → `bp(1800, 3)` + `bp(2800, 3)`, slowing at the end; 5–7 s in all | by day one call within earshot every 20–40 s near water; **in June from 03:00 to 05:00 one every 5–10 s from the roofs** |
| black-headed gull | 65 at 10 m | a harsh 0.4 s "krreeah": `saw` 900 → 700 Hz multiplied by noise | in volleys from a flock behind a boat |
| swifts | 55 at 20 m | `sine` 5–7 kHz with a 40 Hz trill, 0.8 s, strong Doppler | 15 May–15 August, dawn and evening |
| mallard | 60 at 10 m | 5–8 quacks at 4 a second, falling in level: `saw` 400 Hz → `bp(1000, 2)` + `bp(2500, 2)` | every 1–3 min from a group; a splash on landing |
| dog | 80 at 5 m | 2–3 barks: 0.15 s bursts `saw` 500 Hz → `bp(900, 1)` | rare; loud in yards |
| **horse and carriage** | 65–70 at 7.5 m | each hoof strike = a 12 ms click `bp(2000, 4)` + a 25 ms knock `bp(600, 3)`; on setts brighter by 6 dB; walk: four evenly spaced strikes per 1.0 s stride; trot: two blurred pairs per 0.75 s stride; harness bells: random 30 ms `sine`s at 3–5 kHz on each step; iron tyres: `noise` → `bp(500, 1)` | a snort (0.5 s `noise` → `lp(700)` fluttering at 25 Hz) every 30–90 s |
| **water on granite** | 48–55 at the parapet | slaps: bursts of `noise` → `lp(1200)`, attack 30 ms, decay 250 ms, each followed by a faint 0.5 s trickle `hp(2000)`; 0.3–1 a second per 10 m of wall, scaled by wave height | a boat's wake arrives `d / (0.33·v)` seconds after it passes at distance d [N: wake angle] as 6–10 slaps swelling and dying over 12 s |
| Neva in wind | 55 | `noise(pink)` → `bp(700, 0.5)` with a 0.3 Hz swell | from 6 m/s |
| canal boat | engine 65 at 15 m | `saw` at 30–40 Hz → `lp(200)` + exhaust burble (noise gated at the firing rate) | horn: `square` 350 + 440 Hz for 2–3 s before blind bends |
| hydrofoil | 85 at 50 m, heard at 1 km | `noise(brown)` → `lp(300)` + `saw` 120 Hz; a rising whine as it lifts | every 30 min in season |
| cargo ship at night | 60 at 100 m | a 25–40 Hz throb, more felt than heard, and a slow wash; a horn of 150 Hz for 3 s | during bridge openings |
| ice on the Neva, April | 50 | creaks (`sine` sweeps 200 → 600 Hz, 0.5 s) and a granular hiss | during break-up |
| **bells** | a large bell 80–85 at 100 m; heard at 1 km over water | per stroke, partials at 0.5, 1, 1.2, 1.5, 2, 2.5, 3 and 4.2 × the nominal pitch with amplitudes 0.6, 1, 0.7, 0.5, 0.6, 0.3, 0.25, 0.15, each decaying with `T = T0·(f0/f)^0.7`, plus a 5 ms noise strike. Russian bells are not tuned to a scale: pick pitches freely. Big bell 110–160 Hz, T0 = 12–20 s; middle bells 250–500 Hz, 4–8 s; small bells 800–1 600 Hz, 1.5–3 s | Russian ringing is rhythm, not melody: §11.5 |
| wind bed | 40–65 | `noise(pink)` → `bp(400, 0.6)` with a slow random gain; gusts as 2–5 s swells; above 8 m/s add a faint whistle, `noise` → `bp(2200, 20)` with the centre wandering | flags: 5–10 Hz flaps; **halyards tapping on flagpoles and boat masts**: a metallic tick `bp(3000, 10)` at 1–3 Hz, the sound of a port |
| rain bed | `40 + 15·rain` | on asphalt: `noise(white)` → `hp(1500)`; on puddles add low "plop" grains; **on tin window sills and roofs** (the main sound of rain in a yard): grains `bp(3500, 4)`, 5 ms | drainpipes within 10 m: a rattle and gush, `noise` → `bp(600, 1)` modulated at 8–15 Hz, for 30–60 min after the rain |
| thunder | 90 | `noise(brown)` burst → `lp(200)`, rumbling 3–8 s | 3 s after the flash per km |
| snow shovel | 65 at 10 m | 0.6 s strokes of `noise` → `bp(2500, 2)` with a ringing `sine` 1 800 Hz, 0.7 strokes a second; the ice bar: a clank (900 Hz) and a thud | 06:00–09:00 on winter mornings, in every street and yard |
| snow cover | — | lowers all beds by 3–5 dB above 2 kHz and shortens every reverberation by 40 % [N] | the hush after a snowfall is itself a sound |
| crossing signal | 55 at 5 m | 30 ms chirps of 2 500 Hz, 3 a second while green, 6 a second in the last 5 s | at signalled crossings (street.md §10.8) |
| entry-phone and door | 55 at 3 m | two-tone beep 1 000 / 1 300 Hz for 1 s, a magnetic clunk, a heavy door closing 4 s later | each time someone enters a stair in a yard |
| metro doors | 65 at 5 m | a thump and rattle of a heavy swing door, 1–2 a second in a pulse | §4.7 |
| bridge opening | hum 60 at 100 m | a warning buzzer at 2 Hz for 30 s; then a low hum and creak (60–200 Hz) for the 4 min of the rise; a cheer (crowd bed +10 dB for 10 s, whistles) | §10.4 |
| fireworks | 95 at 500 m | a 60 Hz thump, 2–3 s later a crack (`noise` → `hp(500)`, 0.3 s) and crackle; echoes return from the embankment fronts after 0.8–2 s | §10.3 |

### 11.4 Space: distance, walls, echo [N for the physics, E for the presets]

- **Distance.** A point source falls 6 dB per doubling of distance; a stream of traffic falls 3 dB per doubling
  out to 300 m. High frequencies die first: apply `lp(20000 / (1 + d / 60))` Hz to any emitter at distance d m.
- **Walls.** A source round one corner: −10 dB and `lp(1500)`. A source on the far side of a block (traffic
  heard in a yard): −20 to −25 dB and `lp(400)`. **This drop is the most Petersburg thing in the mix**: walking
  through an arch must feel like closing a door on the street.
- **Over water.** Sound carries: bells, chimes, music and boat loudspeakers cross the Neva (400–600 m) almost
  unweakened on a calm evening; give sources heard across water +6 dB.

| preset | reverberation time, s | character |
|---|---|---|
| wide street (Nevsky, 25–60 m wide [S:WP-NEV]) | 0.7 | diffuse |
| street 12–20 m wide between 20 m walls | 0.9–1.3 | a flutter between the two walls on sharp sounds |
| **yard well**, 10 × 15 m between 20 m walls | 1.5–2.2 | strong flutter echo, 6–10 repeats 60–90 ms apart; a cough or a pigeon's clap rings |
| arch passage, 3 × 15 m | 0.8 | a boom at 100–150 Hz; steps doubled |
| Arch of the General Staff | 2.5 | a stone tunnel: why musicians stand there |
| Palace Square | none, but one clear echo 0.7–1.4 s after any sharp sound | the concave front of the General Staff throws it back towards the Column |
| under a canal bridge | 0.6 | bright and close; the guide's voice and the engine double |
| garden | 0 | dry |
| snow on the ground | all of the above × 0.6 | |

### 11.5 Sounds on a schedule

**The noon gun** [S:NS]: one blank shot every day at exactly 12:00 from one of two 122 mm D-30 howitzers (made in
1975 and 1979; the second is the reserve) on the Naryshkin Bastion of the Peter and Paul Fortress (59.9488° N,
30.3170° E [N]), served by a crew of two. The first shot was fired on 18 February 1865 from the yard of the
Admiralty; the gun moved to the fortress in the autumn of 1872; the shot was abolished in July 1934 and revived
on 23 June 1957. While the Naryshkin Bastion is under restoration the shot is fired from the Gosudarev Bastion,
the next one to the east (about 270 m [E−]; all delays below change by less than a second), and is due back in
2026–27 [S:DPNS]. On the first day of navigation the noon shot is also the signal that opens the season
[S:DPNS].

| property | value |
|---|---|
| sight | an orange flash of 0.1 s; a white-grey smoke ball growing to 6–10 m and drifting off in 5–8 s; flags and coats of the onlookers on the bastion jerk [E] |
| sound at the source | a crack with a deep thump: `noise(white)` with a 2 ms attack → `lp` sweeping 4 000 → 150 Hz in 0.6 s, plus `sine` 55 Hz decaying in 0.8 s [E] |
| level | 110 at 100 m; 90 at 1 km across the water; 80 at 2.5 km on open lines of sight; 65–70 inside streets, where it arrives as a thump with `lp(400)` and no crack [E] |
| echo | 3–5 returns from the embankment fronts over 0.4–1.5 s and a 3–4 s rumble rolling down the river [E] |
| delay after the flash, at 340 m/s [C] | Trinity Bridge 1.7 s; the Strelka 2.6; Palace Bridge 2.9; Palace Square 3.2; the Summer Garden 3.3; Kazan Cathedral 4.9; St Isaac's 5.1; Anichkov Bridge 6.7; Sennaya Square 7.2; the Mariinsky 8.3; площадь Восстания 9.2; Smolny 12.8 |
| consequences | birds take off (§7.1); 1 pedestrian in 5 within 1.5 km turns the head towards the fortress for 2 s; car alarms on the Petrograd side [E] |

**The chimes of the Peter and Paul Cathedral** [S:PPC]: the bell tower (122.5 m to the top of the spire) holds
103 bells, 31 of them a Dutch carillon of 1757. The clock strikes the quarters and the hours, plays the hymn
«Коль славен наш Господь в Сионе» every hour, and plays «Боже, Царя храни» at noon (one account) or every six
hours (another).

| moment | what sounds [structure S:PPC; pitches and timings E−] |
|---|---|
| :15, :30, :45 | one, two, three four-note phrases on four bells (about 620, 520, 465, 390 Hz), 0.6 s a note |
| :00 | four phrases, then the hour count on a deeper bell (about 250 Hz), one stroke every 2.2 s, then the hymn on the small bells, 45–60 s |
| 12:00 and 18:00 (and 00:00, 06:00 if the six-hour version is used) | the second melody after the hymn. At 12:00 the gun fires first |
| range | clear inside the fortress and on Trinity Bridge; audible on Palace Embankment and the Strelka (0.9–1.0 km over water) when traffic is light: evenings, nights, Sundays |

I did not transcribe either melody. Both are old public-domain compositions (Bortnyansky; Lvov, 1833) [N]; take the
notes from a score rather than inventing them. Until then play the quarter phrases and the hour count only.

**Church bells** [E]: ring from the bell towers of working churches (use those that fall inside the data rectangle): Kazan Cathedral,
St Isaac's (on great feasts), the separate four-tier bell tower of the Nikolsky Naval Cathedral by the Kryukov
Canal, Trinity (Izmailovsky), Vladimirsky, Transfiguration, Prince Vladimir, St Andrew's, Smolny, the Lavra.

| ringing | how | when |
|---|---|---|
| благовест (call to service) | the big bell alone: three slow strokes each left to die for 8–10 s, then one stroke every 2.5–3 s for 2–4 min | 15 min before services: daily about 09:45 and 17:45 at cathedrals |
| трезвон (festive peal) | all bells in a dance rhythm: the big bell on every beat (every 2 s), middle bells alternating on the half beats, the small bells rolling 6–8 notes a second in threes; three bursts of 40–60 s with pauses of 5–10 s | Saturday 17:45–18:00; Sunday 09:40–10:00 and at the end of the liturgy about 12:00; feast days |
| Easter | трезвон from every church at once | the night of Easter Sunday from 23:50 for half an hour, and through the following week at any hour |

**Other timed sounds**: tram and trolleybus depots wake at 05:15; snow shovels from 06:00 in winter; the gull
chorus 03:00–05:00 in June; boat horns 00:45–01:30 in the navigation season; washing trucks 23:00–07:00;
fireworks as in §10.3.

---

## 12. The calendar of special days [E unless marked]

Optional states for a "date" setting; each changes populations, lights and sounds.

| date | what the city looks like |
|---|---|
| 1–8 January | a 25 m lit tree and a market on Palace Square (the 2022–23 market ran 13 December–23 January [S:DP23]); tourist factor 0.9; fireworks after midnight on the 1st; carriages and sleighs; garlands over Nevsky |
| 27 January | flames on the Rostral Columns, thirty volleys of twelve guns and fireworks at the fortress at 21:00 (§10.3) |
| Easter night (April or early May) | bells from every church at midnight (§11.5) |
| 10 April | navigation opens with the noon shot [S:DPNS][S:MOST]; trial bridge openings |
| 9 May | parade on Palace Square in the morning: Nevsky closed to traffic and full of people; fireworks at 22:00; bridges stay down on the nights of 1–2 and 9–10 May [S:MOST] |
| 27 May, City Day | concerts on squares, coloured light on the bridges [S:LGT] |
| 12 June | the Neva bridges lit in white, blue and red; flames on the Rostral Columns [S:LGT] |
| **one night in the last week of June: «Алые паруса»** (24–28 June in 2022–2025 [N]) | a two-masted brig under scarlet sails passes along the Neva between Trinity and Palace bridges at about 00:40 [E−] to music and fireworks; a stage on Palace Square; about a million people on the embankments [N]; bridge and lighting schedules change and rental scooters are switched off in the centre [S:LGT][S:MOST][S:KICK] |
| the week before the last Sunday of July: Navy Day | warships anchored along the Neva (§8.5), a parade on the water, sailors everywhere, fireworks |
| 1 September | children in white shirts with flowers, at 08:30 |
| 1 December–15 January | New Year lights (§10.6); the fair 12 December–10 January, 12:00–21:00 |

---

## 13. Budgets, draw distances and spawn rules [E]

Recommended defaults for the "high" preset. Every population has a density setting (multiplier on this
document's real numbers) and a draw-distance setting, as `CLAUDE.md` requires.

| population | simulated within | drawn in full within | drawn cheaply to | density default | hard cap |
|---|---|---|---|---|---|
| pedestrians | 250 m | 60 m: animated instanced figures | 250 m: two-pose impostors; from the air above 80 m: dots on squares and pavements to 600 m | 0.8 | 1200, thinned towards the rim when the street holds more |
| moving cars | 500 m | 150 m | 500 m as boxes; at night headlight and tail-light sprites to 1 500 m along straight streets and embankments | 0.8 | 250 |
| buses, trolleybuses, trams | 1 000 m along their routes (so that headways are right when they arrive) | 300 m | 800 m | 1.0 | 40 |
| carriages | 600 m | 150 m | 400 m | 1.0 | 8 |
| birds on the ground and on perches | 150 m | 60 m | 150 m | 0.7 | 600 |
| flocks in the air, gulls | 800 m | — | particles to 600 m (pigeons), 800 m (gulls) | 0.7 | 300 |
| rats, cats | 60 m | 40 m | 60 m | 1.0 | 12 + 10 |
| boats under way | 1 500 m on the Neva, 500 m on canals | 300 m | 1 500 m, with wakes | 1.0 | 60 |
| moored ships, raised bridge leaves | always | 500 m | 3 000 m | — | — |
| rain and snow | a box of 25 m around the camera, 8 000–20 000 particles | | far rain as a fog term | 1.0 | |
| lit windows | shader, no geometry | | all visible facades | — | — |
| sound emitters | 150 m (sirens, bells, gun: unlimited) | 24 voices | beds | — | 32 nodes playing |

Spawn rules common to all walking and driving populations:

1. **Never pop in view.** Create agents beyond the cheap-draw distance, behind the camera, or from a hiding
   place: a doorway on a `STREET` wall edge, an arch (`tn` ways), a `subway` prop, a stopped bus, a parked car, a
   tile edge on a way.
2. **Keep the target count per stretch** (this document's density × the setting × the stretch length) by
   spawning and retiring at the hiding places, not by teleporting.
3. **Fall off with distance from the anchors**: around a `subway` prop, a tier A street or a landmark, density
   decays to the background of the tier over 150 m.
4. **Cluster.** A third of standing people stand at something: a railing with a view, a busker, a shop window,
   a stop, a statue, a doorway. Random uniform scatter on a square looks like a crowd simulation; real squares
   have empty areas and knots.
5. **Pair every anchor with its sound** (§11.3): a busker without an audible guitar, a boat without a guide's
   voice or a tram without a bell reads as a mannequin.
6. **From the air** (above 80 m) replace individuals with statistics: dots for people, boxes for cars. What
   must stay individual from above: boats and their wakes, trams and trolleybuses with their poles, flocks of
   birds below the camera, the raised bridge, the crowd on Palace Embankment.

---

## 14. The most common mistakes

1. **A high sun.** Lighting the city as if at 45° north. In winter the sun must scrape the roofs; in June at
   midnight the sky must not be black.
2. **Treating `env.night = 1` as darkness in June** (§9.2).
3. **A black winter night sky.** Under cloud it is orange-brown.
4. **Uniform crowds.** The same density on Nevsky and in the next lane. The ratio is 20 : 1 (§6.2).
5. **Colourful cars.** Three quarters are white, grey or black, and in winter all are dirty.
6. **Trams on Nevsky, trolleybuses without poles, buses in any colour but turquoise.**
7. **Yellow minibuses.** Gone since 2022.
8. **Carriages trotting down Nevsky.** They work the squares and the quiet streets west of them.
9. **Boats too tall for the bridges,** or boats on the canals at night or in winter.
10. **Excursion boats without a guide's amplified voice.** The loudspeaker is half of the canal soundscape.
11. **Bridges opening in winter** or at the wrong hour; cargo ships on the Neva with the bridges down.
12. **Seagull cries as a generic "harbour" loop** at constant level. They come in long calls from particular
    roofs, rarely by day and constantly at a June dawn.
13. **Melodic church bells.** Russian ringing is rhythmic, on untuned bells.
14. **No acoustic difference between street and courtyard.**
15. **Summer clothes all summer.** The normal summer day is 15–22 °C, and two thirds of the people wear a thin
    jacket (§6.4).
16. **Bright crowds.** Residents wear black, grey and navy; colour comes from tourists and children.
17. **Pigeons that ignore the player,** or scatter at 10 m. They walk aside at 2–3 m and take off only at
    1–2.5 m (§7.1).
18. **Rats in the open by day.** They follow walls, at dusk, near water and bins.
19. **Every window lit.** A tenth never light, and at 3 a.m. only the stair windows glow.
20. **Dry ground.** For half the year the asphalt is wet and reflecting.

---

## 15. Sources

### 15.1 Publications read on 2026-12-14 — [S:key]

"page" = I fetched the page and extracted facts from it. "summary" = I saw only the search engine's summary of
it; the fact is probably right but I did not read the original.

| key | source | how | what it gave |
|---|---|---|---|
| CL | Russian Wikipedia, «Климат Санкт-Петербурга» | page | monthly temperature, precipitation, snow depth, water temperature; days with precipitation; 1 300 hours of precipitation; fog 32 days; cloud 7.3 tenths, 30 clear and 75 sunny days; wind 2.2 m/s and directions; snow cover dates; white-night dates; day lengths; flood thresholds |
| CL2 | Delovoy Peterburg, 23.05.2022 (`dp.ru/a/2022/05/23/Pogoda_blagodat`) | summary | about 180 overcast days a year |
| WN | Russian Wikipedia, «Белые ночи» | page | definitions; 11 June–2 July; 25–26 May to 16–17 July; 6°38′ at the solstice midnight; 1 h 44 min of nautical twilight |
| MOST | `peterburg2.ru/mostspb.html` (2026 schedule) | page | all bridge times in §10.4; navigation 10 April–30 November on the Neva, 20 April–15 November on the small rivers; holiday nights; request-only bridges |
| WP-PA | Russian Wikipedia, «Дворцовый мост» | page | spans, 56.6 m opening, 700 t leaves, 1 400 t counterweights, 22 × 6.3 m navigation clearance, 30 m open, six lanes |
| NS | Russian Wikipedia, «Полуденный выстрел» | page | D-30 howitzers of 1975 and 1979, Naryshkin Bastion, noon, crew, history |
| DPNS | Delovoy Peterburg 05.12.2025, 16.03.2025, 17.04.2024; news.mail.ru 2025 | summary | temporary move of the shot to the Gosudarev Bastion, return in 2026–27; the shot opening navigation |
| PPC | Russian Wikipedia, «Петропавловский собор» | page | 122.5 m; 103 bells, 31 in the carillon of 1757; quarter chimes since 1947; the two melodies and the two versions of their timing |
| TJC | T—J, car colour statistics (`t-j.ru/car-colors-stat/`) | page | fleet colour shares 2026, shares by year of build and by make |
| TAXI | Sobaka.ru, Parlamentskaya Gazeta, Delovoy Peterburg 11.02.2025 | summary | white taxis with a yellow stripe from 1 September 2023; 62 000 registered taxis; half compliant |
| DPTX | Delovoy Peterburg 14.07.2025 | summary | taxi makes |
| WB-BUS | Russian Wikipedia, «Санкт-Петербургский автобус» | page | turquoise ("лазурный") livery, 2022 reform and the end of commercial minibuses, gas fleet, models, 388 city routes, end of night buses, schedule speeds |
| DP20 | Delovoy Peterburg 19.03.2020, «Голубой вагон» | page | the bus colour and its link to the city logo; blue electric buses |
| F19 | Fontanka 19.08.2019 | summary | the 2019 public vote; azure as a Zenit colour |
| WP-TB | Russian Wikipedia, «Санкт-Петербургский троллейбус» | page | fleet by model, central streets with lines, routes 5, 11, 12, 15, 17, 33, 90 |
| FL | Fontanka long read on the trolleybus, 2026 (`fontanka.ru/longreads/76714690/`) | page | "blue and blue-white" vehicles; 48 lines, over 800 vehicles, 43 articulated; battery running: 18 lines, 190 km, 7.5–30 km range; 3 million rides a week |
| WP-TM | Russian Wikipedia, «Петербургский трамвай» | page | 45 routes, fleet by model (May 2026), gauge, 550 V, wire height 5.8 m, tram streets in the centre, route terminals |
| AC-TM | the same article in an older mirror (`dic.academic.ru`) | summary | five colours of route lamps, repeats, revival since 2006 |
| F13 | Fontanka 13.11.2013 | page | trams described as red and white; plans of the time |
| KG22 | KudaGo, vote on the retro tram livery | page | 32 000 voters; deep green 12 000, cherry and scarlet 10 000 each; 1950s styling |
| RET | Delovoy Peterburg 18.10.2023 and 24.11.2023, Fontanka 24.11.2023, Parlamentskaya Gazeta | summary | 42 «Достоевский» and 12 «Довлатов» ordered; green-beige livery; "turquoise like the ЛМ-57"; routes 3, 6, 16, 40 |
| WP-931, WP-431, WP-VMZ, WP-LIAZ | Russian Wikipedia: «71-931М», «71-431Р», «ВМЗ-5298.01», «ЛиАЗ-5292» | page | dimensions, doors, speeds as marked in §4.2 |
| NEV | Peterburg2.ru news of route changes on Nevsky, 2025; Delovoy Peterburg 30.12.2021 | summary | trolleybuses 1, 7, 10, 11, 17, 22 and buses 2, 3, 7, 10, 22, 24, 27, 181, 191 affected by closures of Nevsky |
| WP-NEV | Russian Wikipedia, «Невский проспект» | page | 4.5 km long, 25–60 m wide |
| CAR23 | Fontanka 01.02.2023 (`fontanka.ru/2023/02/01/72021236`) | page | the carriage operator, 17 horses, about 100 carriages, turnouts 6–8 m long, horses 1.65 m, the 1999 route order, Palace Square as a stand, the 2023 exclusion, wheel chocks |
| DP23 | Delovoy Peterburg 01.02.2023, 14.02.2023 | summary | Palace Square closed to carriages; Christmas market 13 December 2022–23 January 2023 |
| P24 | `petersburg24.ru`, carriage excursion | page | 18 000 ₽ an hour, the route, "anywhere in the centre except Nevsky" |
| TRIP | Tripster listing | summary | 25 000 ₽ for 1–4 people, one horse |
| RRG | Retail.ru 22.10.2012 and later retail-market notes citing the consultancy RRG | page + summary | 40 000–55 000 a day on Nevsky; 39 500 at Nevsky 32–34; 12 800 → 29 500 at Nevsky 11 after the metro opened; 14 500 on Малая Садовая; 2 500 an hour on Nevsky, 700–750 on Большой проспект П.С.; 595 000 a day through the Nevsky metro stations |
| F25P | Fontanka 18.06.2025 | page | 15 pedestrian streets in the city; partial limits on улица Рубинштейна since 2020 |
| TUR | Tourdom, Fontanka 25.12.2025, Peterburg2.ru | summary | 12.5 (12.4) million visitors in 2025; 433 000 from the CIS, 341 000 from other countries |
| PTV | Piter.TV via news.mail.ru, 13.12.2025 | page | permits for street musicians, about 2 000 applications, amplifier rule, "shadow" concerts |
| F24R | Fontanka 11.01.2024, 02.10.2017, 31.05.2019 | summary | costumed Peter and Catherine: places and prices; doves for photographs |
| DP25S | Delovoy Peterburg 21.01.2025 (`dp.ru/a/2025/01/21/v-peterburge-nachali-snosit`) and 07.02.2025; Peterburg2.ru news 169050, 169078 | page | the souvenir rows at the Church of the Saviour pulled down from 21.01.2025; the carts at the Catholic church on Nevsky off the list of trading places, the artists stay |
| IYP | In Your Pocket, "Souvenirs Fair" (наб. канала Грибоедова 2) | page | what the fair behind the church sold, open 09:00–22:00 |
| SP8C | Sputnik8, ticket page of the Church of the Saviour | summary | open 10:30–18:00, last entry 17:30, closed on Wednesdays |
| FUK | C. A. Fukuchi, R. K. Fukuchi, M. Duarte, "A public dataset of overground and treadmill walking kinematics and kinetics in healthy individuals", PeerJ 6:e4640 (2018), doi 10.7717/peerj.4640, CC BY 4.0; its table `WBDSinfo.csv` (figshare), read on 2026-12-27 | data file; the means are computed by me from it | the speed walkers choose over ground, slow and fast, by age group; leg length to height |
| THO | D. M. Thompson, "Kinematics of human gait", course page of the University of Oklahoma Health Sciences Center, read on 2026-12-27 | page | rise and fall of the centre of gravity about 5 cm, sway about 6 cm; the six determinants of gait |
| KICK | Fontanka and Delovoy Peterburg, March–April 2026 | summary | scooter fleets of 17 000, 13 500 and 12 000; season from March; parking ban in the centre; switch-off on event days |
| DPB | Delovoy Peterburg 10–13.06.2022 (`dp.ru/a/2022/06/10/Ih_mnogo_i_u_nih_est_kril`) | page | 260 bird species; crows 300 000–350 000; pigeons 300 000–500 000; rats 400 000; 10 000 wintering mallards; tufted duck and coot now common; a mandarin duck in 2022; crows on gilded domes |
| F25B | Fontanka 01.12.2025 | page | fouled monuments and where; pigeons nest in attics; who feeds them; 10 300 ducks counted; herring gulls as newcomers |
| GULL | Fontanka 15.09.2022 and 14.12.2023; vfokuse.mail.ru | summary | herring gulls nesting on flat roofs; common and herring gulls over the centre; gulls roosting on the Neva; crow roosts of over a thousand |
| RAT | Delovoy Peterburg 20.04.2022; Fontanka 13.04.2022 and 10.08.2022; Peterburg2.ru | summary | rats in 19 % of houses; twice-yearly poisoning; brown rat displaced black rat; swimming; a colony at Kazan Cathedral |
| HC | Russian Wikipedia, «Эрмитажные коты» | page | limit of 50, cellars of nearly 20 km, not in the halls, outdoors in summer |
| DP25 | Delovoy Peterburg 25.07.2025 | page | over 600 vessels in 2024, over 400 small craft; fleets by type and age; 29 hydrofoils; over 300 landings, 121 rented |
| DP26 | Delovoy Peterburg 16.04.2026 | page | 678 vessels, 5.2 million passengers; night ban on small craft and its boundary; definition of a small craft; the low single-deck «Фонтанка» type |
| F24B | Fontanka 30.04.2024 | page | routes, piers, departure times and durations in §8.2 |
| WP-MET | Russian Wikipedia, «Метеор (тип судов на подводных крыльях)» | page | all hydrofoil dimensions and speeds |
| SP8 | Sputnik8 pages on the hydrofoil piers and on two named boats | summary | piers, 30 min interval, season; a canal boat 18 m long and 2.47 m high; a banquet ship 35 × 9 m |
| F26B | Fontanka 08.06.2026 | summary | a boat striking Ново-Конюшенный мост |
| F21N | Fontanka 18.02.2021; Delovoy Peterburg 04.12.2025 | summary | why the Neva often does not freeze; freeze-up at the start of December 2025 and the ban on going onto the ice |
| DS | Afisha, KudaGo and Tripster listings of the double-decker tour | summary | 14 stops; intervals by season; hours |
| HAB | Habr, article on the city's architectural lighting (`habr.com/ru/post/444062`) | summary | 3 000–4 000 K |
| LGT | Delovoy Peterburg and Fontanka, lighting news 2024–2026 | summary | Nikolsky Cathedral: 100 LED luminaires; holiday colours on Palace, Trinity and Betancourt bridges; flames on the Rostral Columns on 12 June 2026; special schedules for «Алые паруса» |
| ITMO | a student noise survey published by ITMO University | summary | 75 dB(A) equivalent level on a busy street; norms 55 and 45 dB(A) |

Sibling documents used as sources: `docs/style/street.md` (overhead wires, stops, tram track, lamp colours,
palette, the 400 000 luminaires, Palace Square area and paving) and `docs/style/architecture.md` (storey heights,
courtyards).

Textbooks of gait quoted from memory in §6.6, all [N], none re-read: J. Perry, J. M. Burnfield, *Gait Analysis: Normal and
Pathological Function*, 2nd ed., 2010 (phases of the cycle, joint angles, the arm); D. A. Winter, *The Biomechanics and
Motor Control of Human Gait: Normal, Elderly and Pathological*, 2nd ed., 1991 (cadence and stride by pace);
J. B. Saunders, V. T. Inman, H. D. Eberhart, "The major determinants in normal and pathological gait", J. Bone Joint Surg.
35-A (1953) (turn and list of the pelvis, the knee under load); M. S. Orendurff et al., "The effect of walking speed on
center of mass displacement", J. Rehabil. Res. Dev. 41 (2004) (rise and sway by pace).

### 15.2 Computed — [C]

Solar positions (NOAA formulas), bearings and distances between landmark coordinates of `cities/spb/city.json`
(flat-earth approximation, exact to 1 % at these distances), sound delays at 340 m/s. The throw-away scripts
are not in the repository; any solar calculator reproduces the tables.

### 15.3 What I could not find or verify

- **Exact livery colours and layouts** of buses, trolleybuses and trams. The names of the colours are sourced;
  every hex value and every "which part is which colour" is my estimate. One photograph of each would settle it.
- **Dimensions** of most trolleybus and bus models, of the two-section retro tram and of the canal boat types
  (one measured boat only).
- **The table of tram route-lamp colours.**
- **The real list of routes on each central street.** The Nevsky sets are assembled from disruption notices and
  memory; the tram and trolleybus rows from Wikipedia's route tables as summarised by a reader model.
- **Operating speeds and headways** of surface transport: no published figure found; all estimates.
- **Current carriage stands and rules.** Sources describe a dispute, not a settled regime; stand positions and
  counts are my estimates of the long-standing practice.
- **Pedestrian counts** newer than 2012, by hour or by season. The density table is an estimate anchored on a
  few daily totals.
- **Bird numbers by species** for the centre, and any gull census.
- **Bridge raising angle and duration; clearances of the canal bridges; the legal speed limit on the canals.**
- **Which buildings are floodlit, until what hour, at what colour temperature.** One general figure (3 000–4 000 K)
  is sourced; the per-building table is from memory.
- **Measured sound levels** for specific places in the centre.
- **The two melodies of the fortress chimes** (not transcribed) and the pitches of its bells.
- **Ice dates of the Neva** as long-term averages.
