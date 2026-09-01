// ============================================================
// Visualization Module Types (Apache ECharts format)
// ============================================================

export type ChartType = 'bar' | 'line' | 'pie' | 'ranking';

export interface ChartSeries {
  name: string;
  type: ChartType;
  data: (number | string)[];
}

export interface EChartsOption {
  title?: {
    text: string;
    subtext?: string;
  };
  tooltip?: {
    trigger: string;
    formatter?: string;
  };
  legend?: {
    data: string[];
  };
  xAxis?: {
    type: string;
    data?: (string | number)[];
    axisLabel?: { rotate?: number };
    name?: string;
  };
  yAxis?: {
    type: string;
    name?: string;
    data?: (string | number)[];
  };
  series: ChartSeries[] | PieSeriesItem[];
  grid?: {
    left?: string;
    right?: string;
    bottom?: string;
    containLabel?: boolean;
  };
}

export interface PieSeriesItem {
  name: string;
  type: 'pie';
  data: { name: string; value: number | string }[];
  radius?: string;
}

export interface ChartResponse {
  chartType: ChartType;
  option: EChartsOption;
}

export interface ChartQuery {
  type?: ChartType;
}
