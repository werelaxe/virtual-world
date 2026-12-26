"""What scripts/pack-sounds.py cuts out of the recordings of sources.json.

FILES: id -> what (one line for docs/sounds.md) and one of
  cuts   one-shots:  (source, from s, to s, {options})
  loops  seamless beds: (source, from s, seconds, {options}), end cross-faded into the beginning (`cross` seconds)
  weave  steady loops longer than the moment they are made of: dict(seconds, parts=[(source, from, to)], options);
         levelled grains of `grain` seconds laid over each other in a ring
Options, for the file or for one cut: low / high (band limits, Hz), quiet (dB of steady noise taken out), noise (where to
learn that noise, s), tilt ([Hz, dB, octaves] bells), rate (played slower or faster), even (0..1: swells taken out over
`swell` seconds), match (s: the loop may be this much longer or
shorter, where the waves of its two ends agree best), fade (in, out), level (dBFS A-weighted, see the packer), rms (cap for a loop), db (after levelling), kbps.
"""


def F(n):
    return f'fsd50k-{n}'


def A(n):
    return f'aporee-{n}'


def each(src, *spans, **o):
    """(source, a, b) for every span"""
    return [(src, a, b, dict(o)) if o else (src, a, b) for a, b in spans]


def hits(src, length, *starts, **o):
    """Cuts of one length beginning at each time"""
    return each(src, *[(t, t + length) for t in starts], **o)


FILES = {
    # ---------------------------------------------------------------- birds and animals
    'gull-call': dict(kbps=40, what='herring gulls, six long calls and twelve times one or two cries: `gull.call`', low=550, quiet=14, fade=(0.02, 0.2), cuts=[
        (F(318092), 1.95, 6.6), (F(318092), 6.6, 13.35), (F(166703), 0.75, 5.7, dict(low=700)), (F(331685), 3.5, 8.6, dict(low=800)),
        (A('53971_61695'), 65.4, 69.6, dict(low=600)), (A('72526_84684'), 105.1, 109.5, dict(low=700)),
        (F(174895), 3.42, 3.9), (F(174895), 4.5, 5.0), (F(174895), 6.2, 6.95), (F(174899), 5.25, 6.2), (F(174899), 7.42, 8.0), (F(174902), 3.2, 4.1),
        (F(174902), 7.0, 7.5), (F(75195), 0.1, 1.95), (F(73497), 0.0, 3.1), (A('53971_61695'), 124.55, 126.5), (A('72526_84684'), 80.8, 81.7), (A('72526_84684'), 202.8, 204.7)]),
    'gull-flock': dict(kbps=40, what='a screaming flock of gulls: `gull.flock`', low=600, quiet=10, fade=(0.5, 1.2), cuts=[
        (F(207131), 1.0, 8.0), (F(331685), 13.3, 21.8, dict(low=800)), (A('53971_61695'), 103.3, 110.0), (A('53971_61695'), 16.0, 26.3)]),
    'gull-black': dict(what='black-headed gulls (Suzdal): `gull.cry`', low=1100, quiet=12, fade=(0.03, 0.2), cuts=[
        (A('53693_61374'), 16.7, 17.3), (A('53693_61374'), 20.25, 21.05), (A('53693_61374'), 21.45, 22.6), (A('53693_61374'), 23.05, 24.0), (A('53693_61374'), 36.9, 37.85),
        (A('53693_61374'), 53.65, 55.55), (A('53693_61374'), 55.6, 56.95), (A('53693_61374'), 60.45, 61.85)]),
    'crow': dict(kbps=40, what='hooded crow, three to five caws: `crow.caw`', low=450, quiet=16, fade=(0.015, 0.12), cuts=[
        (F(389609), 2.45, 4.6), (F(389609), 3.2, 5.45), (F(387543), 0.05, 1.95), (A('71171_83007'), 0.28, 1.5), (A('71171_83007'), 6.4, 8.5), (A('71171_83007'), 12.9, 14.1),
        (A('43321_49366'), 0.4, 4.25, dict(low=800, quiet=18)), (A('43321_49366'), 11.35, 14.6, dict(low=800, quiet=18)), (A('43321_49366'), 30.1, 34.4, dict(low=800, quiet=18))]),
    'jackdaw': dict(what='jackdaws: `jackdaw`', low=800, quiet=14, fade=(0.05, 0.25), cuts=[
        (A('34467_39627'), 242.6, 245.2), (A('34467_39627'), 247.2, 249.6), (A('34467_39627'), 251.0, 253.4), (A('34467_39627'), 25.0, 27.4)]),
    'sparrows': dict(what='a bush of house sparrows: `sparrows`', low=1700, quiet=14, fade=(0.15, 0.4), cuts=[
        (F(369546), 0.05, 2.75), (A('36255_41587'), 80.0, 83.3), (A('36255_41587'), 131.5, 134.0), (A('36255_41587'), 139.6, 143.5), (A('36255_41587'), 160.1, 164.2), (A('36255_41587'), 176.0, 178.5),
        (A('38225_43716'), 15.6, 18.1), (A('38225_43716'), 19.35, 22.5)]),
    'tits': dict(what='great tit: `tits`', low=2000, quiet=12, cuts=[(F(429156), 0.02, 1.55)]),
    'swifts': dict(what='swifts screaming past: `swifts`', low=2600, quiet=14, fade=(0.3, 0.6), cuts=[
        (F(395629), 2.5, 6.6), (F(395629), 10.9, 14.6), (A('19015_22056'), 49.1, 52.4), (A('21611_84740'), 48.5, 53.6), (A('21611_84740'), 118.0, 123.6), (A('21611_84740'), 315.5, 319.9)]),
    'mallard': dict(what='mallards: `mallard`', low=500, quiet=14, fade=(0.015, 0.15), cuts=[
        (F(416893), 5.9, 7.45), (F(416893), 10.8, 12.75), (F(416519), 1.85, 2.25), (F(416519), 5.72, 7.55), (F(416519), 13.4, 13.95), (F(332423), 0.25, 3.05), (F(233103), 5.28, 5.75), (F(418509), 0.0, 0.24)]),
    'pigeon-coo': dict(kbps=40, what='pigeons cooing: `pigeon.coo`', low=230, high=2400, quiet=16, fade=(0.05, 0.25), cuts=[
        (A('18918_82147'), 60.95, 63.0), (A('18918_82147'), 125.9, 130.0), (A('18918_82147'), 159.0, 161.7), (A('18918_82147'), 207.7, 210.0), (A('18918_82147'), 231.3, 233.5), (A('18918_82147'), 239.8, 242.2),
        (F(115608), 1.8, 5.0), (F(271038), 0.1, 4.0)]),
    'pigeon-flap': dict(what='pigeons flying up: `pigeon.flap`', low=350, quiet=12, fade=(0.02, 0.35), cuts=[
        (F(120107), 0.8, 2.1), (F(120107), 2.95, 4.0), (F(415019), 6.2, 8.7), (F(231270), 4.75, 7.6), (F(409779), 0.0, 1.35), (F(153277), 0.08, 0.8), (A('47763_54277'), 4.2, 5.1), (A('47763_54277'), 88.1, 89.0)]),

    'garden-birds': dict(kbps=40, what='dawn chorus of a Petersburg garden (Smolenskoye): `amb.birds`', low=1300, quiet=9, loops=[(A('42876_48884'), 42, 34, dict(cross=3))]),
    'dog': dict(kbps=40, what='dogs barking: `dog.bark`', low=180, quiet=12, fade=(0.008, 0.25), cuts=[
        (F(418156), 7.9, 9.35), (F(418155), 6.4, 7.6), (F(418154), 6.6, 8.0), (F(418154), 16.2, 18.0), (F(196127), 3.0, 4.75), (F(180052), 3.65, 5.8), (F(180052), 14.6, 16.3),
        (F(183992), 1.3, 2.35), (F(183992), 14.2, 15.6), (F(261286), 0.0, 0.7), (F(261286), 3.05, 5.0), (F(266511), 8.35, 9.3)]),
    'cat': dict(what='cats: `cat.meow`', low=250, quiet=10, fade=(0.01, 0.15), cuts=[
        (F(145046), 3.7, 5.0), (F(145046), 9.25, 10.45), (F(145046), 14.9, 16.8), (F(145046), 18.0, 19.5), (F(418153), 2.05, 3.7), (F(418153), 9.85, 11.1), (F(418153), 16.2, 17.65), (F(110010), 0.1, 0.8)]),
    'cat-fight': dict(kbps=40, what='two cats quarrelling at night: `animals.cat_fight`', low=250, quiet=12, fade=(0.05, 0.4), cuts=[
        (F(400575), 0.0, 3.15), (F(400575), 6.3, 9.4), (F(316916), 5.65, 10.6), (F(191938), 0.65, 2.7)]),
    'rat': dict(what='rat squeaks: `rat.squeak`', low=2000, quiet=14, fade=(0.004, 0.08), cuts=[
        (F(143125), 5.65, 5.9), (F(143125), 6.28, 7.1), (F(143125), 7.32, 8.1), (F(143125), 8.48, 8.75), (F(143125), 9.3, 10.05), (F(397487), 0.15, 0.7)]),
    'rustle': dict(what='an animal rummaging in a rubbish bag: `animals.rustle`', low=300, quiet=6, fade=(0.03, 0.2), cuts=[
        (F(278122), 1.4, 2.6), (F(278122), 5.9, 7.2), (F(278122), 12.1, 13.6), (F(278122), 14.9, 16.1), (F(278122), 20.1, 21.5), (F(334208), 0.0, 1.45)]),

    # ---------------------------------------------------------------- road traffic
    'car-roll': dict(kbps=40, what='tyres and wind of a car at town speed, dry asphalt: `car.engine`', low=60, weave=[
        dict(seconds=6, parts=[(F(233465), 3.2, 4.8), (F(39120), 8.4, 10.0)]),
        dict(seconds=6, parts=[(F(233467), 8.6, 10.2), (F(3180), 5.4, 7.0)]),
        dict(seconds=6, parts=[(F(233471), 5.6, 7.2), (F(3181), 2.5, 3.9)]),
        dict(seconds=6, parts=[(F(233464), 6.5, 8.1), (F(411841), 4.2, 5.8)])]),
    'car-idle': dict(kbps=40, what='car engines idling: `car.engine` at low speed', low=35, high=6000, cross=0.8, match=0.25, loops=[
        (F(386792), 1.0, 5.0), (F(332385), 1.0, 5.0, dict(low=75, tilt=[[90, -10, 0.7]])), (F(332387), 1.0, 5.0, dict(low=75, tilt=[[90, -10, 0.7]]))]),
    'car-wet': dict(kbps=40, what='tyres on a wet road: `car.wet`, `car.tyres` when wet', low=300, weave=[
        dict(seconds=7, parts=[(A('72117_84219'), 6.0, 9.5), (A('72117_84219'), 198.3, 202.0)]), dict(seconds=7, parts=[(A('69735_81202'), 66.6, 70.4), (A('69735_81202'), 96.0, 99.6)])]),
    'car-pass': dict(kbps=32, what='cars going by: `car.passby`', low=50, fade=(0.8, 1.4), cuts=[
        (F(233465), 0.8, 8.0), (F(233467), 5.6, 13.2), (F(233471), 3.0, 10.0), (F(3180), 2.6, 10.0), (F(39120), 5.6, 13.0), (F(233464), 3.8, 11.2)]),
    'car-pass-wet': dict(kbps=40, what='cars going by on a wet road: `car.passby.wet`', low=80, fade=(1.2, 1.8), cuts=[
        (A('72117_84219'), 2.6, 12.0), (A('72117_84219'), 194.5, 204.5), (A('69735_81202'), 63.5, 73.5), (A('69735_81202'), 93.0, 102.0)]),
    'car-horn': dict(what='car horns: `car.horn`', low=200, quiet=10, fade=(0.004, 0.06), cuts=[
        (F(431841), 0.33, 0.85), (F(431841), 1.82, 2.62), (F(431841), 3.46, 4.44), (F(406164), 0.68, 0.88), (F(433578), 0.0, 0.62), (F(179860), 0.26, 1.27)]),
    'moto': dict(kbps=32, what='a motorcycle going by: `moto.passby`', low=45, fade=(1.0, 1.8), cuts=[(F(412437), 0.6, 10.8), (F(412431), 0.9, 8.2), (F(157803), 0.6, 6.2)]),
    'bus-idle': dict(kbps=40, what='bus diesel: `bus.diesel`', low=30, high=7000, cross=1.2, match=0.25, loops=[(F(379383), 1.0, 6.0), (F(54909), 1.0, 6.0)]),
    'air-brake': dict(what='air brakes of a bus or a lorry: `bus.brake`', low=300, quiet=10, fade=(0.004, 0.15), cuts=[
        (F(263116), 2.15, 2.65), (F(379368), 0.03, 0.55), (F(138247), 4.25, 5.0)]),
    'bus-doors': dict(what='doors of a bus and a trolleybus: `bus.doors`', low=150, quiet=10, fade=(0.02, 0.2), cuts=[
        (F(379373), 1.3, 3.0), (F(379373), 8.2, 10.2), (F(133050), 1.1, 2.9), (F(133050), 4.0, 6.7), (F(133050), 11.4, 13.7)]),
    'tram-roll': dict(kbps=32, what='a tram rolling: `tram.rumble`', low=35, weave=[
        dict(seconds=9, parts=[(F(340460), 3.2, 6.6)], grain=1.2, swell=0.5), dict(seconds=9, parts=[(F(340457), 9.0, 14.0)], grain=1.2, swell=0.5), dict(seconds=9, parts=[(F(340461), 2.0, 5.6)], grain=1.2, swell=0.5)]),
    'tram-squeal': dict(what='wheels of a tram singing in a curve: `tram.squeal`', low=700, quiet=12, weave=[
        dict(seconds=7, parts=[(F(417657), 1.2, 6.8)], grain=1.4, swell=0.4)]),
    'tram-bell': dict(what='tram bell: `tram.bell`', low=700, quiet=16, fade=(0.003, 0.2), cuts=[(F(84972), 6.25, 7.0), (F(84972), 9.15, 9.95)]),
    'siren': dict(kbps=32, what='sirens of ambulances, yelp and wail: `traffic.siren`, `siren`', low=450, quiet=10, loops=[
        (F(159743), 1.35, 5.0, dict(cross=0.4, match=0.35)), (F(184623), 0.8, 9.0, dict(cross=0.6, match=0.4, even=0.6)), (F(421017), 1.0, 11.0, dict(cross=2, quiet=16, even=0.7))]),

    # ---------------------------------------------------------------- horses
    'hoof': dict(what='one stroke of a hoof on stone: `horse.hoof`', low=180, quiet=10, level=-21, fade=(0.002, 0.06), cuts=hits(
        F(345656), 0.17, 4.42, 6.68, 7.27, 7.56, 8.15, 9.55, 9.91, 10.13, 10.73, 12.45, 13.42, 13.64)),
    'horse-snort': dict(what='a horse snorting: `horse.snort`', low=80, quiet=10, fade=(0.02, 0.2), cuts=[(F(397236), 0.38, 1.2), (F(397236), 1.78, 2.45)]),
    'harness': dict(what='bells of a harness, one shake: `harness.bells`', low=1500, quiet=8, level=-20, fade=(0.004, 0.2), cuts=[
        (F(125141), 0.04, 0.62), (F(125142), 0.0, 0.52), (F(369506), 0.0, 0.66), (F(261006), 1.34, 2.2), (F(261006), 6.35, 7.2), (F(261006), 16.45, 17.4)]),
    'carriage': dict(kbps=32, what='carriage wheels on setts: `carriage.wheels`', low=80, weave=[
        dict(seconds=8, parts=[(F(53488), 1.0, 12.0)], grain=0.6, swell=0.1)]),

    # ---------------------------------------------------------------- water and boats
    'water-lap': dict(kbps=32, what='water slopping at a quay wall and lapping at a pontoon: `water.lap`, `amb.water`', low=90, loops=[
        (A('56856_65036'), 13, 24, dict(cross=2.5, even=0.3, swell=3)), (A('66662_77078'), 8, 22, dict(cross=2.5, even=0.3, swell=3))]),
    'water-slap': dict(what='one wave on a quay wall: `water.slap`', low=120, quiet=8, fade=(0.05, 0.35), cuts=each(
        A('56856_65036'), (9.0, 9.9), (67.9, 68.9), (79.9, 81.2), (143.3, 144.4), (162.8, 164.0), (172.3, 173.6), (179.3, 180.3), (241.1, 243.0), (269.1, 270.3))),
    'boat-engine': dict(kbps=40, what='engine of a canal boat: `boat.engine`', low=30, high=7000, cross=1.2, match=0.25, even=0.6, loops=[
        (F(398416), 1.6, 7.0), (F(55050), 0.5, 6.5)]),
    'boat-ship': dict(kbps=32, what='diesel of a river ship: `boat.cargo`', low=28, high=6000, even=0.8, cross=2.5, loops=[(A('58944_67644'), 76, 14)]),
    'boat-horn': dict(what='horns of ships: `boat.horn`', low=80, quiet=12, fade=(0.03, 0.5), cuts=[
        (F(377496), 0.8, 2.9), (F(377496), 3.85, 5.8), (F(420716), 0.05, 5.2)]),
    'boat-horn-deep': dict(what='horn of a big ship: `boat.horn.deep`', low=40, quiet=12, fade=(0.05, 0.9), cuts=[
        (F(398415), 0.25, 5.4), (F(377496), 7.45, 9.2, dict(rate=0.62))]),
    'halyards': dict(kbps=40, what='halyards rattling on the masts of a marina: `boat.halyards`', low=350, loops=[(A('19895_23154'), 60, 22, dict(cross=3))]),
    'splash': dict(what='something heavy falling into water: `player.splash`', low=60, level=-13, fade=(0.003, 0.5), cuts=[(F(320330), 2.24, 5.3), (F(212143), 0.0, 1.5), (F(195877), 12.1, 14.2)]),

    # ---------------------------------------------------------------- weather
    'rain': dict(kbps=40, what='rain on a street: `rain`', low=150, loops=[(F(395937), 14.6, 12.5, dict(cross=2.5, even=0.5, swell=2)), (F(395937), 1.0, 10, dict(cross=2, even=0.5, swell=2))]),
    'rain-roof': dict(kbps=40, what='rain on a tin roof: `rain-roof`', low=150, loops=[(A('58678_67327'), 66, 22, dict(cross=3, even=0.4, swell=2))]),
    'rain-pipe': dict(kbps=32, what='water running down a drainpipe: `rain.pipe`', low=120, high=9000, loops=[(A('49556_56509'), 160, 14, dict(cross=2))]),
    'drip': dict(what='drops from a sill or a pipe: `drip`', low=350, quiet=12, level=-20, fade=(0.002, 0.05), cuts=[
        (F(394934), t, t + 0.16) for t in (0.8, 2.31, 3.97, 4.31, 5.89, 8.79, 9.99, 12.59)]),
    'thunder': dict(kbps=32, what='thunder: `thunder`', low=25, fade=(0.15, 1.6), cuts=[
        (F(434352), 4.6, 12.0), (F(394071), 1.6, 9.0), (F(243757), 4.2, 15.0), (F(418084), 3.6, 11.0)]),
    'leaves': dict(kbps=32, what='wind in trees, a breeze and a strong wind: `amb.leaves`', low=150, loops=[
        (A('45007_51137'), 104, 24, dict(cross=3, even=0.3, swell=3)), (A('21474_24981'), 131, 24, dict(cross=3, even=0.3, swell=3))]),
    'wind': dict(kbps=32, what='gusts round a corner: `wind`', low=50, loops=[(F(182899), 0.3, 7.0, dict(cross=1.8, even=0.4)), (F(182910), 0.3, 8.0, dict(cross=2.0, even=0.4))]),

    # ---------------------------------------------------------------- steps
    'step-asphalt': dict(what='footsteps on asphalt: `step.asphalt`', low=70, quiet=14, level=-24, fade=(0.002, 0.08), cuts=
        hits(F(272380), 0.26, 1.50, 2.055, 2.545, 3.04) + hits(F(431902), 0.24, 1.125, 1.675, 2.215, 2.775, 3.30)),
    'step-slabs': dict(what='footsteps on granite slabs: `step.slabs`', low=70, quiet=10, level=-24, fade=(0.002, 0.08), cuts=
        hits(F(427684), 0.3, 0.57, 1.25, 1.64, 2.74, 3.82, 5.44, 7.53, 8.04)),
    'step-setts': dict(what='footsteps on setts: `step.setts`', low=60, quiet=8, level=-24, fade=(0.002, 0.08), cuts=
        [(F(422756), 0.02, 0.24), (F(422756), 0.49, 0.62), (F(422762), 0.0, 0.2), (F(422762), 0.33, 0.52)] + hits(F(118985), 0.25, 3.93, 5.08, 5.69, 3.30)),
    'step-wet': dict(what='footsteps on wet pavement: `step.wet`', low=90, quiet=12, level=-24, fade=(0.002, 0.08), cuts=
        hits(F(173596), 0.24, 2.07, 2.98, 4.73, 5.96, 7.31, 8.78) + hits(F(404472), 0.3, 0.82, 1.40, 1.96, 5.24)),
    'step-gravel': dict(what='footsteps on gravel: `step.gravel`', low=120, quiet=12, level=-23, fade=(0.01, 0.1), cuts=
        each(F(364702), (0.36, 0.7), (0.9, 1.24), (1.57, 1.88), (2.13, 2.48), (4.04, 4.42)) + each(F(419931), (0.65, 1.15), (5.25, 5.68), (5.82, 6.2))),
    'step-grass': dict(what='footsteps on grass: `step.grass`', low=150, quiet=12, level=-25, fade=(0.02, 0.12), cuts=
        each(F(429802), (2.65, 3.12), (3.2, 3.56), (4.8, 5.05), (5.5, 6.02), (6.19, 6.45), (6.77, 7.05), (7.57, 7.9))),
    'step-earth': dict(what='footsteps on trodden earth: `step.earth`', low=80, quiet=10, level=-25, fade=(0.01, 0.12), cuts=
        each(F(431893), (0.03, 0.42), (0.64, 1.0), (1.31, 1.66), (2.58, 3.0), (3.87, 4.24), (4.5, 4.78), (6.97, 7.32))),
    'step-metal': dict(what='footsteps on a metal deck: `step.metal`', low=90, quiet=10, level=-23, fade=(0.002, 0.15), cuts=
        [(F(421134), 0.0, 0.36), (F(392303), 0.84, 1.33), (F(392303), 1.69, 2.1), (F(392303), 2.23, 2.8), (F(392303), 3.01, 3.45)]),
    'step-wood': dict(what='footsteps on planks: `step.wood`', low=50, quiet=12, level=-23, fade=(0.003, 0.12), cuts=
        each(F(275252), (0.77, 1.12), (1.34, 1.85), (2.69, 3.08), (4.6, 5.0), (5.26, 5.68), (5.88, 6.26), (6.5, 6.95))),
    'step-water': dict(what='steps in a puddle: `step.water`', low=150, quiet=12, level=-22, fade=(0.004, 0.15), cuts=
        each(F(249911), (1.38, 1.95), (3.84, 4.25), (4.48, 4.9), (5.22, 5.62), (5.81, 6.25), (6.39, 6.8))),
    'step-snow': dict(what='steps in snow: `step.snow`', low=200, quiet=12, level=-24, fade=(0.02, 0.1), cuts=
        each(F(231852), (1.1, 1.62), (1.77, 2.2), (2.44, 2.8), (3.92, 4.5), (4.6, 4.95), (5.28, 5.74)) + each(F(262699), (0.98, 1.4), (3.48, 3.78))),
    'step-slush': dict(what='steps in slush: `step.slush`', low=150, quiet=12, level=-24, fade=(0.003, 0.12), cuts=
        each(F(48248), (0.1, 0.36), (0.58, 0.9), (1.03, 1.32), (1.53, 1.75), (2.0, 2.3), (3.58, 3.84), (4.67, 4.95))),
    'land': dict(what='a person landing after a jump: `player.land`', low=45, quiet=10, level=-19, fade=(0.003, 0.15), cuts=[(F(422419), 0.12, 0.7), (F(346692), 0.42, 1.1), (F(346694), 0.4, 1.1)]),

    # ---------------------------------------------------------------- the street and its houses
    'far-traffic': dict(kbps=32, what='the far hum of a city, a wide motorway behind the houses (Moscow): `amb.city`, `amb.night`', low=35, high=2000, loops=[(A('43321_49366'), 46, 30, dict(cross=4, even=0.4, swell=3))]),
    'near-traffic': dict(kbps=32, what='traffic of an avenue in the evening (Nizhny Novgorod): `amb.traffic`', low=40, weave=[
        dict(seconds=24, parts=[(A('57761_66127'), 120.5, 131.0), (A('57761_66127'), 225.5, 235.5)], grain=3.5, swell=2),
        dict(seconds=24, parts=[(A('57761_66127'), 67.0, 81.5), (A('57761_66127'), 257.0, 279.0)], grain=3.5, swell=2)]),
    'courtyard': dict(kbps=32, what='a quiet yard among houses in the evening (Moscow): `amb.courtyard`', low=60, high=7000, loops=[(A('71364_83257'), 26, 36, dict(cross=4, even=0.5, swell=3))]),
    'door': dict(kbps=40, what='the melody of an entry-phone and a heavy door (Russia), doors of houses: `door.entry`', low=70, quiet=8, fade=(0.02, 0.4), cuts=[
        (F(333036), 0.0, 9.55), (F(333036), 7.1, 9.55), (F(333035), 0.1, 3.4), (F(406197), 0.25, 2.2), (F(324504), 0.95, 2.9)]),
    'suitcase': dict(kbps=32, what='a suitcase on wheels: `suitcase.pass`', low=90, fade=(2.0, 2.5), cuts=[
        (A('63140_72648'), 36.0, 44.0), (A('63140_72648'), 44.0, 52.0), (A('63140_72648'), 52.0, 60.0)]),
    'bike-bell': dict(what='bicycle bells: `bike.bell`', low=1000, quiet=10, fade=(0.003, 0.4), cuts=[
        (F(168709), 0.0, 1.5), (F(383594), 0.03, 1.6), (F(383631), 0.0, 1.5), (F(383601), 0.0, 1.2), (F(323128), 0.0, 1.8), (F(267900), 0.0, 1.8)]),
    'crossing': dict(what='the ticking of a pedestrian signal: `crossing.signal`', low=2200, high=9000, quiet=18, loops=[
        (A('17964_20871'), 60.2, 5.98, dict(cross=0.25, match=0.2))]),
    'shovel': dict(what='clearing snow with a shovel: `snow.shovel`', low=150, quiet=10, fade=(0.03, 0.25), cuts=each(
        'ia-snow-shovel', (4.15, 5.8), (7.4, 8.85), (10.2, 11.95), (15.5, 17.5), (18.9, 20.45), (20.95, 22.45), (23.65, 24.95))),
    'crockery': dict(what='cups and plates of a café: `cafe.crockery`', low=700, quiet=10, level=-19, fade=(0.004, 0.2), cuts=[
        (F(389432), 0.05, 1.0), (F(394911), 1.05, 2.7), (F(394911), 3.05, 3.95), (F(418513), 1.95, 3.6), (F(406428), 0.0, 0.45)]),
    'bottles': dict(what='bottles falling into a container: `bottle.bank`', low=250, fade=(0.01, 0.3), cuts=[
        (F(141680), 0.68, 4.5), (F(141680), 5.25, 7.9), (F(141680), 14.45, 18.4)]),
    'playground': dict(kbps=32, what='children on a playground, far away: `playground`', low=300, high=5000, quiet=6, loops=[(A('41274_47091'), 84, 24, dict(cross=2.5, even=0.3, swell=3))]),
    'metro-hall': dict(kbps=32, what='platform hall of the metro (Nevsky Prospekt station): `metro.hall`', low=45, loops=[(A('30738_35351'), 299, 22, dict(cross=3))]),

    # ---------------------------------------------------------------- bells
    'bell-big': dict(high=1800, what='one stroke of a big bell (a smaller one, slowed): `bell.big`', low=100, quiet=8, fade=(0.002, 5), rate=0.45, cuts=[(F(57070), 1.05, 7.5)]),
    'bell-middle': dict(what='one stroke of a middle bell: `bell.middle`', low=120, quiet=8, fade=(0.002, 2.5), rate=0.663, cuts=[(F(219054), 21.02, 24.8)]),
    'bell-small': dict(what='strokes of a small bell: `bell.small`', low=250, quiet=14, fade=(0.002, 0.7), cuts=each(F(394657), (1.11, 3.5), (3.66, 5.7), (5.85, 7.75), (7.9, 9.8), (11.83, 14.9))),
    'bell-peal': dict(what='ringing before the liturgy at St Catherine\'s on Vasilyevsky Island: `bells.trezvon`', low=90, loops=[(A('74230_86868'), 9, 32, dict(cross=3))]),

    # ---------------------------------------------------------------- music in the street
    'music-violin': dict(what='J. S. Bach, Adagio of the sonata BWV 1001: `busker.violin`', kbps=40, low=150, cross=0.5, loops=[('ia-bach-violin', 0.2, 61.6)]),
    'music-guitar': dict(kbps=40, what='a guitarist playing a piece of his own: `busker.guitar`', low=85, tilt=[[115, -9, 0.7]], cross=0.5, loops=[('ia-oxley-guitar', 24.0, 48.9)]),
    'music-accordion': dict(what='I. Ivanovici, Danube Waves, a disc of about 1914: `busker.accordion`', kbps=32, low=120, high=5200, cross=0.5, loops=[('ia-danube-waves', 16.4, 58.4)]),
    'music-sax': dict(what='R. Wiedoeft, Saxophobia, a disc of 1920: `busker.sax`', kbps=32, low=150, high=5500, cross=0.4, quiet=6, loops=[('ia-saxophobia', 11.0, 62.0)]),
    'music-flute': dict(what='a recorder player improvising: `busker.flute`', low=300, cross=0.3, loops=[(F(324085), 0.05, 22.5)]),
    'music-brass': dict(what='J. Strauss I, Radetzky March, a disc of 1907: `busker.brass`', kbps=32, low=140, high=5000, cross=0.4, quiet=6, loops=[('ia-radetzky', 49.3, 50.5)]),
    'music-band': dict(kbps=40, what='a band improvising a slow blues, their own: `busker.band`', low=70, tilt=[[100, -8, 0.8]], cross=0.5, loops=[('ia-guitar-moods', 5.0, 46.1)]),
    'music-piano': dict(kbps=40, what='F. Chopin, Waltz op. 34 no. 2, somebody playing at an open window: `window.piano`', low=70, high=6000, cross=0.5, loops=[('ia-chopin-waltz', 27.9, 42.6)]),
}
FILES = {k: v for k, v in FILES.items() if v.get('cuts') or v.get('loops') or v.get('weave')}
