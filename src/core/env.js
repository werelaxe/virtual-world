/**
 * Shared environment state (`ctx.env`): clock, sun and moon, light colours, fog, wind, weather.
 *
 * The core owns the clock and the astronomy: every frame `advance(dt)` moves the clock (unless it is locked)
 * and recomputes `sunDir`, `moonDir`, `lightDir`, `sunAltitude` and `night` for the city's latitude.
 * Everything that is a matter of *look* (colours, intensities, fog, weather) only has daytime defaults here;
 * the sky / weather systems drive those fields. Other systems read them.
 *
 * `env.uniforms` holds shared uniform objects for shaders. Vector and colour uniforms share the very objects
 * exposed as `env.sunDir`, `env.fogColor`, ...; scalar fields (`env.night`, `env.rain`, ...) are accessors
 * that read and write the uniform value, so state and uniforms can never disagree. Hand the uniform objects
 * to materials by reference:
 *
 * ```js
 * extendMaterial(material, { id: 'wet', uniforms: { uWetness: ctx.env.uniforms.uWetness }, ... });
 * ```
 */
import { Vector3, Vector4, Color } from 'three';
import { sunPosition, skyDirection, smoothstep, DEG2RAD } from './geo.js';

const _pos = { azimuth: 0, altitude: 0 };

export class Env {
  /**
   * @param {Object} [opts]
   * @param {number} [opts.lat] latitude used for the sun path (default Saint Petersburg)
   * @param {number} [opts.lon]
   * @param {number} [opts.timezoneOffsetHours] offset of the local clock from UTC
   */
  constructor(opts = {}) {
    this.lat = opts.lat !== undefined ? opts.lat : 59.94;
    this.lon = opts.lon !== undefined ? opts.lon : 30.32;
    this.timezoneOffsetHours = opts.timezoneOffsetHours !== undefined ? opts.timezoneOffsetHours : 3;

    /** Local clock time in hours, [0, 24). Set it with `setTime` when you jump. */
    this.time = 13;
    /** Day of the year, 1..365. Default 172 (June 21: white nights). */
    this.dayOfYear = 172;
    /** Game seconds per real second. 0 freezes the clock. The sky system sets this from its settings. */
    this.timeScale = 0;
    /** True in screenshot mode: `advance` never moves the clock, whatever `timeScale` says. */
    this.clockLocked = false;
    /** When false the core stops recomputing sun and moon (a system wants full control). */
    this.autoSun = true;

    /** Unit vector towards the sun (world space). */
    this.sunDir = new Vector3(0, 1, 0);
    /** Unit vector towards the moon. */
    this.moonDir = new Vector3(0, -1, 0);
    /** Unit vector towards the dominant light: the sun while it is up, otherwise the moon. */
    this.lightDir = new Vector3(0, 1, 0);
    /** Sun altitude above the horizon, radians. */
    this.sunAltitude = Math.PI / 4;
    /** Sun azimuth, compass radians. */
    this.sunAzimuth = Math.PI;

    /**
     * The scene lights, set by the system that owns them (sky / lighting); null until then.
     * `sunLight` is the directional light along `lightDir` (it stands in for the moon at night).
     * @type {import('three').DirectionalLight|null}
     */
    this.sunLight = null;
    /** @type {import('three').HemisphereLight|null} */
    this.hemiLight = null;

    /** Colour of the dominant directional light: sunlight by day, moonlight at night (linear). */
    this.sunColor = new Color(1.0, 0.96, 0.9);
    /** Sky colour of the hemisphere light (linear). */
    this.ambientSky = new Color(0.62, 0.74, 0.95);
    /** Ground bounce colour of the hemisphere light (linear). */
    this.ambientGround = new Color(0.42, 0.4, 0.37);
    /** Sky colour straight up (linear). */
    this.skyZenith = new Color(0.16, 0.36, 0.72);
    /** Sky colour at the horizon (linear); fog blends towards it. */
    this.skyHorizon = new Color(0.66, 0.78, 0.9);
    /** Fog colour (linear). */
    this.fogColor = new Color(0.66, 0.78, 0.9);
    /** Sky colour low over the horizon on the sun's side (linear); equals `skyHorizon` under a high sun. */
    this.skyHorizonSun = new Color(0.66, 0.78, 0.9);
    /** Colour of the glow at the horizon under the sun: sunset, dawn, the White Nights (linear). */
    this.skyGlow = new Color(1.0, 0.7, 0.45);
    /**
     * Shape of the sky gradient: x exponent of the horizon band, y exponent of the low glow band, z how
     * tightly both keep to the sun's azimuth, w amount of the glow (0..1). See `#include <vw_sky>`.
     */
    this.skyShape = new Vector4(3, 6, 2, 0);
    /** Fog colour looking towards the sun's azimuth (linear); the fog blends to it by view direction. */
    this.fogSunColor = new Color(0.66, 0.78, 0.9);
    /** xy: unit horizontal vector towards the sun (world x, z); z: azimuth exponent; w: amount 0..1. */
    this.fogSun = new Vector4(0, -1, 2, 0);
    /** Wind velocity in world space, m/s (y is 0). */
    this.wind = new Vector3(2.5, 0, 1.0);

    /**
     * Shared uniform objects. Never replace these objects, only write to `.value`.
     * uTime: seconds since start. uSunDir / uMoonDir / uLightDir: unit vectors towards the body.
     * uSunColor, uAmbientSky, uAmbientGround, uSkyZenith, uSkyHorizon, uFogColor: linear colours.
     * uSunIntensity, uAmbientIntensity: light strengths. uNight: 0 day .. 1 night. uFogDensity: FogExp2 density.
     * uWind: wind velocity (m/s). uRain, uSnow, uWetness, uCloudCover: 0..1.
     * uSkyDark: 0 bright sky .. 1 night sky. uLampsOn: 0..1 street lamps. uWindowLight: share of lit windows.
     * uExposure: automatic exposure factor of the final image. uSkyHorizonSun, uSkyGlow, uSkyShape,
     * uFogSunColor, uFogSun: see the fields of the same names.
     */
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: this.sunDir },
      uMoonDir: { value: this.moonDir },
      uLightDir: { value: this.lightDir },
      uSunColor: { value: this.sunColor },
      uSunIntensity: { value: 3.0 },
      uAmbientSky: { value: this.ambientSky },
      uAmbientGround: { value: this.ambientGround },
      uAmbientIntensity: { value: 1.5 },
      uSkyZenith: { value: this.skyZenith },
      uSkyHorizon: { value: this.skyHorizon },
      uNight: { value: 0 },
      uFogColor: { value: this.fogColor },
      uFogDensity: { value: 0.00012 },
      uWind: { value: this.wind },
      uRain: { value: 0 },
      uSnow: { value: 0 },
      uWetness: { value: 0 },
      uCloudCover: { value: 0.3 },
      uSkyDark: { value: 0 },
      uLampsOn: { value: 0 },
      uWindowLight: { value: 0 },
      uExposure: { value: 1 },
      uSkyHorizonSun: { value: this.skyHorizonSun },
      uSkyGlow: { value: this.skyGlow },
      uSkyShape: { value: this.skyShape },
      uFogSunColor: { value: this.fogSunColor },
      uFogSun: { value: this.fogSun },
    };

    this.updateSun();
  }

  /** Seconds since the engine started (sum of clamped frame times); the value of `uTime`. */
  get elapsed() {
    return this.uniforms.uTime.value;
  }
  set elapsed(v) {
    this.uniforms.uTime.value = v;
  }

  /** Strength of the sun light (three.js light intensity). */
  get sunIntensity() {
    return this.uniforms.uSunIntensity.value;
  }
  set sunIntensity(v) {
    this.uniforms.uSunIntensity.value = v;
  }

  /** Strength of the hemisphere light. */
  get ambientIntensity() {
    return this.uniforms.uAmbientIntensity.value;
  }
  set ambientIntensity(v) {
    this.uniforms.uAmbientIntensity.value = v;
  }

  /** 0 by day, 1 at night; passes through 0..1 during twilight. Lamps and windows key off this. */
  get night() {
    return this.uniforms.uNight.value;
  }
  set night(v) {
    this.uniforms.uNight.value = v;
  }

  /** Density of the exponential-squared fog (`1 - exp(-(density * distance)^2)`). */
  get fogDensity() {
    return this.uniforms.uFogDensity.value;
  }
  set fogDensity(v) {
    this.uniforms.uFogDensity.value = v;
  }

  /** Rain intensity 0..1. */
  get rain() {
    return this.uniforms.uRain.value;
  }
  set rain(v) {
    this.uniforms.uRain.value = v;
  }

  /** Snow intensity 0..1. */
  get snow() {
    return this.uniforms.uSnow.value;
  }
  set snow(v) {
    this.uniforms.uSnow.value = v;
  }

  /** How wet the surfaces are, 0..1 (lags behind rain). */
  get wetness() {
    return this.uniforms.uWetness.value;
  }
  set wetness(v) {
    this.uniforms.uWetness.value = v;
  }

  /** Cloud cover 0..1. */
  get cloudCover() {
    return this.uniforms.uCloudCover.value;
  }
  set cloudCover(v) {
    this.uniforms.uCloudCover.value = v;
  }

  /**
   * How dark the sky is: 0 by day and through the White Nights .. 1 at full night. It is
   * `smoothstep(-5°, -14°, sun altitude)` (life.md §9.2): drive sky brightness, stars and exposure from this,
   * never from `night`, which is only for switching lamps.
   */
  get skyDark() {
    return this.uniforms.uSkyDark.value;
  }
  set skyDark(v) {
    this.uniforms.uSkyDark.value = v;
  }

  /**
   * Street lamps, 0 off .. 1 fully lit. They switch when the sun passes -2° and take about half a degree of
   * sun travel (3-4 minutes) to warm up (life.md §9.1, §10.1).
   */
  get lampsOn() {
    return this.uniforms.uLampsOn.value;
  }
  set lampsOn(v) {
    this.uniforms.uLampsOn.value = v;
  }

  /**
   * Share of residential windows that are lit right now, 0..0.7 (life.md §10.5: by clock hour, halved in the
   * White Nights, zero in daylight except under a heavy winter overcast). Written by the lighting system.
   */
  get windowLight() {
    return this.uniforms.uWindowLight.value;
  }
  set windowLight(v) {
    this.uniforms.uWindowLight.value = v;
  }

  /**
   * Automatic exposure factor (about 1 by day, up to about 1.8 on a dark night). The final image is
   * `tone map(colour * render.exposure * exposure)`. Written by the lighting system.
   */
  get exposure() {
    return this.uniforms.uExposure.value;
  }
  set exposure(v) {
    this.uniforms.uExposure.value = v;
  }

  /** Wind speed in m/s (length of `wind`). */
  get windSpeed() {
    return Math.hypot(this.wind.x, this.wind.z);
  }

  /**
   * Jump the clock to a time of day and recompute the sun. Works even when the clock is locked.
   * @param {number} hours any number; wrapped to [0, 24)
   */
  setTime(hours) {
    if (!Number.isFinite(hours)) return;
    this.time = ((hours % 24) + 24) % 24;
    if (this.autoSun) this.updateSun();
  }

  /**
   * Called by the engine at the start of every frame.
   * @param {number} dt clamped frame time, seconds
   */
  advance(dt) {
    this.uniforms.uTime.value += dt;
    if (!this.clockLocked && this.timeScale !== 0) {
      this.time = (((this.time + (dt * this.timeScale) / 3600) % 24) + 24) % 24;
    }
    if (this.autoSun) this.updateSun();
  }

  /** Recompute sun, moon, dominant light and `night` from the clock. */
  updateSun() {
    sunPosition(this.lat, this.lon, this.dayOfYear, this.time, this.timezoneOffsetHours, _pos);
    this.sunAltitude = _pos.altitude;
    this.sunAzimuth = _pos.azimuth;
    skyDirection(_pos.azimuth, _pos.altitude, this.sunDir);
    // A full moon stand-in: where the sun is half a day and half a year away. A sky system may refine it.
    sunPosition(this.lat, this.lon, ((this.dayOfYear + 181) % 365) + 1, (this.time + 12) % 24, this.timezoneOffsetHours, _pos);
    skyDirection(_pos.azimuth, Math.max(_pos.altitude, 12 * DEG2RAD), this.moonDir);
    if (this.sunAltitude > -4 * DEG2RAD) this.lightDir.copy(this.sunDir);
    else this.lightDir.copy(this.moonDir);
    if (this.lightDir.y < 0.03) {
      // Keep the light slightly above the horizon so that shadows stay finite at sunrise and sunset.
      this.lightDir.y = 0.03;
      this.lightDir.normalize();
    }
    this.night = 1 - smoothstep(-6 * DEG2RAD, 1 * DEG2RAD, this.sunAltitude);
    this.skyDark = smoothstep(-5 * DEG2RAD, -14 * DEG2RAD, this.sunAltitude);
    this.lampsOn = 1 - smoothstep(-2.5 * DEG2RAD, -2 * DEG2RAD, this.sunAltitude);
  }
}
