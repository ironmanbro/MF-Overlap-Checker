// One-click case studies. Codes are real AMFI scheme codes (Direct plans) from public/data/schemes_master.json.
// The resulting numbers are computed live from holdings; none are hard-coded.
export const PRESETS = [
  {
    id: 'largecap-trap',
    label: 'Large-Cap Overlap Trap',
    blurb: 'Five popular large and flexi cap funds that mostly own the same blue chips.',
    funds: ['119018', '120465', '118825', '118955', '120662'], // HDFC LC, Axis LC, Mirae LC, HDFC Flexi, UTI Flexi
  },
  {
    id: 'core-satellite',
    label: 'Core & Satellite Mix',
    blurb: 'Large, flexi, mid, small and value: different parts of the market.',
    funds: ['119018', '122639', '119716', '125354', '118935'], // HDFC LC, PPFAS Flexi, SBI Mid, Axis Small, HDFC Value
  },
  {
    id: 'amc-bias',
    label: 'Single-AMC House Bias',
    blurb: 'Five SBI equity schemes. One fund house, one research view.',
    funds: ['119598', '119718', '119721', '119835', '119716'], // SBI LC, Flexi, L&M, Contra, Mid
  },
]
