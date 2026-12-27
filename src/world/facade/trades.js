/**
 * Who trades behind a shop window (DOM-free, pure): the tenants of the shop runs of a street front, so that the
 * interior the facade shader draws behind the glass (material.js `facShop`) agrees with the sign the signage
 * system hangs over it.
 *
 * The rules are those of src/world/signage/place.js `signWall`: a run is a row of shop windows and shop doors with
 * piers under 1.8 m between them; the Pois of the data take their run (several share it, split at the midpoints
 * between them), the rest get an invented trade of street.md 4.3 from the same random stream.
 */
import { rng, hashFloat } from '../../core/rng.js';
import { INVENTED_TRADES } from '../signage/text.js';

/** Interiors known to the shader (4 bits of `aWin.w` of a shop window or shop door). */
export const TRADE_GOODS = 0; // hardware, houseware and whatever has no interior of its own: small things on glass shelves
export const TRADE_FOOD = 1;
export const TRADE_CLOTHES = 2;
export const TRADE_FLOWERS = 3;
export const TRADE_BOOKS = 4;
export const TRADE_PHARMACY = 5;
export const TRADE_CAFE = 6;
export const TRADE_BANK = 7; // banks, offices, agencies
export const TRADE_VACANT = 8;
export const TRADE_BEAUTY = 9; // hairdressers, beauty, dentists, tattoo
export const TRADE_BAKERY = 10;
export const TRADE_LOBBY = 11; // hotels, hostels, museums, theatres
export const TRADE_SHOES = 12; // shoes, bags, jewellery
export const TRADE_GIFTS = 13; // souvenirs, toys, crafts: nesting dolls, painted trays and shawls (street.md 4.5)
export const TRADE_PHONES = 14; // phones, electronics and their repair: screens on the wall, handsets on a white table

/**
 * How deep the leaf of a shop door and the glass of a shop window stand in the wall at the near level, metres
 * (elements/openings.js): what the signage system puts on the glass (signage/shopfront.js) stands there too.
 */
export const SHOP_DOOR_RECESS = 0.18;
export const SHOP_GLASS_RECESS = 0.14;

const RULES = [
  [/^(vacant|shop:vacant)$/, TRADE_VACANT],
  [/^(shop:(gift|souvenir|toys|games|craft|collector|religion|pottery|party)|craft:(pottery|handicraft))/, TRADE_GIFTS],
  [/^(shop:(mobile_phone|electronics|computer|photo|camera|hifi|radiotechnics|electrical|telecommunication|video_games|appliance)|craft:(electronics_repair|photographer))/, TRADE_PHONES],
  [/^shop:(bakery|pastry|confectionery|chocolate)/, TRADE_BAKERY],
  [/^shop:(supermarket|convenience|alcohol|wine|beverages|tea|coffee|deli|greengrocer|butcher|seafood|cheese|dairy|food|farm|kiosk|general|variety_store|chemist|cosmetics|perfumery|pet|tobacco|e-cigarette|health_food|spices|nuts)/, TRADE_FOOD],
  // a cobbler, a key cutter and a parcel pick-up point are a counter in a plain room, like an agency
  [/^(shop:(shoe_repair|outpost)|craft:(shoemaker|key_cutter|watchmaker))/, TRADE_BANK],
  [/^(shop:(shoes|bag|jewelry|watches|leather|fashion_accessories)|craft:jeweller)/, TRADE_SHOES],
  [/^(shop:(clothes|boutique|fashion|fabric|tailor|second_hand|wedding|underwear|baby_goods|sports|outdoor|department_store|mall|curtain|sewing)|craft:(tailor|dressmaker))/, TRADE_CLOTHES],
  [/^shop:(florist|garden_centre|plant)/, TRADE_FLOWERS],
  [/^shop:(books|stationery|newsagent|antiques|art|frame|music|musical_instrument|video)/, TRADE_BOOKS],
  [/^(amenity:pharmacy|shop:(optician|medical_supply|hearing_aids))/, TRADE_PHARMACY],
  [/^amenity:(cafe|restaurant|bar|pub|fast_food|ice_cream|food_court|nightclub|hookah_lounge)/, TRADE_CAFE],
  [/^(shop:(hairdresser|beauty|massage|tattoo|cosmetic)|amenity:(dentist|doctors|clinic|veterinary)|leisure:)/, TRADE_BEAUTY],
  [/^(amenity:(bank|bureau_de_change|post_office)|office|shop:(copyshop|travel_agency|ticket|lottery|bookmaker|money_lender|pawnbroker|dry_cleaning|laundry|estate_agent))/, TRADE_BANK],
  [/^(tourism|amenity:(cinema|theatre))/, TRADE_LOBBY],
];

/**
 * The interior behind the glass of a trade.
 * @param {string} kind `Poi.k` or a name of `INVENTED_TRADES`
 * @returns {number} TRADE_*
 */
export function tradeOf(kind) {
  const k = String(kind || '');
  for (const [re, t] of RULES) if (re.test(k)) return t;
  return TRADE_GOODS;
}

/** Trades of the few shop runs without a sign: mostly plain goods, some empty premises. */
const UNSIGNED = [[TRADE_GOODS, 0.3], [TRADE_BANK, 0.2], [TRADE_VACANT, 0.25], [TRADE_CLOTHES, 0.1], [TRADE_BOOKS, 0.15]];

/**
 * Give every shop window and shop door of a planned segment its tenant: `o.trade` (TRADE_*), `o.tenant` (a number
 * 1..255 of the tenant, the same on all its windows) and `o.nth` (0.. the place of the window in the tenant's row).
 * @param {number} bid building id
 * @param {Object} seg planned segment (plan.js): reads `open`, `tenants` ([{u, k}] from the Pois) and `tierA`
 */
export function assignTrades(bid, seg) {
  const runs = [];
  for (const o of seg.open) {
    if (o.type !== 4 && o.type !== 5) continue; // COL_SHOP, COL_SHOPDOOR
    const last = runs[runs.length - 1];
    if (last && o.x0 - last.x1 < 1.8) {
      last.x1 = Math.max(last.x1, o.x1);
      last.open.push(o);
    } else runs.push({ x0: o.x0, x1: o.x1, open: [o], ten: [] });
  }
  if (!runs.length) return;
  for (const t of seg.tenants || []) {
    let run = null;
    let rd = 3;
    for (const r of runs) {
      const d = t.u < r.x0 ? r.x0 - t.u : t.u > r.x1 ? t.u - r.x1 : 0;
      if (d < rd) {
        rd = d;
        run = r;
      }
    }
    if (run) run.ten.push(t);
  }
  for (const run of runs) {
    const ten = run.ten.sort((p, q) => p.u - q.u);
    if (!ten.length) {
      // the same stream as signage/place.js: the sign over the run names this trade
      const r = rng('signage.invent', bid, Math.round(run.x0 * 10));
      if (r.chance(0.9)) {
        const w = INVENTED_TRADES.map(([k, p]) => (seg.tierA && /books|gift/.test(k) ? p * 2.5 : p));
        ten.push({ u: (run.x0 + run.x1) / 2, trade: tradeOf(INVENTED_TRADES[r.weighted(w)][0]) });
      } else ten.push({ u: (run.x0 + run.x1) / 2, trade: UNSIGNED[r.weighted(UNSIGNED.map((q) => q[1]))][0] });
    }
    const count = new Array(ten.length).fill(0);
    for (const o of run.open) {
      const c = (o.x0 + o.x1) / 2;
      let i = 0;
      while (i + 1 < ten.length && c > (ten[i].u + ten[i + 1].u) / 2) i++;
      const t = ten[i];
      o.trade = t.trade !== undefined ? t.trade : tradeOf(t.k);
      o.tenant = 1 + Math.floor(hashFloat('tenant', bid, seg.key, Math.round(run.x0 * 10), i) * 254.99);
      o.nth = count[i]++;
    }
  }
}
