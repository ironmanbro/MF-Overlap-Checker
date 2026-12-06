// ILLUSTRATIVE SAMPLE DATA ONLY.
// Fund names, AMC names, weights and "as of" dates are made up for demonstration.
// They are NOT real AMC disclosures. ISINs are listed from memory for well-known
// listed companies; verify against NSDL/exchange before relying on them.
// Upload real AMC monthly-portfolio files to analyse actual funds.

const S = {
  hdfcbank: ['HDFC Bank Ltd.', 'INE040A01034', 'Financial Services'],
  icicibank: ['ICICI Bank Ltd.', 'INE090A01021', 'Financial Services'],
  sbi: ['State Bank of India', 'INE062A01020', 'Financial Services'],
  axis: ['Axis Bank Ltd.', 'INE238A01034', 'Financial Services'],
  kotak: ['Kotak Mahindra Bank Ltd.', 'INE237A01036', 'Financial Services'],
  federal: ['The Federal Bank Ltd.', 'INE171A01029', 'Financial Services'],
  cub: ['City Union Bank Ltd.', 'INE491A01021', 'Financial Services'],
  kvb: ['Karur Vysya Bank Ltd.', 'INE036D01028', 'Financial Services'],
  cdsl: ['Central Depository Services (India) Ltd.', 'INE736A01011', 'Financial Services'],
  reliance: ['Reliance Industries Ltd.', 'INE002A01018', 'Oil, Gas & Consumable Fuels'],
  infosys: ['Infosys Ltd.', 'INE009A01021', 'Information Technology'],
  tcs: ['Tata Consultancy Services Ltd.', 'INE467B01029', 'Information Technology'],
  persistent: ['Persistent Systems Ltd.', 'INE262H01021', 'Information Technology'],
  mphasis: ['Mphasis Ltd.', 'INE356A01018', 'Information Technology'],
  kpit: ['KPIT Technologies Ltd.', 'INE04I401011', 'Information Technology'],
  birlasoft: ['Birlasoft Ltd.', 'INE836A01035', 'Information Technology'],
  airtel: ['Bharti Airtel Ltd.', 'INE397D01024', 'Telecommunication'],
  lt: ['Larsen & Toubro Ltd.', 'INE018A01030', 'Construction'],
  itc: ['ITC Ltd.', 'INE154A01025', 'Fast Moving Consumer Goods'],
  hul: ['Hindustan Unilever Ltd.', 'INE030A01027', 'Fast Moving Consumer Goods'],
  radico: ['Radico Khaitan Ltd.', 'INE944F01028', 'Fast Moving Consumer Goods'],
  maruti: ['Maruti Suzuki India Ltd.', 'INE585B01010', 'Automobile and Auto Components'],
  mm: ['Mahindra & Mahindra Ltd.', 'INE101A01026', 'Automobile and Auto Components'],
  sun: ['Sun Pharmaceutical Industries Ltd.', 'INE044A01036', 'Healthcare'],
  maxhc: ['Max Healthcare Institute Ltd.', 'INE027H01010', 'Healthcare'],
  titan: ['Titan Company Ltd.', 'INE280A01028', 'Consumer Durables'],
  trent: ['Trent Ltd.', 'INE849A01020', 'Consumer Services'],
  indhotels: ['The Indian Hotels Company Ltd.', 'INE053A01029', 'Consumer Services'],
  ntpc: ['NTPC Ltd.', 'INE733E01010', 'Power'],
  powergrid: ['Power Grid Corporation of India Ltd.', 'INE752E01010', 'Power'],
  tatasteel: ['Tata Steel Ltd.', 'INE081A01020', 'Metals & Mining'],
  hindalco: ['Hindalco Industries Ltd.', 'INE038A01020', 'Metals & Mining'],
  ultratech: ['UltraTech Cement Ltd.', 'INE481G01011', 'Construction Materials'],
  cummins: ['Cummins India Ltd.', 'INE298A01020', 'Capital Goods'],
  polycab: ['Polycab India Ltd.', 'INE455K01017', 'Capital Goods'],
  kaynes: ['Kaynes Technology India Ltd.', 'INE918Z01012', 'Capital Goods'],
  dixon: ['Dixon Technologies (India) Ltd.', 'INE935N01020', 'Consumer Durables'],
  voltas: ['Voltas Ltd.', 'INE226A01021', 'Consumer Durables'],
  bluestar: ['Blue Star Ltd.', 'INE472A01039', 'Consumer Durables'],
  godrejprop: ['Godrej Properties Ltd.', 'INE484J01027', 'Realty'],
  navin: ['Navin Fluorine International Ltd.', 'INE048G01026', 'Chemicals'],
}

const build = (rows) =>
  rows.map(([key, weightPct]) => {
    const [stockName, isin, sector] = S[key]
    return { stockName, isin, sector, weightPct }
  })

export const SAMPLE_FUNDS = [
  {
    fundName: 'Sample Large Cap Fund A (illustrative)',
    amcName: 'Sample AMC One',
    asOfDate: '2026-10-31',
    sourceUrl: 'https://example.com/sample-amc-one/portfolio-disclosure',
    holdings: build([
      ['hdfcbank', 9.4], ['icicibank', 8.1], ['reliance', 7.6], ['infosys', 5.2], ['airtel', 4.8],
      ['lt', 4.1], ['tcs', 3.9], ['itc', 3.6], ['sbi', 3.4], ['axis', 3.2], ['mm', 3.0],
      ['sun', 2.6], ['maruti', 2.4], ['hul', 2.1], ['titan', 2.0], ['ntpc', 1.8], ['ultratech', 1.6],
    ]),
  },
  {
    fundName: 'Sample Large Cap Fund B (illustrative)',
    amcName: 'Sample AMC Two',
    asOfDate: '2026-10-31',
    sourceUrl: 'https://example.com/sample-amc-two/portfolio-disclosure',
    holdings: build([
      ['hdfcbank', 9.9], ['icicibank', 8.7], ['reliance', 6.9], ['infosys', 4.6], ['airtel', 5.1],
      ['lt', 3.8], ['tcs', 3.1], ['hindalco', 3.3], ['trent', 2.9], ['kotak', 3.0], ['mm', 2.7],
      ['maxhc', 2.2], ['indhotels', 2.5], ['powergrid', 1.9], ['titan', 2.3], ['tatasteel', 1.7], ['federal', 1.5],
    ]),
  },
  {
    fundName: 'Sample Flexi Cap Fund (illustrative)',
    amcName: 'Sample AMC Three',
    asOfDate: '2026-10-31',
    sourceUrl: 'https://example.com/sample-amc-three/portfolio-disclosure',
    holdings: build([
      ['hdfcbank', 7.2], ['icicibank', 6.1], ['reliance', 4.4], ['infosys', 3.8], ['airtel', 3.5],
      ['sbi', 2.8], ['maxhc', 3.1], ['trent', 2.9], ['indhotels', 2.7], ['persistent', 2.6],
      ['cummins', 2.4], ['mm', 2.3], ['lt', 2.2], ['federal', 2.0], ['polycab', 1.9], ['hindalco', 1.8],
      ['godrejprop', 1.6],
    ]),
  },
  {
    fundName: 'Sample Mid Cap Fund (illustrative)',
    amcName: 'Sample AMC Four',
    asOfDate: '2026-10-31',
    sourceUrl: 'https://example.com/sample-amc-four/portfolio-disclosure',
    holdings: build([
      ['persistent', 3.9], ['maxhc', 3.7], ['indhotels', 3.5], ['federal', 3.4], ['trent', 3.2],
      ['cummins', 3.1], ['polycab', 3.0], ['mphasis', 2.8], ['godrejprop', 2.7], ['voltas', 2.5],
      ['dixon', 2.4], ['hindalco', 2.2], ['bluestar', 2.0], ['airtel', 1.8], ['kaynes', 1.6],
      ['navin', 1.5], ['icicibank', 1.4],
    ]),
  },
  {
    fundName: 'Sample Small Cap Fund (illustrative)',
    amcName: 'Sample AMC Five',
    asOfDate: '2026-10-31',
    sourceUrl: 'https://example.com/sample-amc-five/portfolio-disclosure',
    holdings: build([
      ['kaynes', 3.4], ['cdsl', 3.2], ['kpit', 3.0], ['radico', 2.9], ['birlasoft', 2.8],
      ['cub', 2.7], ['kvb', 2.6], ['navin', 2.5], ['bluestar', 2.4], ['dixon', 2.2],
      ['voltas', 2.1], ['polycab', 1.9], ['federal', 1.8], ['persistent', 1.6], ['mphasis', 1.5],
      ['cummins', 1.4], ['godrejprop', 1.3],
    ]),
  },
]
