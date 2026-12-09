const { toCsv, escapeCell, UTF8_BOM } = require('../src/utils/csv');
const { buildTrend, buildPeakHours, buildSummary, parseRange } = require('../src/services/analyticsService');

describe('csv', () => {
  test('quotes commas, quotes and newlines', () => {
    expect(escapeCell('a,b')).toBe('"a,b"');
    expect(escapeCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCell('line1\nline2')).toBe('"line1\nline2"');
  });

  test('neutralises spreadsheet formulas but keeps phone numbers and numbers', () => {
    expect(escapeCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCell('@SUM(1)')).toBe("'@SUM(1)");
    expect(escapeCell('+905551000001')).toBe('+905551000001');
    expect(escapeCell('-12.50')).toBe('-12.50');
  });

  test('null / undefined become empty cells and output starts with a UTF-8 BOM', () => {
    const csv = toCsv(['A', 'B'], [[null, 'ç']]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toBe(`${UTF8_BOM}A,B\r\n,ç\r\n`);
  });
});

describe('analytics helpers', () => {
  test('parseRange defaults to 30d and rejects unknown values', () => {
    expect(parseRange(undefined)).toBe('30d');
    expect(parseRange('all')).toBe('all');
    expect(() => parseRange('1y')).toThrow();
  });

  test('buildTrend zero-fills days', () => {
    const { granularity, points } = buildTrend([{ date: '2026-03-02', bookings: 2, revenue: 500 }], '2026-03-01', '2026-03-03');
    expect(granularity).toBe('day');
    expect(points).toEqual([
      { date: '2026-03-01', bookings: 0, revenue: 0 },
      { date: '2026-03-02', bookings: 2, revenue: 500 },
      { date: '2026-03-03', bookings: 0, revenue: 0 },
    ]);
  });

  test('buildTrend groups wide spans by week (Monday start)', () => {
    const rows = [
      { date: '2026-01-05', bookings: 1, revenue: 100 }, // Monday
      { date: '2026-01-07', bookings: 2, revenue: 200 }, // same week
    ];
    const { granularity, points } = buildTrend(rows, '2026-01-01', '2026-04-01');
    expect(granularity).toBe('week');
    const week = points.find((p) => p.date === '2026-01-05');
    expect(week).toEqual({ date: '2026-01-05', bookings: 3, revenue: 300 });
  });

  test('buildPeakHours covers at least 09:00-18:00 and extends to the data', () => {
    const hours = buildPeakHours([{ hour: 8, bookings: 1 }, { hour: 20, bookings: 4 }]);
    expect(hours[0]).toMatchObject({ hour: 8, label: '08:00', bookings: 1 });
    expect(hours[hours.length - 1]).toMatchObject({ hour: 20, bookings: 4 });
    expect(hours.find((h) => h.hour === 12).bookings).toBe(0);
  });

  test('buildSummary computes revenue, rates and average ticket', () => {
    const summary = buildSummary([
      { status: 'completed', count: 6, revenue: 1500 },
      { status: 'confirmed', count: 2, revenue: 500 },
      { status: 'cancelled', count: 1, revenue: 250 },
      { status: 'no_show', count: 1, revenue: 250 },
    ]);
    expect(summary).toMatchObject({
      totalRevenue: 1500,
      expectedRevenue: 500,
      totalBookings: 10,
      completionRate: 60,
      cancellationRate: 10,
      noShowRate: 10,
      averageTicket: 250,
    });
  });

  test('buildSummary of nothing is all zeros', () => {
    expect(buildSummary([])).toMatchObject({ totalRevenue: 0, totalBookings: 0, completionRate: 0, averageTicket: 0 });
  });
});
