/**
 * Fixtures shaped exactly like the ODR gold snapshots the API serves.
 *
 * Copied field-for-field from the builders that produce them
 * (`layer/shared/odr_institutional_gold.py::build_institutional_gold_snapshot`
 * and `odr_congressional_gold.py::build_congressional_gold_snapshot` in
 * sotm-report-lambda) so the cards are tested against the real contract, not a
 * convenient invention.
 */

export function institutionalMove(over: Record<string, unknown> = {}) {
  return {
    manager_cik: '0001350694',
    manager_name: 'Bridgewater Associates',
    manager_category: 'macro_hedge_fund',
    is_notable_manager: true,
    movement_type: 'add',
    cusip: '67066G104',
    current_shares: 1_200_000,
    previous_shares: 900_000,
    share_delta: 300_000,
    percent_delta: 0.3333333333,
    current_value_000s: 180_000,
    previous_value_000s: 135_000,
    rank_score: 300_000,
    source_url: 'https://www.sec.gov/Archives/edgar/data/1350694/0001350694-26-000001.txt',
    current_accession_number: '0001350694-26-000001',
    previous_accession_number: '0001350694-26-000000',
    ...over,
  }
}

export function institutionalSnapshot(over: Record<string, unknown> = {}) {
  const topAdds = [
    institutionalMove(),
    institutionalMove({
      manager_cik: '0002026053',
      manager_name: 'Pershing Square',
      manager_category: 'activist_hedge_fund',
      movement_type: 'new_position',
      current_shares: 2_500_000,
      previous_shares: 0,
      share_delta: 2_500_000,
      percent_delta: null,
      current_value_000s: 402_500,
      previous_value_000s: 0,
      rank_score: 2_500_000,
      source_url: 'https://www.sec.gov/Archives/edgar/data/2026053/0002026053-26-000004.txt',
    }),
  ]
  const topCuts = [
    institutionalMove({
      manager_cik: '0001489933',
      manager_name: 'Greenlight Capital',
      manager_category: 'value_hedge_fund',
      movement_type: 'cut',
      current_shares: 400_000,
      previous_shares: 750_000,
      share_delta: -350_000,
      percent_delta: -0.4666666667,
      current_value_000s: 64_400,
      previous_value_000s: 120_750,
      rank_score: 350_000,
    }),
    institutionalMove({
      manager_cik: '0001135730',
      manager_name: 'Coatue',
      manager_category: 'growth_hedge_fund',
      movement_type: 'exited',
      current_shares: 0,
      previous_shares: 120_000,
      share_delta: -120_000,
      percent_delta: -1,
      current_value_000s: 0,
      previous_value_000s: 19_320,
      rank_score: 120_000,
    }),
  ]
  return {
    schema_version: 'v1',
    source_type: 'institutional_moves',
    ticker: 'NVDA',
    status: 'activity_found',
    as_of_date: '2026-09-30',
    period: { label: '2026-06-30 to 2026-09-30', start_date: '2026-06-30', end_date: '2026-09-30' },
    generated_at: '2026-11-14T00:00:00Z',
    stale_after: '2027-02-11T00:00:00Z',
    summary: {
      headline: 'NVDA had 4 institutional 13F movement(s) in the latest comparable period.',
      one_liner: 'Ranked by absolute share-count change across mapped SEC 13F common-share rows.',
      bullets: [
        'Top adds/new positions captured: 2.',
        'Top cuts/exits captured: 2.',
        'Notable-manager moves captured: 4.',
      ],
      movement_count: 4,
      by_type: { add: 1, cut: 1, exited: 1, new_position: 1 },
    },
    sections: {
      top_adds: topAdds,
      top_cuts: topCuts,
      notable_moves: [
        institutionalMove({
          manager_cik: '0001103804',
          manager_name: 'Viking Global',
          manager_category: 'hedge_fund',
          movement_type: 'add',
          current_shares: 640_000,
          previous_shares: 500_000,
          share_delta: 140_000,
          percent_delta: 0.28,
          current_value_000s: 96_000,
          previous_value_000s: 75_000,
          rank_score: 140_000,
        }),
        topAdds[1],
        topCuts[0],
        topAdds[0],
      ],
      notable_held: [],
      methodology_note:
        'Compares mapped common-share holdings across two SEC Form 13F data-set periods; options rows and unmapped CUSIPs are excluded.',
    },
    sources: [
      { label: 'SEC EDGAR Form 13F filing', url: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0002026053' },
    ],
    quality: {
      coverage: 'mapped_13f_common_shares',
      warnings: [],
      limits: [
        '13F reports are quarterly and delayed after quarter end.',
        '13F data does not include short positions and may omit some instruments.',
        'CUSIP/ticker mapping coverage controls which rows are included.',
      ],
    },
    ...over,
  }
}

export function congressionalTrade(over: Record<string, unknown> = {}) {
  return {
    party: 'Democrat',
    member_name: 'Hon. Nancy Pelosi',
    source_chamber: 'House',
    member_status: 'Member',
    state_district: 'CA11',
    owner: null,
    asset_description: 'NVIDIA Corporation - Common Stock (NVDA) [ST]',
    asset_type: 'ST',
    transaction_type: 'purchase',
    transaction_date: '2026-10-14',
    notification_date: '2026-10-20',
    filing_date: '2026-10-24',
    amount_min: 1_001,
    amount_max: 15_000,
    amount_range: '$1,001 - $15,000',
    filing_status: 'new',
    source_doc_id: '20035411',
    source_url: 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/20035411.pdf',
    ...over,
  }
}

export function senateCongressionalTrade(over: Record<string, unknown> = {}) {
  return congressionalTrade({
    member_name: 'Rand Paul',
    source_chamber: 'Senate',
    state_district: 'KY',
    party: 'Republican',
    owner: 'self',
    transaction_type: 'purchase',
    transaction_date: '2026-11-07',
    notification_date: null,
    filing_date: '2026-11-25',
    amount_min: 1_001,
    amount_max: 15_000,
    amount_range: '$1,001 - $15,000',
    source_doc_id: '99dc7269-2f99-4c8b-8d0c-a3a91328af84',
    source_url: 'https://efdsearch.senate.gov/search/view/ptr/99dc7269-2f99-4c8b-8d0c-a3a91328af84/',
    source_label: 'Official Senate disclosure (eFD)',
    ...over,
  })
}

export function mixedCongressionalSnapshot(over: Record<string, unknown> = {}) {
  const base = congressionalSnapshot()
  const house = (base.sections.all_trades as Record<string, unknown>[])
  const senate = [
    { ...senateCongressionalTrade(), late: false },
    {
      ...senateCongressionalTrade({
        member_name: 'Sheldon Whitehouse',
        state_district: 'RI',
        party: 'Democrat',
        owner: 'spouse',
        transaction_type: 'sale_partial',
        transaction_date: '2026-10-15',
        filing_date: '2026-11-02',
        source_doc_id: '02b5fe88-e8e1-4ef3-b6b5-6a46b420fb3c',
        source_url: 'https://efdsearch.senate.gov/search/view/ptr/02b5fe88-e8e1-4ef3-b6b5-6a46b420fb3c/',
      }),
      late: false,
    },
  ]
  const allTrades = [house[0], house[1], ...senate]
  return {
    ...base,
    as_of_date: '2026-11-25',
    period: { label: '2026-08-19 to 2026-11-25', start_date: '2026-08-19', end_date: '2026-11-25' },
    sections: {
      ...base.sections,
      recent_trades: allTrades,
      all_trades: allTrades,
      purchases: [house[0], senate[0]],
      sales: [house[1], senate[1]],
    },
    summary: {
      ...base.summary,
      headline: '2 senators and 2 representatives filed 4 transactions in this stock: 2 purchases and 2 sales.',
      trade_count: 4,
      member_count: 4,
      by_chamber: {
        House: { trade_count: 2, member_count: 2 },
        Senate: { trade_count: 2, member_count: 2 },
      },
      senator_count: 2,
      representative_count: 2,
      by_type: { purchase: 2, sale: 1, sale_partial: 1 },
      spouse_or_child_count: 2,
      late_filing_count: 1,
    },
    sources: [
      ...(base.sources as Record<string, unknown>[]),
      {
        label: 'Official Senate disclosure (eFD)',
        url: 'https://efdsearch.senate.gov/search/view/ptr/99dc7269-2f99-4c8b-8d0c-a3a91328af84/',
      },
    ],
    quality: {
      ...base.quality,
      warnings: ['House and Senate periodic transaction reports.'],
    },
    ...over,
  }
}

export function congressionalSnapshot(over: Record<string, unknown> = {}) {
  const allTrades = [
    { ...congressionalTrade(), late: false },
    {
      ...congressionalTrade({
        member_name: 'Hon. Michael McCaul',
        party: 'Republican',
        state_district: 'TX10',
        owner: 'spouse',
        transaction_type: 'sale',
        transaction_date: '2026-09-02',
        filing_date: '2026-11-20',
        amount_min: 50_001,
        amount_max: 100_000,
        amount_range: '$50,001 - $100,000',
      }),
      late: true,
    },
    {
      ...congressionalTrade({
        member_name: 'Hon. Scott Scott Franklin',
        party: 'Republican',
        state_district: 'FL18',
        transaction_type: 'sale_partial',
        transaction_date: '2026-08-19',
        filing_date: '2026-09-01',
        amount_min: 15_001,
        amount_max: 50_000,
        amount_range: '$15,001 - $50,000',
      }),
      late: false,
    },
  ]
  return {
    schema_version: 'v1',
    source_type: 'congressional_trades',
    ticker: 'NVDA',
    status: 'activity_found',
    as_of_date: '2026-11-20',
    period: { label: '2026-08-19 to 2026-11-20', start_date: '2026-08-19', end_date: '2026-11-20' },
    generated_at: '2026-11-21T00:00:00Z',
    stale_after: '2027-01-05T00:00:00Z',
    summary: {
      headline: '3 members of the House filed 3 transactions in this stock: 1 purchase and 2 sales.',
      one_liner: 'Rows come from official disclosure documents and are informational context only, not a trading signal.',
      bullets: ['Members represented: 3.', 'Purchase rows captured: 1.', 'Sale rows captured: 2.'],
      trade_count: 3,
      member_count: 3,
      by_type: { purchase: 1, sale: 2 },
      spouse_or_child_count: 1,
      late_filing_count: 1,
    },
    sections: {
      recent_trades: allTrades,
      all_trades: allTrades,
      purchases: [allTrades[0]],
      sales: [allTrades[1], allTrades[2]],
      methodology_note:
        'Uses accepted rows parsed from official congressional disclosure documents; amounts are disclosed as ranges and are informational only.',
    },
    sources: [
      { label: 'Official House disclosure', url: 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/20035411.pdf' },
    ],
    quality: {
      coverage: 'parsed_official_disclosures',
      warnings: [
        'House of Representatives periodic transaction reports only; Senate disclosures are not included yet.',
      ],
      limits: [
        'Congressional trade disclosures report dollar ranges, not exact order sizes.',
        'Disclosure dates can lag transaction dates.',
        'This section is informational context only and has no score or recommendation effect.',
      ],
    },
    ...over,
  }
}
