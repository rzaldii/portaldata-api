import type { KamasutaNilaiItem } from '../kamasuta/kamasuta.types';
import type { ChartType, EChartsOption, PieSeriesItem, ChartSeries } from './visualization.types';

/**
 * Build Apache ECharts option from raw nilai items.
 */
export function buildChartOption(
  rawItems: KamasutaNilaiItem[],
  chartType: ChartType,
  judul: string,
): EChartsOption {
  switch (chartType) {
    case 'pie':
      return buildPieOption(rawItems, judul);
    case 'ranking':
      return buildRankingOption(rawItems, judul);
    case 'line':
      return buildLineOption(rawItems, judul);
    case 'bar':
    default:
      return buildBarOption(rawItems, judul);
  }
}

// ============================================================
// Bar Chart
// ============================================================

function buildBarOption(items: KamasutaNilaiItem[], judul: string): EChartsOption {
  const categories = items.map((item) => String(item.parameter ?? item.tahun ?? ''));
  const values = items.map((item) => Number(item.nilai) || 0);

  const series: ChartSeries[] = [
    {
      name: judul,
      type: 'bar',
      data: values,
    },
  ];

  return {
    title: { text: judul },
    tooltip: { trigger: 'axis' },
    legend: { data: [judul] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: { rotate: categories.length > 10 ? 45 : 0 },
    },
    yAxis: { type: 'value' },
    series,
  };
}

// ============================================================
// Line Chart
// ============================================================

function buildLineOption(items: KamasutaNilaiItem[], judul: string): EChartsOption {
  const categories = items.map((item) => String(item.parameter ?? item.tahun ?? ''));
  const values = items.map((item) => Number(item.nilai) || 0);

  const series: ChartSeries[] = [
    {
      name: judul,
      type: 'line',
      data: values,
    },
  ];

  return {
    title: { text: judul },
    tooltip: { trigger: 'axis' },
    legend: { data: [judul] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value' },
    series,
  };
}

// ============================================================
// Pie Chart
// ============================================================

function buildPieOption(items: KamasutaNilaiItem[], judul: string): EChartsOption {
  const pieData = items.map((item) => ({
    name: String(item.parameter ?? ''),
    value: Number(item.nilai) || 0,
  }));

  const pieSeries: PieSeriesItem[] = [
    {
      name: judul,
      type: 'pie',
      radius: '60%',
      data: pieData,
    },
  ];

  return {
    title: { text: judul },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { data: pieData.map((d) => d.name) },
    series: pieSeries,
  };
}

// ============================================================
// Ranking Chart (Horizontal Bar sorted by value)
// ============================================================

function buildRankingOption(items: KamasutaNilaiItem[], judul: string): EChartsOption {
  const sorted = [...items].sort(
    (a, b) => (Number(b.nilai) || 0) - (Number(a.nilai) || 0),
  );
  const categories = sorted.map((item) => String(item.parameter ?? ''));
  const values = sorted.map((item) => Number(item.nilai) || 0);

  return {
    title: { text: judul, subtext: 'Peringkat' },
    tooltip: { trigger: 'axis' },
    grid: { left: '20%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: categories.reverse() },
    series: [
      {
        name: judul,
        type: 'bar',
        data: values.reverse(),
      } as ChartSeries,
    ],
  };
}

/**
 * Detect chart type automatically based on data characteristics.
 */
export function detectChartType(items: KamasutaNilaiItem[]): ChartType {
  if (!items || items.length === 0) return 'bar';

  // If data has tahun sequence → line chart
  const hasTahunSequence = items.every((item) => item.tahun !== undefined && item.tahun !== null);
  if (hasTahunSequence && items.length > 2) return 'line';

  // If few items (≤ 6) → pie chart
  if (items.length <= 6) return 'pie';

  // Many items → ranking chart
  if (items.length > 15) return 'ranking';

  return 'bar';
}
