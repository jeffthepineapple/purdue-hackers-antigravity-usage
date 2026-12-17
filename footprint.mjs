// A joke with a straight face. Every constant below has a source, and the whole estimate
// scales Google's published Gemini numbers to the community's token counts.
//
// Google, "Measuring the environmental impact of delivering AI at Google Scale" (Aug 2025):
// https://arxiv.org/abs/2508.15734 . The median Gemini Apps text prompt in May 2025 used
// 0.24 Wh, 0.26 mL of water and 0.03 g CO2e (market-based). Google publishes no token count
// for that prompt, so the energy per token is a back-solve and carries a wide band.

export const GOOGLE_PROMPT_WH = 0.24;
export const GOOGLE_PROMPT_ML = 0.26;
export const GOOGLE_PROMPT_G_MARKET = 0.03;

// Prompt size that makes Google's 0.24 Wh match its monthly token count, per CrbonFree
// (https://crbonfree.com/blog/how-much-energy-does-gemini-use): 1,100 to 2,700 tokens.
// Watershed's open framework assumes about 500. Those three give the uncertainty band.
export const PROMPT_TOKENS = { best: 1100, fewer: 500, more: 2700 };

// Relative energy per token kind, from CrbonFree methodology v1.2 Gemini Flash tier:
// 0.08 J per input token, 0.5 J per output token, and a cached read at one tenth of input.
export const WEIGHTS = { input: 1, cache_read: 0.1, output: 6.25 };

// Where one median prompt's 0.24 Wh goes, from Table 1 of Google's paper. The rounded
// shares add to 101%, so they are normalised before use.
export const ENERGY_SPLIT = [
  ['Accelerators doing math', 58],
  ['Host CPU and RAM', 25],
  ['Idle spares on standby', 10],
  ['Data center overhead', 8],
];

// Location-based US grid mix Google uses for 2024: 345 g CO2e per kWh. Google's own headline
// figure is market-based, after clean energy purchases, and comes to 0.125 g per Wh with hardware.
export const G_CO2_PER_WH = 0.345;
export const G_CO2_PER_WH_MARKET = GOOGLE_PROMPT_G_MARKET / GOOGLE_PROMPT_WH;
export const ML_WATER_PER_WH = GOOGLE_PROMPT_ML / GOOGLE_PROMPT_WH;

// Things to measure the pile against. Each entry says where its factor comes from.
export const UNITS = {
  tvWatts: 96,            // Google: 0.24 Wh is "less than nine seconds" of TV, so about 96 W
  phoneWh: 15,            // a typical phone battery, 12 to 17 Wh
  kettleWhPerLiter: 93,   // 4.186 J/(g K) x 80 K x 1,000 g from 20 C to 100 C = 334.9 kJ
  iceCubeWh: 1.67,        // 18 g melted at 334 J/g = 6.0 kJ
  h100Watts: 700,         // NVIDIA H100 SXM board power
  flushLiters: 6,         // 1.6 gallon per flush toilet
  poolLiters: 2_500_000,  // Olympic pool
  dropLiters: 0.00005,    // Google: 0.26 mL is "about five drops"
  carGramsPerMile: 400,   // EPA, average passenger car
  treeGramsPerYear: 21_000, // one mature tree, about 21 kg CO2 per year
  balloonLiters: 14,      // 11 inch latex party balloon
  co2LitersPerGram: 0.555 // ideal gas at 25 C and 1 atm: 24.45 L/mol over 44.01 g/mol
};

const number = value => Number(value) || 0;

export function estimateFootprint(totals) {
  const input = number(totals?.input);
  const cache = number(totals?.cache_read);
  const output = number(totals?.output);
  const tokenEquivalents = input * WEIGHTS.input + cache * WEIGHTS.cache_read + output * WEIGHTS.output;
  const whPerEquivalent = GOOGLE_PROMPT_WH / PROMPT_TOKENS.best;
  const wh = tokenEquivalents * whPerEquivalent;
  const band = {
    low: tokenEquivalents * GOOGLE_PROMPT_WH / PROMPT_TOKENS.more,
    high: tokenEquivalents * GOOGLE_PROMPT_WH / PROMPT_TOKENS.fewer,
  };
  const splitTotal = ENERGY_SPLIT.reduce((sum, [, share]) => sum + share, 0);
  const parts = ENERGY_SPLIT.map(([label, share]) => ({ label, share: share / splitTotal, wh: wh * share / splitTotal }));
  const liters = wh * ML_WATER_PER_WH / 1000;
  const grams = wh * G_CO2_PER_WH;
  const gramsMarket = wh * G_CO2_PER_WH_MARKET;
  const u = UNITS;
  return {
    tokenEquivalents, whPerEquivalent, wh, band, parts, liters, grams, gramsMarket,
    lines: [
      { label: 'Input tokens', tokens: input, weight: WEIGHTS.input, equivalents: input * WEIGHTS.input },
      { label: 'Cache reads', tokens: cache, weight: WEIGHTS.cache_read, equivalents: cache * WEIGHTS.cache_read },
      { label: 'Output tokens', tokens: output, weight: WEIGHTS.output, equivalents: output * WEIGHTS.output },
    ],
    equivalents: {
      tvHours: wh / u.tvWatts,
      phoneCharges: wh / u.phoneWh,
      kettleLiters: wh / u.kettleWhPerLiter,
      iceCubes: wh / u.iceCubeWh,
      h100Hours: wh / u.h100Watts,
      flushes: liters / u.flushLiters,
      poolShare: liters / u.poolLiters,
      drops: liters / u.dropLiters,
      carMiles: grams / u.carGramsPerMile,
      treeYears: grams / u.treeGramsPerYear,
      balloons: grams * u.co2LitersPerGram / u.balloonLiters,
    },
  };
}
