# Sounds: recordings, sources, licences

The city sounds from three layers:

1. **Recordings** (`public/data/sounds/`, this document): real gulls, trams, steps, rain, bells, street music.
2. **Voices** (`public/data/sounds/voices/`, `public/data/<city>/voices/`): people who say something one can understand,
   laughter, coughs, the babble of a crowd. See [Voices](#voices).
3. **Synthesis** (`src/audio/library.js` and `src/audio/recipes/`): what has no recording (the wires of the trolleybus,
   the open air, the noon gun, the chimes of the Peter and Paul tower), and the stand-in while a file is on its way or
   when it is missing.

Levels, places and hours of every sound are those of [style/life.md](style/life.md) §11; this document only says where the
sound itself comes from.

## Rules

- Only recordings under **CC0 1.0** or in the **public domain**. No CC BY, no NC, no "royalty free" of another kind.
- The licence is that of the single recording as its own page or metadata states it, never that of a collection.
- No recorded conversation of strangers that can be followed (what one understands was written for the game and
  synthesised): beds with people in them were run through a speech recogniser, and
  stretches with intelligible words were not used.
- Music: public-domain works in recordings that are CC0 or in the public domain, or the uploader's own playing.
- Raw downloads are untrusted data, kept in `.cache/sounds/` (git-ignored), checked against the sha256 in
  `scripts/sounds/sources.json`, and never committed.

## How a file is made

```
.venv/bin/python -I scripts/pack-sounds.py                 # everything (about 4 minutes; downloads what is missing)
.venv/bin/python -I scripts/pack-sounds.py --only=crow,dog # these files, the rest of the index is kept
.venv/bin/python -I scripts/pack-sounds.py --docs          # rewrite the two tables below
```

`scripts/sounds/cuts.py` lists every file: the sources, the cut points in seconds, filters, fades. The script needs numpy
and an ffmpeg with libmp3lame. For every file it

- cuts the variants out, takes the rumble below and the hiss above away, and a steady noise with a spectral gate;
- joins the ends of a loop by a cross-fade at the point where both sides are most alike (`match`), or weaves a short
  recording into a longer bed (`weave`); it stops with an error when the seam shows (level or spectrum jumps by more than 6 dB);
- brings one-shots to a loudest 125 ms of −17 dBFS(A) (steps −24), loops to −14 dBFS(A) on average with an unweighted
  ceiling of −11: the level convention of `src/audio/engine.js`, 75 dB(A) = gain 1. The file itself is stored as loud as
  it can be (peak −1.6 dBFS) and `gain` in the index takes it back;
- writes one MP3, 32 kHz mono, 32 to 48 kbit/s, with all variants separated by silence, and `index.json`. MP3 because
  `decodeAudioData` reads it in Chrome, Firefox and every Safari. A decoder may add a few hundredths of a second at the
  start (browsers differ), so loops go on periodically for 0.15 s on both sides of their cut: the delay moves the loop and
  opens no gap.

Beds without a tone of their own (wind, leaves, traffic, water, engines, old records) are packed at 32 kbit/s, animals,
engines at idle, rain and doors at 40, the rest at 48. Against 48 the third-octave bands of a bed move by 0.6 to 3 dB
(measured; no person has compared them by ear yet). It made room for the voices of the New Year.

The limit is 9 MB for the recordings (15 MB with the voices); the script and `tests/audio.samples.test.js` check it.

## In the game

- `src/audio/samples.js`, `SampleBank`: loads the index at the start and the files **after the first picture**, when a
  sound first needs one, the loudest first, two at a time. It keeps 60 MB of decoded sound (90 MB at most, while that much sounds at
  once) and forgets what was not heard for the longest time.
- `src/audio/recordings.js`, `RECORDED`: which file stands behind which sound name. Callers do not change: `gull.call` is a
  recording when there is one. Engines, trams, wind and leaves map their speed to the rate, level and cross-fade of loops.
- `src/audio/engine.js`, kind `sample`: picks a variant (none of the half heard last), changes rate and level a little,
  and then goes the same way as every other sound: distance, walls, reverberation, limit of voices, volume of its group.
- `src/audio/voices.js`, `lines.js`, `murmur.js`: who says what, when and from where, and the crowd behind it. See below.
- `src/audio/engine.js`, `BALANCE` and `duck`: the groups against each other. The levels of the sounds are those of life.md;
  the traffic group then comes out 3 dB lower and speech 1 dB higher, because at the kerb of a real avenue one does not
  understand a talk ten metres away, and here one wants to. While somebody speaks within 16 m the traffic and the beds
  step back by up to 3 dB more. At the end stand a gentle compressor, a limiter and a soft clipper: nothing goes over full scale.
- `src/audio/spots.js`: loops on things that stand in the city (signalled crossings, playgrounds, metro entrances, flagpoles).
- A new sound: an entry in `cuts.py`, its source in `sources.json`, pack, a line in `RECORDED`, `--docs`.

## The sounds of the New Year

Made of formulas in `src/audio/recipes/festive.js`, no recording: the band organ of the carousel, the rink, the pans of
the fair, a sparkler, sleigh bells, the shells of the fireworks (mortar, burst with its echoes off the quays, the same
heard in a street, crackle). The organ plays two tunes in turn, both written down here note by note and both in the public
domain: the first waltz of "An der schönen blauen Donau" (Johann Strauss the younger, 1867) and «В лесу родилась ёлочка»
(tune by Leonid Bekman, 1905; he died in 1939; no words are sung, those of Raisa Kudasheva are not free yet).

## Voices

Everything here is made by `scripts/pack-voices.py` from the lists in `scripts/voices/`. Nobody's voice is cloned; all lines
were written for the game, and no real person, firm or overheard conversation is in them.

254 street scenes (27 persons: 13 women, 12 men, 2 children), 193 stop names, 5 crowd loops, 13 sets of laughter,
coughs, sneezes, whistles, cheers, applause, and the countdown to the New Year; 6.6 MB, MP3 (24 kHz, stops and loudspeakers
16 kHz). Every take was
transcribed by Whisper (small, doubtful ones by large-v3-turbo) and compared with its text; more than 12 % of wrong letters
keeps a take out of the pack. In the crowd loops the recogniser found no sentence. No person has judged them by ear yet.

### How they are used

- `lines.js` is the book of lines. A line fits by place (`where`, `near`), hour, season, days and weather, and by the sex and age of the
  people present; an old voice goes only to an old figure, a child that calls its mother needs a woman beside it. A line that was
  heard is not said again for seven minutes.
- `voices.js` looks at the figures of the crowd four times a second. People who walk or stand together, neighbours at a
  stop, in a queue or at a table, and people with a phone at the ear may begin a talk within 12 m of the listener. Every turn
  comes from the head of its person. One to three talks at a time, by how many people there are, with pauses between them. A talk ends when its
  people are gone or 30 m away. In noise people speak up, by at most 9 dB.
- Guides speak to their group, on foot and on the canal and Neva boats; barkers call at the piers and bridges, with a
  megaphone when the figure holds one up; tour buses are advertised at the places in `src/cities/spb/sounds.js` (`touts`).
- In a tram, trolleybus or bus a loudspeaker names the stop, warns of the doors and names the next stop; from outside one hears it
  through the open doors. Names of stops without a recording are left out.
- `murmur.js` cross-fades the crowd beds by the number of people within 20 m, adds laughs, coughs and shouts from people who are
  there, café terraces, children at playgrounds, applause for buskers and a cheer when a bridge opens.
- `feast.js` is the New Year and the fireworks: it tells the book when one stands at the fair, on the rink, under a great
  tree, by Father Frost or under the shells (`where` = `fair`, `rink`, `tree`, `moroz`, `salute`), lets the sellers call
  their own goods (role `seller`) and Father Frost and Snegurochka the children (`moroz`), and starts `countdown` ten
  seconds before midnight on 31 December: the persons above say the numbers together, then the cheer. The chimes
  of the fortress follow by themselves (`schedule.js`). The President's address and the Kremlin chimes are not imitated.
- The setting «Голоса прохожих» (`audio.speech`) is the volume of all this; at 0 no file of it is loaded.
- New lines: edit `scripts/voices/lines-*.txt`, run the script. Its step `index` rewrites only the conditions of the lines
  (place, hour, season, ...) and leaves the sound files as they are.

### Synthetic speakers

| Used for | Voice | Author | Licence, where it was read | Note |
|---|---|---|---|---|
| most persons, guides, barkers, announcers | Silero TTS v5 CIS base, `ru_*` speakers (29 of them; 13 women and 10 men used) | Silero Team, https://github.com/snakers4/silero-models | **MIT**: `LICENSE_CIS` and the README of the repository ("base" models of the CIS languages are MIT, all others CC BY-NC: never take those) | run from the ONNX export https://huggingface.co/LeCogito/tts-silero-v5-cis-base (weights MIT; its own wrapper code is CC BY-NC-SA and is **not** used: we took the three graphs and the symbol table and run them ourselves) |
| Виктор | Piper `ru_RU-denis-medium` | OHF-Voice, https://github.com/OHF-Voice/voice-datasets | **CC0 1.0**: `MODEL_CARD` of the voice in https://huggingface.co/rhasspy/piper-voices | |

The models are tools and are not shipped; only the sound they made is. MIT asks to keep the notice with copies of the
*software*; we name Silero in the credits all the same: «Голоса прохожих: Silero TTS (MIT)».

Not used, and why: Silero v3, v4, v5 `ru` (CC BY-NC); Piper irina (licence unknown), ruslan (CC BY-NC-SA); natasha (CC BY,
allowed by the brief, not needed); F5 Russian (NC); kokoro-ru and dialogs-ru (OpenRAIL: limits on use); Qwen3-TTS, vosk-tts
(Apache, but the training speech is not disclosed).

### Recordings of people

| Used for | Recording | Author | Licence |
|---|---|---|---|
| babble of `crowd-thin`, `-medium`, `-dense`, `-festive` | Common Voice 22.0, Russian, `dev` (read sentences of some 130 volunteers, chopped to 0.5-2 s and mixed), from https://huggingface.co/datasets/fsicoli/common_voice_22_0 | Mozilla Common Voice and its volunteers | CC0 1.0 |
| `crowd-indoors` | https://archive.org/details/aporee_71832_83893 : the audience before a concert, Small Hall of the Philharmonic, Nevsky 30 | albert.mail (radio aporee) | Public Domain Mark 1.0, set by the author |
| under `crowd-dense` and `crowd-festive` | https://archive.org/details/aporee_49907_56916 : visitors of the Hermitage | Piotrek Zyla (radio aporee) | Public Domain Mark 1.0, set by the author |
| `countdown` | the persons of the lines, each number spoken by many of them a little apart (`chorus()` in `scripts/pack-voices.py`), and the cheers fsd50k-267247, -403057, -340962 named below | this project | synthetic voices as above, CC0 1.0 |
| `whistle-call`, `crowd-festive` | `own-whistle`: four whistled calls drawn by `whistles()` in `scripts/pack-voices.py`, no recording | this project | own work |
| `sneeze` | fsd50k-82538 "Mark sneezing.wav" | Electron John | CC0 1.0 |
| `laugh-man` | fsd50k-119459 "Male Laughter.wav" | Eneasz | CC0 1.0 |
| `applause-small` | fsd50k-138113 "Small Crowd Applause 1" | snakebarney | CC0 1.0 |
| `sneeze` | fsd50k-142601 "sneeze2.mp3" | loisgwenllian | CC0 1.0 |
| `sneeze` | fsd50k-150231 "Female Sneeze" | domvoice | CC0 1.0 |
| `cough` | fsd50k-154434 "Cough 1.wav" | ecfike | CC0 1.0 |
| `applause-crowd` | fsd50k-196091 "Applause, enthusiastic, short" | peridactyloptrix | CC0 1.0 |
| `cough` | fsd50k-240373 "cough (2).mp3" | mariiao2 | CC0 1.0 |
| `sneeze` | fsd50k-254884 "Man sneezing" | jmayoff | CC0 1.0 |
| `cheer` | fsd50k-267247 "BerlinGameScene.com Crowd Cheer 3" | BerlinGameScene | CC0 1.0 |
| `crowd-indoors` | fsd50k-316643 "dishes clearing.aiff" | benjaminharveydesign | CC0 1.0 |
| breaths of the speakers | fsd50k-319247 "Breath In" | mooncubedesign | CC0 1.0 |
| `cough` | fsd50k-319363 "facet kaszle - guy coughs 01.wav" | monosfera | CC0 1.0 |
| breaths of the speakers | fsd50k-333564 "inhale" | Sillyslimeball | CC0 1.0 |
| `children-call` | fsd50k-340962 "Children cheering at parade" | SoundsAreGr8 | CC0 1.0 |
| `applause-crowd` | fsd50k-346684 "Crowd applause.wav" | Adam_N | CC0 1.0 |
| `applause-small` | fsd50k-347034 "01 small group clapping - theatre OMNI mics.wav" | gladkiy | CC0 1.0 |
| `cough` | fsd50k-348364 "Cough" | FrostyFrost | CC0 1.0 |
| `crowd-indoors` | fsd50k-349691 "clink glasses.wav" | DrMaysta | CC0 1.0 |
| `crowd-medium`, `laugh-man` | fsd50k-389640 "Human_Male_Laughing_1.wav" | SilentStrikeZ | CC0 1.0 |
| `sneeze` | fsd50k-391301 "Sneeze.wav" | fernandesbljr | CC0 1.0 |
| breaths of the speakers | fsd50k-394732 "inhale" | inseedee | CC0 1.0 |
| `children-call` | fsd50k-397317 "kids_WOAH.wav" | DesignDean | CC0 1.0 |
| `crowd-festive`, `laugh-group` | fsd50k-399089 "3 people laughing together.mp3" | rwan0731 | CC0 1.0 |
| `throat` | fsd50k-399618 "Clearing throat #2.MP3" | SoundsForHim | CC0 1.0 |
| `cheer`, `crowd-festive` | fsd50k-403057 "hooray.wav" | Vesperia94 | CC0 1.0 |
| `crowd-festive`, `laugh-group` | fsd50k-403058 "laughs" | wrc4all | CC0 1.0 |
| `laugh-children` | fsd50k-416703 "Laugh Group of Children.wav" | FunWithSound | CC0 1.0 |
| `applause-small` | fsd50k-417554 "Claps Few People" | Wakerone | CC0 1.0 |
| `crowd-festive`, `laugh-man` | fsd50k-421723 "Guffaw(laughing).mp3" | Navadaux | CC0 1.0 |
| `crowd-festive`, `laugh-group` | fsd50k-425403 "Riesas" | alexmahfoudh | CC0 1.0 |
| `cough` | fsd50k-426271 "cough_female.m4a" | Clurky | CC0 1.0 |
| `laugh-woman` | fsd50k-427718 "01. Risita niña.wav" | lemigoga | CC0 1.0 |
| breaths of the speakers | fsd50k-430627 "breath" | Juandamb | CC0 1.0 |
| `crowd-festive`, `crowd-medium`, `laugh-woman` | fsd50k-433921 "Woman laugh" | Kalibrk | CC0 1.0 |
| `laugh-children` | fsd50k-434108 "8 year old boy laughing mix" | thenudo | CC0 1.0 |

The `fsd50k-*` clips were taken from FSD50K (https://zenodo.org/records/4060432); the licence of each clip is the one its
`clips_info` gives (only `publicdomain/zero/1.0` was admitted), the number is the freesound.org id:
`https://freesound.org/s/<number>/`.

### Doubts

- Silero does not publish the recordings its CIS voices were trained on; it says they were made with speakers for this
  model. The licence of the weights is MIT, that of the training speech is not stated.
- "Public Domain Mark" is formally a statement and not a waiver; here the authors put it on their own recordings.
- Common Voice asks not to try to identify its speakers. We do not: they are bits in a crowd.

## About the licences

- **FSD50K** (Fonseca et al., Zenodo record 4060432) is a collection of Freesound clips. As a collection it is CC BY 4.0,
  its clips carry their own licences; only clips whose entry in the metadata of the collection says CC0
  (`creativecommons.org/publicdomain/zero/1.0`) are used. The page of the clip on Freesound was **not** opened: the site asks
  automated readers to stay away. We name the collection as a courtesy.
- **radio aporee ::: maps** on the Internet Archive: the recordists marked these recordings with the *Public Domain Mark* or
  CC0. The Public Domain Mark is meant for works that are already free; put on one's own fresh recording it is a clear
  statement of intent but not a formal waiver. If that is ever a problem, the files to replace are those with an `aporee-`
  source marked "Public Domain Mark".
- **Old records** (saxophone 1920, brass 1907, accordion about 1914): published in the USA before 1926, transferred and marked
  as free of known rights by the Library of Congress or by the uploader. Composers and players died before 1955.
- The Bach on the violin was released under CC0 by the recording engineer; the player is not named there.

## Files

<!-- files -->
| File | What for | Cuts | Seconds | KB | Sources |
|---|---|---|---|---|---|
| `gull-call.mp3` | herring gulls, six long calls and twelve times one or two cries: `gull.call` | 18 | 47 | 230 | fsd50k-318092, fsd50k-166703, fsd50k-331685, aporee-53971_61695, aporee-72526_84684, fsd50k-174895, fsd50k-174899, fsd50k-174902, fsd50k-75195, fsd50k-73497 |
| `gull-flock.mp3` | a screaming flock of gulls: `gull.flock` | 4 | 33 | 162 | fsd50k-207131, fsd50k-331685, aporee-53971_61695 |
| `gull-black.mp3` | black-headed gulls (Suzdal): `gull.cry` | 8 | 10 | 61 | aporee-53693_61374 |
| `crow.mp3` | hooded crow, three to five caws: `crow.caw` | 9 | 24 | 116 | fsd50k-389609, fsd50k-387543, aporee-71171_83007, aporee-43321_49366 |
| `jackdaw.mp3` | jackdaws: `jackdaw` | 4 | 10 | 62 | aporee-34467_39627 |
| `sparrows.mp3` | a bush of house sparrows: `sparrows` | 8 | 26 | 152 | fsd50k-369546, aporee-36255_41587, aporee-38225_43716 |
| `tits.mp3` | great tit: `tits` | 1 | 2 | 11 | fsd50k-429156 |
| `swifts.mp3` | swifts screaming past: `swifts` | 6 | 27 | 159 | fsd50k-395629, aporee-19015_22056, aporee-21611_84740 |
| `mallard.mp3` | mallards: `mallard` | 8 | 11 | 65 | fsd50k-416893, fsd50k-416519, fsd50k-332423, fsd50k-233103, fsd50k-418509 |
| `pigeon-coo.mp3` | pigeons cooing: `pigeon.coo` | 8 | 24 | 118 | aporee-18918_82147, fsd50k-115608, fsd50k-271038 |
| `pigeon-flap.mp3` | pigeons flying up: `pigeon.flap` | 8 | 13 | 76 | fsd50k-120107, fsd50k-415019, fsd50k-231270, fsd50k-409779, fsd50k-153277, aporee-47763_54277 |
| `garden-birds.mp3` | dawn chorus of a Petersburg garden (Smolenskoye): `amb.birds` | 1 (loop) | 35 | 169 | aporee-42876_48884 |
| `dog.mp3` | dogs barking: `dog.bark` | 12 | 19 | 95 | fsd50k-418156, fsd50k-418155, fsd50k-418154, fsd50k-196127, fsd50k-180052, fsd50k-183992, fsd50k-261286, fsd50k-266511 |
| `cat.mp3` | cats: `cat.meow` | 8 | 12 | 72 | fsd50k-145046, fsd50k-418153, fsd50k-110010 |
| `cat-fight.mp3` | two cats quarrelling at night: `animals.cat_fight` | 4 | 14 | 68 | fsd50k-400575, fsd50k-316916, fsd50k-191938 |
| `rat.mp3` | rat squeaks: `rat.squeak` | 6 | 4 | 26 | fsd50k-143125, fsd50k-397487 |
| `rustle.mp3` | an animal rummaging in a rubbish bag: `animals.rustle` | 6 | 9 | 53 | fsd50k-278122, fsd50k-334208 |
| `car-roll.mp3` | tyres and wind of a car at town speed, dry asphalt: `car.engine` | 4 (loop) | 26 | 126 | fsd50k-233465, fsd50k-39120, fsd50k-233467, fsd50k-3180, fsd50k-233471, fsd50k-3181, fsd50k-233464, fsd50k-411841 |
| `car-idle.mp3` | car engines idling: `car.engine` at low speed | 3 (loop) | 16 | 80 | fsd50k-386792, fsd50k-332385, fsd50k-332387 |
| `car-wet.mp3` | tyres on a wet road: `car.wet`, `car.tyres` when wet | 2 (loop) | 15 | 74 | aporee-72117_84219, aporee-69735_81202 |
| `car-pass.mp3` | cars going by: `car.passby` | 6 | 45 | 176 | fsd50k-233465, fsd50k-233467, fsd50k-233471, fsd50k-3180, fsd50k-39120, fsd50k-233464 |
| `car-pass-wet.mp3` | cars going by on a wet road: `car.passby.wet` | 4 | 39 | 191 | aporee-72117_84219, aporee-69735_81202 |
| `car-horn.mp3` | car horns: `car.horn` | 6 | 5 | 30 | fsd50k-431841, fsd50k-406164, fsd50k-433578, fsd50k-179860 |
| `moto.mp3` | a motorcycle going by: `moto.passby` | 3 | 24 | 93 | fsd50k-412437, fsd50k-412431, fsd50k-157803 |
| `bus-idle.mp3` | bus diesel: `bus.diesel` | 2 (loop) | 13 | 64 | fsd50k-379383, fsd50k-54909 |
| `air-brake.mp3` | air brakes of a bus or a lorry: `bus.brake` | 3 | 2 | 13 | fsd50k-263116, fsd50k-379368, fsd50k-138247 |
| `bus-doors.mp3` | doors of a bus and a trolleybus: `bus.doors` | 5 | 11 | 67 | fsd50k-379373, fsd50k-133050 |
| `tram-roll.mp3` | a tram rolling: `tram.rumble` | 3 (loop) | 28 | 111 | fsd50k-340460, fsd50k-340457, fsd50k-340461 |
| `tram-squeal.mp3` | wheels of a tram singing in a curve: `tram.squeal` | 1 (loop) | 8 | 45 | fsd50k-417657 |
| `tram-bell.mp3` | tram bell: `tram.bell` | 2 | 2 | 12 | fsd50k-84972 |
| `siren.mp3` | sirens of ambulances, yelp and wail: `traffic.siren`, `siren` | 3 (loop) | 26 | 103 | fsd50k-159743, fsd50k-184623, fsd50k-421017 |
| `hoof.mp3` | one stroke of a hoof on stone: `horse.hoof` | 12 | 4 | 23 | fsd50k-345656 |
| `horse-snort.mp3` | a horse snorting: `horse.snort` | 2 | 2 | 11 | fsd50k-397236 |
| `harness.mp3` | bells of a harness, one shake: `harness.bells` | 6 | 5 | 32 | fsd50k-125141, fsd50k-125142, fsd50k-369506, fsd50k-261006 |
| `carriage.mp3` | carriage wheels on setts: `carriage.wheels` | 1 (loop) | 8 | 33 | fsd50k-53488 |
| `water-lap.mp3` | water slopping at a quay wall and lapping at a pontoon: `water.lap`, `amb.water` | 2 (loop) | 47 | 184 | aporee-56856_65036, aporee-66662_77078 |
| `water-slap.mp3` | one wave on a quay wall: `water.slap` | 9 | 12 | 72 | aporee-56856_65036 |
| `boat-engine.mp3` | engine of a canal boat: `boat.engine` | 2 (loop) | 14 | 71 | fsd50k-398416, fsd50k-55050 |
| `boat-ship.mp3` | diesel of a river ship: `boat.cargo` | 1 (loop) | 15 | 57 | aporee-58944_67644 |
| `boat-horn.mp3` | horns of ships: `boat.horn` | 3 | 10 | 58 | fsd50k-377496, fsd50k-420716 |
| `boat-horn-deep.mp3` | horn of a big ship: `boat.horn.deep` | 2 | 8 | 50 | fsd50k-398415, fsd50k-377496 |
| `halyards.mp3` | halyards rattling on the masts of a marina: `boat.halyards` | 1 (loop) | 23 | 111 | aporee-19895_23154 |
| `splash.mp3` | something heavy falling into water: `player.splash` | 3 | 7 | 43 | fsd50k-320330, fsd50k-212143, fsd50k-195877 |
| `rain.mp3` | rain on a street: `rain` | 2 (loop) | 23 | 115 | fsd50k-395937 |
| `rain-roof.mp3` | rain on a tin roof: `rain-roof` | 1 (loop) | 23 | 111 | aporee-58678_67327 |
| `rain-pipe.mp3` | water running down a drainpipe: `rain.pipe` | 1 (loop) | 15 | 57 | aporee-49556_56509 |
| `drip.mp3` | drops from a sill or a pipe: `drip` | 8 | 2 | 15 | fsd50k-394934 |
| `thunder.mp3` | thunder: `thunder` | 4 | 34 | 132 | fsd50k-434352, fsd50k-394071, fsd50k-243757, fsd50k-418084 |
| `leaves.mp3` | wind in trees, a breeze and a strong wind: `amb.leaves` | 2 (loop) | 49 | 192 | aporee-45007_51137, aporee-21474_24981 |
| `wind.mp3` | gusts round a corner: `wind` | 2 (loop) | 16 | 63 | fsd50k-182899, fsd50k-182910 |
| `step-asphalt.mp3` | footsteps on asphalt: `step.asphalt` | 9 | 4 | 22 | fsd50k-272380, fsd50k-431902 |
| `step-slabs.mp3` | footsteps on granite slabs: `step.slabs` | 8 | 4 | 22 | fsd50k-427684 |
| `step-setts.mp3` | footsteps on setts: `step.setts` | 8 | 3 | 18 | fsd50k-422756, fsd50k-422762, fsd50k-118985 |
| `step-wet.mp3` | footsteps on wet pavement: `step.wet` | 10 | 4 | 25 | fsd50k-173596, fsd50k-404472 |
| `step-gravel.mp3` | footsteps on gravel: `step.gravel` | 8 | 4 | 26 | fsd50k-364702, fsd50k-419931 |
| `step-grass.mp3` | footsteps on grass: `step.grass` | 7 | 4 | 21 | fsd50k-429802 |
| `step-earth.mp3` | footsteps on trodden earth: `step.earth` | 7 | 4 | 22 | fsd50k-431893 |
| `step-metal.mp3` | footsteps on a metal deck: `step.metal` | 5 | 3 | 19 | fsd50k-421134, fsd50k-392303 |
| `step-wood.mp3` | footsteps on planks: `step.wood` | 7 | 4 | 24 | fsd50k-275252 |
| `step-water.mp3` | steps in a puddle: `step.water` | 6 | 4 | 22 | fsd50k-249911 |
| `step-snow.mp3` | steps in snow: `step.snow` | 8 | 5 | 28 | fsd50k-231852, fsd50k-262699 |
| `step-slush.mp3` | steps in slush: `step.slush` | 7 | 3 | 18 | fsd50k-48248 |
| `land.mp3` | a person landing after a jump: `player.land` | 3 | 2 | 15 | fsd50k-422419, fsd50k-346692, fsd50k-346694 |
| `far-traffic.mp3` | the far hum of a city, a wide motorway behind the houses (Moscow): `amb.city`, `amb.night` | 1 (loop) | 31 | 120 | aporee-43321_49366 |
| `near-traffic.mp3` | traffic of an avenue in the evening (Nizhny Novgorod): `amb.traffic` | 2 (loop) | 46 | 182 | aporee-57761_66127 |
| `courtyard.mp3` | a quiet yard among houses in the evening (Moscow): `amb.courtyard` | 1 (loop) | 37 | 143 | aporee-71364_83257 |
| `door.mp3` | the melody of an entry-phone and a heavy door (Russia), doors of houses: `door.entry` | 5 | 20 | 98 | fsd50k-333036, fsd50k-333035, fsd50k-406197, fsd50k-324504 |
| `suitcase.mp3` | a suitcase on wheels: `suitcase.pass` | 3 | 25 | 96 | aporee-63140_72648 |
| `bike-bell.mp3` | bicycle bells: `bike.bell` | 6 | 10 | 61 | fsd50k-168709, fsd50k-383594, fsd50k-383631, fsd50k-383601, fsd50k-323128, fsd50k-267900 |
| `crossing.mp3` | the ticking of a pedestrian signal: `crossing.signal` | 1 (loop) | 6 | 38 | aporee-17964_20871 |
| `shovel.mp3` | clearing snow with a shovel: `snow.shovel` | 7 | 12 | 73 | ia-snow-shovel |
| `crockery.mp3` | cups and plates of a café: `cafe.crockery` | 5 | 6 | 38 | fsd50k-389432, fsd50k-394911, fsd50k-418513, fsd50k-406428 |
| `bottles.mp3` | bottles falling into a container: `bottle.bank` | 3 | 11 | 65 | fsd50k-141680 |
| `playground.mp3` | children on a playground, far away: `playground` | 1 (loop) | 25 | 96 | aporee-41274_47091 |
| `metro-hall.mp3` | platform hall of the metro (Nevsky Prospekt station): `metro.hall` | 1 (loop) | 23 | 88 | aporee-30738_35351 |
| `bell-big.mp3` | one stroke of a big bell (a smaller one, slowed): `bell.big` | 1 | 15 | 86 | fsd50k-57070 |
| `bell-middle.mp3` | one stroke of a middle bell: `bell.middle` | 1 | 6 | 35 | fsd50k-219054 |
| `bell-small.mp3` | strokes of a small bell: `bell.small` | 5 | 12 | 72 | fsd50k-394657 |
| `bell-peal.mp3` | ringing before the liturgy at St Catherine's on Vasilyevsky Island: `bells.trezvon` | 1 (loop) | 33 | 191 | aporee-74230_86868 |
| `music-violin.mp3` | J. S. Bach, Adagio of the sonata BWV 1001: `busker.violin` | 1 (loop) | 62 | 304 | ia-bach-violin |
| `music-guitar.mp3` | a guitarist playing a piece of his own: `busker.guitar` | 1 (loop) | 49 | 242 | ia-oxley-guitar |
| `music-accordion.mp3` | I. Ivanovici, Danube Waves, a disc of about 1914: `busker.accordion` | 1 (loop) | 59 | 231 | ia-danube-waves |
| `music-sax.mp3` | R. Wiedoeft, Saxophobia, a disc of 1920: `busker.sax` | 1 (loop) | 63 | 245 | ia-saxophobia |
| `music-flute.mp3` | a recorder player improvising: `busker.flute` | 1 (loop) | 23 | 136 | fsd50k-324085 |
| `music-brass.mp3` | J. Strauss I, Radetzky March, a disc of 1907: `busker.brass` | 1 (loop) | 51 | 200 | ia-radetzky |
| `music-band.mp3` | a band improvising a slow blues, their own: `busker.band` | 1 (loop) | 47 | 228 | ia-guitar-moods |
| `music-piano.mp3` | F. Chopin, Waltz op. 34 no. 2, somebody playing at an open window: `window.piano` | 1 (loop) | 43 | 211 | ia-chopin-waltz |
<!-- /files -->

## Sources

<!-- sources -->
| Source | Title | Author | Licence | Page |
|---|---|---|---|---|
| aporee-17964_20871 | Centrum, Bialystok, Poland - pedestrian crossing | Anna Nacher | Public Domain Mark 1.0 | https://archive.org/details/aporee_17964_20871 |
| aporee-18918_82147 | Saint-Gilles, Belgique - Pigeons on the balcony | Flavien Gillié | Public Domain Mark 1.0 | https://archive.org/details/aporee_18918_82147 |
| aporee-19015_22056 | Staré Mesto, Slovenská republika - common swifts | LOCAL ACT | Public Domain Mark 1.0 | https://archive.org/details/aporee_19015_22056 |
| aporee-19895_23154 | Lisbon, Belém, marina - mast symphony | maciej janasik | Public Domain Mark 1.0 | https://archive.org/details/aporee_19895_23154 |
| aporee-21474_24981 | Abbotsbury, Dorset, UK - strong wind in trees | (no name given) | Public Domain Mark 1.0 | https://archive.org/details/aporee_21474_24981 |
| aporee-21611_84740 | Saint-Gilles, Belgique - Swifts - Martinets | Flavien Gillié | Public Domain Mark 1.0 | https://archive.org/details/aporee_21611_84740 |
| aporee-30738_35351 | St. Petersburg, Russia, - metro station Nevsky prospect | 1g0g | Public Domain Mark 1.0 | https://archive.org/details/aporee_30738_35351 |
| aporee-34467_39627 | Tyneham BH20, UK - Jackdaws, Rooks and Crows | (no name given) | Public Domain Mark 1.0 | https://archive.org/details/aporee_34467_39627 |
| aporee-36255_41587 | Reading, UK - Twelve Sparrow Nestboxes | mike | Public Domain Mark 1.0 | https://archive.org/details/aporee_36255_41587 |
| aporee-38225_43716 | Bastion, 00190 Helsinki, Финляндия - 2 sparrows on feeder, a dove and a titmouse | elenaburtseva | Public Domain Mark 1.0 | https://archive.org/details/aporee_38225_43716 |
| aporee-41274_47091 | Voordijk 1, 1391 VV Abcoude, Netherlands - Children playing at local playground | Jillis Molenaar | Public Domain Mark 1.0 | https://archive.org/details/aporee_41274_47091 |
| aporee-42876_48884 | ул. Беринга, 23 корпус 3, Санкт-Петербург, Россия, 199155 - Smolensk Orthodox cemetery | vla-petro | Public Domain Mark 1.0 | https://archive.org/details/aporee_42876_48884 |
| aporee-43321_49366 | Chasovaya St. 7k1 (ул. Часовая, 7k1), Moscow - Birds conversation in the square courtyard  | Roman Kurochkin | Public Domain Mark 1.0 | https://archive.org/details/aporee_43321_49366 |
| aporee-45007_51137 | Vallée des Traouiero, 22730 Trégastel, France - Wind in the trees leaves [Valley Traouïero | Yponomeutaneko ! | Public Domain Mark 1.0 | https://archive.org/details/aporee_45007_51137 |
| aporee-47763_54277 | Zabytkowa 8, 66-400 Gorzów Wielkopolski, Polska - Pigeons | dymrec | Public Domain Mark 1.0 | https://archive.org/details/aporee_47763_54277 |
| aporee-49556_56509 | Šlavantai, Lithuania - Water gushing down the drainpipe | paulikasmarius | Public Domain Mark 1.0 | https://archive.org/details/aporee_49556_56509 |
| aporee-53693_61374 | Суздаль, Владимирская обл., Россия, 601293 - Black-headed gulls and frogs | Alex K | Public Domain Mark 1.0 | https://archive.org/details/aporee_53693_61374 |
| aporee-53971_61695 | 2am King St, Aldeburgh, Suffolk, UK - Gulls | david.j.pitt | Public Domain Mark 1.0 | https://archive.org/details/aporee_53971_61695 |
| aporee-56856_65036 | Hightide waves slopping against the wall, Queen Street Place, London EC4R 1AG, UK - Highti | Peter Cusack | Public Domain Mark 1.0 | https://archive.org/details/aporee_56856_65036 |
| aporee-57761_66127 | ул. Новая, 26, Нижний Новгород, Нижегородская обл., Россия, 603000 - evening | bumbumbambom | Public Domain Mark 1.0 | https://archive.org/details/aporee_57761_66127 |
| aporee-58678_67327 | Musée Maître Yamini, Kamalondo, Lubumbashi, République démocratique du Congo - Binaural ra | Flavien Gillié | Public Domain Mark 1.0 | https://archive.org/details/aporee_58678_67327 |
| aporee-58944_67644 | Puszczykowo, Polska - diesel boat | maciej janasik | Public Domain Mark 1.0 | https://archive.org/details/aporee_58944_67644 |
| aporee-63140_72648 | Corso Carlo Rosselli, 2G, 54033 Carrara MS, Italia - The suitcase makes a sound on the sto | isyizhou | Public Domain Mark 1.0 | https://archive.org/details/aporee_63140_72648 |
| aporee-66662_77078 | Ferry dock Altona (Fischmarkt), Altona-Altstadt, Hamburg, Germany - Small waves | Peter Stets | Public Domain Mark 1.0 | https://archive.org/details/aporee_66662_77078 |
| aporee-69735_81202 | Saint-Gilles, Bruxelles-Capitale, Belgique - Wet road rainy day | Flavien Gillié | Public Domain Mark 1.0 | https://archive.org/details/aporee_69735_81202 |
| aporee-71171_83007 | Alytus, Alytus County, Lithuania - Crows on a frozen riverbank | Martynas Baranauskas | Public Domain Mark 1.0 | https://archive.org/details/aporee_71171_83007 |
| aporee-71364_83257 | Fili-Davydkovo, Moscow, Russia - Quiet courtyard | Pasha Lens | Public Domain Mark 1.0 | https://archive.org/details/aporee_71364_83257 |
| aporee-72117_84219 | Avenue de Tervueren, Woluwe-Saint-Pierre, Bruxelles-Capitale, Belgique - Wet road, rainy d | Flavien Gillié | Public Domain Mark 1.0 | https://archive.org/details/aporee_72117_84219 |
| aporee-72526_84684 | St Leonards-On-Sea, Hastings, England, United Kingdom - Hastings Beach: Gull Flock and Eve | Tiago CarvE | Public Domain Mark 1.0 | https://archive.org/details/aporee_72526_84684 |
| aporee-74230_86868 | Bells ringing of the Orthodox Church of St. Catherine the Great Martyr in Saint Petersburg | Albert Vedeneev | Public Domain Mark 1.0 | https://archive.org/details/aporee_74230_86868 |
| fsd50k-110010 | cat meow II | tuberatanka | CC0 1.0 | https://freesound.org/s/110010/ |
| fsd50k-115608 | eagle-owl.wav | greither | CC0 1.0 | https://freesound.org/s/115608/ |
| fsd50k-118985 | male-foot-walk-marble-stereo.aif | ragamuffin | CC0 1.0 | https://freesound.org/s/118985/ |
| fsd50k-120107 | Bird Wings.aif | TOC1 | CC0 1.0 | https://freesound.org/s/120107/ |
| fsd50k-125141 | Multiple Bells 1.wav | connersaw8 | CC0 1.0 | https://freesound.org/s/125141/ |
| fsd50k-125142 | Multiple Bells 2.wav | connersaw8 | CC0 1.0 | https://freesound.org/s/125142/ |
| fsd50k-133050 | OLD Trolleybus doors.wav | temawas | CC0 1.0 | https://freesound.org/s/133050/ |
| fsd50k-138247 | Bus Passing.wav | Hupguy | CC0 1.0 | https://freesound.org/s/138247/ |
| fsd50k-141680 | Tins and Bottles being thrown into box_onto floor.aif | DJ Burnham | CC0 1.0 | https://freesound.org/s/141680/ |
| fsd50k-143125 | ratSqueak.wav | Zabuhailo | CC0 1.0 | https://freesound.org/s/143125/ |
| fsd50k-145046 | 049-Oscar-Miauw.aiff | thanvannispen | CC0 1.0 | https://freesound.org/s/145046/ |
| fsd50k-153277 | Beating wings of a pigeon | gerardcatala | CC0 1.0 | https://freesound.org/s/153277/ |
| fsd50k-157803 | motorcycle passing.mp3 | SoundCollectah | CC0 1.0 | https://freesound.org/s/157803/ |
| fsd50k-159743 | AMB_Siren_Police_Misc_Stationary_001.wav | conleec | CC0 1.0 | https://freesound.org/s/159743/ |
| fsd50k-166703 | sea gulls.wav | Snapper4298 | CC0 1.0 | https://freesound.org/s/166703/ |
| fsd50k-168709 | Bell Ring | qubodup | CC0 1.0 | https://freesound.org/s/168709/ |
| fsd50k-173596 | Running | WarcakeStudios | CC0 1.0 | https://freesound.org/s/173596/ |
| fsd50k-174895 | 110728_01 (9) seagull.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/174895/ |
| fsd50k-174899 | 110717_02 (4) seagull.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/174899/ |
| fsd50k-174902 | 110728_01 (3) seagull.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/174902/ |
| fsd50k-179860 | car horn 1 - 9.4.11.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/179860/ |
| fsd50k-180052 | big dog barks closed.wav | Saint Sinner | CC0 1.0 | https://freesound.org/s/180052/ |
| fsd50k-182899 | kitchen window 10 - 3.2.11.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/182899/ |
| fsd50k-182910 | living room window 4 - 3.2.11.wav | toiletrolltube | CC0 1.0 | https://freesound.org/s/182910/ |
| fsd50k-183992 | Supermarket Dog.flac | qubodup | CC0 1.0 | https://freesound.org/s/183992/ |
| fsd50k-184623 | Ambulance Siren | LanDub | CC0 1.0 | https://freesound.org/s/184623/ |
| fsd50k-191938 | Cat Screams | StormMiguel | CC0 1.0 | https://freesound.org/s/191938/ |
| fsd50k-195877 | 130723_Brela_HarborJump_F_4824.wav | blaukreuz | CC0 1.0 | https://freesound.org/s/195877/ |
| fsd50k-196127 | barking across street.wav | Yuval | CC0 1.0 | https://freesound.org/s/196127/ |
| fsd50k-207131 | Seagulls_Circling.wav | ahill86 | CC0 1.0 | https://freesound.org/s/207131/ |
| fsd50k-212143 | SPLASH (by blaukreuz) | qubodup | CC0 1.0 | https://freesound.org/s/212143/ |
| fsd50k-219054 | Church Clock Strikes 9.wav | JarredGibb | CC0 1.0 | https://freesound.org/s/219054/ |
| fsd50k-231270 | (suddenly) flying pigeons in Istanbul.mp3 | melc91 | CC0 1.0 | https://freesound.org/s/231270/ |
| fsd50k-231852 | Walk Snow | alegemaate | CC0 1.0 | https://freesound.org/s/231852/ |
| fsd50k-233103 | Duck - Chatter 1 - 96kHz.wav | JarredGibb | CC0 1.0 | https://freesound.org/s/233103/ |
| fsd50k-233464 | Car by Med Toyota SUV DonFX.wav | Donmann | CC0 1.0 | https://freesound.org/s/233464/ |
| fsd50k-233465 | Car by Med Smart Car DonFX.wav | Donmann | CC0 1.0 | https://freesound.org/s/233465/ |
| fsd50k-233467 | Car by med Civic DonFX.wav | Donmann | CC0 1.0 | https://freesound.org/s/233467/ |
| fsd50k-233471 | Car by med Toyota SUV 2 DonFX.wav | Donmann | CC0 1.0 | https://freesound.org/s/233471/ |
| fsd50k-243757 | Rain Distant Thunder | GeronimoGeronimo | CC0 1.0 | https://freesound.org/s/243757/ |
| fsd50k-249911 | footsteps in a water puddle | hintringer | CC0 1.0 | https://freesound.org/s/249911/ |
| fsd50k-261006 | Sleigh Bells | Zott820 | CC0 1.0 | https://freesound.org/s/261006/ |
| fsd50k-261286 | dog-bark.WAV | mcginnster | CC0 1.0 | https://freesound.org/s/261286/ |
| fsd50k-262699 | Walking on Snow | mamos2 | CC0 1.0 | https://freesound.org/s/262699/ |
| fsd50k-263116 | Bus Pop | lauramellis | CC0 1.0 | https://freesound.org/s/263116/ |
| fsd50k-266511 | dogs_barking.wav | ivolipa | CC0 1.0 | https://freesound.org/s/266511/ |
| fsd50k-267900 | bike_bell.wav | ChemiCatz | CC0 1.0 | https://freesound.org/s/267900/ |
| fsd50k-271038 | Cooing Doves | FairhavenCollection | CC0 1.0 | https://freesound.org/s/271038/ |
| fsd50k-272380 | Footsteps On Sidewalk.wav | danhelbling | CC0 1.0 | https://freesound.org/s/272380/ |
| fsd50k-275252 | footsteps wooden dock low boomy.wav | lwdickens | CC0 1.0 | https://freesound.org/s/275252/ |
| fsd50k-278122 | Plastic Bag Crunch.wav | gmodeath | CC0 1.0 | https://freesound.org/s/278122/ |
| fsd50k-316916 | Cats Fighting Amplified and Noise removed | Rudmer_Rotteveel | CC0 1.0 | https://freesound.org/s/316916/ |
| fsd50k-3180 | PassingCar02.wav | Pingel | CC0 1.0 | https://freesound.org/s/3180/ |
| fsd50k-318092 | Seagull | Vurca | CC0 1.0 | https://freesound.org/s/318092/ |
| fsd50k-3181 | PassingCar03.wav | Pingel | CC0 1.0 | https://freesound.org/s/3181/ |
| fsd50k-320330 | jump into water splash sound.wav | NIkhill Kumar | CC0 1.0 | https://freesound.org/s/320330/ |
| fsd50k-323128 | Bicycle_Bell_from_BikeKitchen_Augsburg_08.wav | geraldfiebig | CC0 1.0 | https://freesound.org/s/323128/ |
| fsd50k-324085 | Improvisation with Sopranino recorder.wav | piermic | CC0 1.0 | https://freesound.org/s/324085/ |
| fsd50k-324504 | Door int close.wav | Adam_N | CC0 1.0 | https://freesound.org/s/324504/ |
| fsd50k-331685 | GullsChatter.wav | LouisDirector | CC0 1.0 | https://freesound.org/s/331685/ |
| fsd50k-332385 | idle_MITSUBISHI_PAJERO_front_engine.wav | gladkiy | CC0 1.0 | https://freesound.org/s/332385/ |
| fsd50k-332387 | idle_mitsubishi_lancer_exhaust_rear_side.wav | gladkiy | CC0 1.0 | https://freesound.org/s/332387/ |
| fsd50k-332423 | Ducks in Parc Merl 2 | voho | CC0 1.0 | https://freesound.org/s/332423/ |
| fsd50k-333035 | steel_door_opened_with_keys_record20151219023838.mp3 | growlerr | CC0 1.0 | https://freesound.org/s/333035/ |
| fsd50k-333036 | Домофон_и_дверь_record20151219023537.mp3 | growlerr | CC0 1.0 | https://freesound.org/s/333036/ |
| fsd50k-334208 | Rustling Bag | Sethroph | CC0 1.0 | https://freesound.org/s/334208/ |
| fsd50k-340457 | TRAM_002.wav | rollingmill | CC0 1.0 | https://freesound.org/s/340457/ |
| fsd50k-340460 | TRAM_005.wav | rollingmill | CC0 1.0 | https://freesound.org/s/340460/ |
| fsd50k-340461 | TRAM_006.wav | rollingmill | CC0 1.0 | https://freesound.org/s/340461/ |
| fsd50k-345656 | Horse walk with shoes | saeho90 | CC0 1.0 | https://freesound.org/s/345656/ |
| fsd50k-346692 | Body fall_04.wav | Adam_N | CC0 1.0 | https://freesound.org/s/346692/ |
| fsd50k-346694 | Body fall_02.wav | Adam_N | CC0 1.0 | https://freesound.org/s/346694/ |
| fsd50k-364702 | Walk Gravel | alegemaate | CC0 1.0 | https://freesound.org/s/364702/ |
| fsd50k-369506 | Sleigh bells hit | Selector | CC0 1.0 | https://freesound.org/s/369506/ |
| fsd50k-369546 | Birds chirping | cafity | CC0 1.0 | https://freesound.org/s/369546/ |
| fsd50k-377496 | 13FMokroluskyT_troubeni.WAV | 13FPanska_Mokrolusky_Tomas | CC0 1.0 | https://freesound.org/s/377496/ |
| fsd50k-379368 | bus_air bleed.wav | 13FPanska_Sychra_Petr | CC0 1.0 | https://freesound.org/s/379368/ |
| fsd50k-379373 | bus_door_opening and closing at bus stop .wav | 13FPanska_Sychra_Petr | CC0 1.0 | https://freesound.org/s/379373/ |
| fsd50k-379383 | bus_engine_running_outside.wav | 13FPanska_Sychra_Petr | CC0 1.0 | https://freesound.org/s/379383/ |
| fsd50k-383594 | bicycle-bell_03.wav | newagesoup | CC0 1.0 | https://freesound.org/s/383594/ |
| fsd50k-383601 | bicycle-bell_10.wav | newagesoup | CC0 1.0 | https://freesound.org/s/383601/ |
| fsd50k-383631 | bicycle-bell_19.wav | newagesoup | CC0 1.0 | https://freesound.org/s/383631/ |
| fsd50k-386792 | engine_idle_loop_2.wav | RichieMcMullen | CC0 1.0 | https://freesound.org/s/386792/ |
| fsd50k-387543 | corvo.mp3 | sonia98cristina | CC0 1.0 | https://freesound.org/s/387543/ |
| fsd50k-389432 | Tea Cup Clank.wav | RossBell | CC0 1.0 | https://freesound.org/s/389432/ |
| fsd50k-389609 | Crows-Clean_mixdown.wav | 16coreyn | CC0 1.0 | https://freesound.org/s/389609/ |
| fsd50k-39120 | CAR PASS, Volkswagen Golf, Medium speed, left to right, on gritty country road.wav | Uganda | CC0 1.0 | https://freesound.org/s/39120/ |
| fsd50k-392303 | Pasos sobre metal.wav | Viliguis | CC0 1.0 | https://freesound.org/s/392303/ |
| fsd50k-394071 | thunder1.aif | sophoclesarvanitis | CC0 1.0 | https://freesound.org/s/394071/ |
| fsd50k-394657 | mourezebellsHPF1.wav | AGC66 | CC0 1.0 | https://freesound.org/s/394657/ |
| fsd50k-394911 | plates on the sink | nikviolinist97 | CC0 1.0 | https://freesound.org/s/394911/ |
| fsd50k-394934 | Raindrops on window sill 3 (close) | giddster | CC0 1.0 | https://freesound.org/s/394934/ |
| fsd50k-395629 | swifts.wav | BeeProductive | CC0 1.0 | https://freesound.org/s/395629/ |
| fsd50k-395937 | rain01.wav | BlindRainGames | CC0 1.0 | https://freesound.org/s/395937/ |
| fsd50k-397236 | Horse Snort.wav | black_trillium | CC0 1.0 | https://freesound.org/s/397236/ |
| fsd50k-397487 | Chuột06.wav | SieuAmThanh | CC0 1.0 | https://freesound.org/s/397487/ |
| fsd50k-398415 | Ferry Horn | bone666138 | CC0 1.0 | https://freesound.org/s/398415/ |
| fsd50k-398416 | Lobster Boat Starting and Stopping | bone666138 | CC0 1.0 | https://freesound.org/s/398416/ |
| fsd50k-400575 | MèoQuạu.wav | SieuAmThanh | CC0 1.0 | https://freesound.org/s/400575/ |
| fsd50k-404472 | walking on wet road.wav | Ethanred1 | CC0 1.0 | https://freesound.org/s/404472/ |
| fsd50k-406164 | auto horn honk close nice go offmic Gaza 2016.wav | kyles | CC0 1.0 | https://freesound.org/s/406164/ |
| fsd50k-406197 | door metal big heavy close kinda slam thud echo offmic.wav | kyles | CC0 1.0 | https://freesound.org/s/406197/ |
| fsd50k-406428 | Cutlery-003.wav | kretopi | CC0 1.0 | https://freesound.org/s/406428/ |
| fsd50k-409779 | 56. Aleteo rápido2.wav | las98 | CC0 1.0 | https://freesound.org/s/409779/ |
| fsd50k-411841 | CAR PASSAGE - 1 | SamuelGremaud | CC0 1.0 | https://freesound.org/s/411841/ |
| fsd50k-412431 | Lenznbua Motorbike single 1.mp3 | lenznbua | CC0 1.0 | https://freesound.org/s/412431/ |
| fsd50k-412437 | Lenznbua Motorbike single 2.mp3 | lenznbua | CC0 1.0 | https://freesound.org/s/412437/ |
| fsd50k-415019 | antwerpen duiven vleugels.wav | NickPeeters | CC0 1.0 | https://freesound.org/s/415019/ |
| fsd50k-416519 | Ducks | Zandtekenaar | CC0 1.0 | https://freesound.org/s/416519/ |
| fsd50k-416893 | Duck_Hyde_park | Apheo | CC0 1.0 | https://freesound.org/s/416893/ |
| fsd50k-417657 | Squeaking tram departing.wav | dersinnsspace | CC0 1.0 | https://freesound.org/s/417657/ |
| fsd50k-418084 | storm coming.WAV | jonsept | CC0 1.0 | https://freesound.org/s/418084/ |
| fsd50k-418153 | Cats meowing.wav | 14FPanskaZummer_Jakub | CC0 1.0 | https://freesound.org/s/418153/ |
| fsd50k-418154 | Barking s dog.wav | 14FPanskaZummer_Jakub | CC0 1.0 | https://freesound.org/s/418154/ |
| fsd50k-418155 | Barking m dog.wav | 14FPanskaZummer_Jakub | CC0 1.0 | https://freesound.org/s/418155/ |
| fsd50k-418156 | 01_Barking b dog.wav | 14FPanskaZummer_Jakub | CC0 1.0 | https://freesound.org/s/418156/ |
| fsd50k-418509 | single quack from a duck | DrMaysta | CC0 1.0 | https://freesound.org/s/418509/ |
| fsd50k-418513 | displacement_a_plate.wav | 14FPanskaKremenakova_Marie | CC0 1.0 | https://freesound.org/s/418513/ |
| fsd50k-419931 | Walk on a gravel.wav | 14FPanskaSilovsky_Petr | CC0 1.0 | https://freesound.org/s/419931/ |
| fsd50k-420716 | ship horn very close | (no name given) | CC0 1.0 | https://freesound.org/s/420716/ |
| fsd50k-421017 | Ambulance in Oradea | GirlWithSoundRecorder | CC0 1.0 | https://freesound.org/s/421017/ |
| fsd50k-421134 | Footstep_Metal_1.wav | GiocoSound | CC0 1.0 | https://freesound.org/s/421134/ |
| fsd50k-422419 | Jump end.wav | BehanSean | CC0 1.0 | https://freesound.org/s/422419/ |
| fsd50k-422756 | Footsteps_Stone_2.wav | KieranKeegan | CC0 1.0 | https://freesound.org/s/422756/ |
| fsd50k-422762 | Footsteps_Stone_4.wav | KieranKeegan | CC0 1.0 | https://freesound.org/s/422762/ |
| fsd50k-427684 | 03-Pasos Zapato.wav | efsdcnveoi | CC0 1.0 | https://freesound.org/s/427684/ |
| fsd50k-429156 | great_tit.wav | isbeorn | CC0 1.0 | https://freesound.org/s/429156/ |
| fsd50k-429802 | Pasos Tierra.wav | Camilo_Vargas13 | CC0 1.0 | https://freesound.org/s/429802/ |
| fsd50k-431841 | Car Horn | Audy_Leonard | CC0 1.0 | https://freesound.org/s/431841/ |
| fsd50k-431893 | Walking on dust.wav | JanIsAGuy | CC0 1.0 | https://freesound.org/s/431893/ |
| fsd50k-431902 | Footsteps on concrete | callumgrgbrrgbrvb | CC0 1.0 | https://freesound.org/s/431902/ |
| fsd50k-433578 | Nissan Altima car horn honk (raw) | ChrisReierson | CC0 1.0 | https://freesound.org/s/433578/ |
| fsd50k-434352 | 2 distant thunder claps.wav | mattoad | CC0 1.0 | https://freesound.org/s/434352/ |
| fsd50k-48248 | footstepswetgrass.WAV | stomachache | CC0 1.0 | https://freesound.org/s/48248/ |
| fsd50k-53488 | horse_arches.wav | giddykipper | CC0 1.0 | https://freesound.org/s/53488/ |
| fsd50k-54909 | Bus Motor/Engine Sound Loop | qubodup | CC0 1.0 | https://freesound.org/s/54909/ |
| fsd50k-55050 | ferry_boat_engine_loop.wav | suonidigenova | CC0 1.0 | https://freesound.org/s/55050/ |
| fsd50k-57070 | sorana bells_uno_casa.wav | dADDoiT | CC0 1.0 | https://freesound.org/s/57070/ |
| fsd50k-73497 | Gull.wav | nigelcoop | CC0 1.0 | https://freesound.org/s/73497/ |
| fsd50k-75195 | Seagull trill and whine.wav | nigelcoop | CC0 1.0 | https://freesound.org/s/75195/ |
| fsd50k-84972 | Antwerp 060323 19.aif | NickPeeters | CC0 1.0 | https://freesound.org/s/84972/ |
| ia-bach-violin | Bach 1st Violin Sonata - William Goodenough House - Nov 2014 | (no name given) | CC0 1.0 | https://archive.org/details/Bach1stViolinSonata_112014 |
| ia-chopin-waltz | Musopen - The Complete Chopin Collection | Aaron Dunn | CC0 1.0 | https://archive.org/details/musopen-chopin |
| ia-danube-waves | Danube Waves | Pietro Deiro | CC0 1.0 | https://archive.org/details/danube-waves |
| ia-guitar-moods | GUITAR MOODS PQ | PQ | CC0 1.0 | https://archive.org/details/GuitarMoodsPq |
| ia-oxley-guitar | Brylie Christopher Oxley guitar 2018-01-28 | Brylie Christopher Oxley | CC0 1.0 | https://archive.org/details/BrylieChristopherOxleyGuitar20180128 |
| ia-radetzky | Radetzky march | strauss, johann, sr ; arthur pryor's band | Public Domain Mark 1.0 | https://archive.org/details/loc-jukebox-125486-radetzky-march |
| ia-saxophobia | Saxophobia | pasternack, josef ; wiedoeft, rudy | Public Domain Mark 1.0 | https://archive.org/details/loc-jukebox-36395-saxophobia |
| ia-snow-shovel | Shoveling Snow D.D.Teoli Jr. | D.D.Teoli Jr. | Public Domain Mark 1.0 | https://archive.org/details/shoveling-snow-d.-d.-teoli-jr. |
<!-- /sources -->
