import type {
  ChartDefinition,
  ChartSeriesColor,
  YRangeSpec,
} from "@/lib/metrics/charts/types";

/** Match --chart-2 / --chart-3 so hero legend and lines share the palette. */
export const SERIES_CYAN: ChartSeriesColor = {
  light: "oklch(0.6 0.12 215)",
  dark: "oklch(0.78 0.12 205)",
};
export const SERIES_PINK: ChartSeriesColor = {
  light: "oklch(0.58 0.2 350)",
  dark: "oklch(0.72 0.17 350)",
};

/** Muted series colour for offline servers, matching --muted-foreground. */
export const OFFLINE_CHART_COLOR: ChartSeriesColor = {
  light: "oklch(0.5 0.015 265)",
  dark: "oklch(0.7 0.012 265)",
};

export function createPlayersChart(
  id: string,
  yRange: YRangeSpec = "auto",
): ChartDefinition {
  return {
    id,
    title: "",
    series: [
      {
        key: "players_online",
        label: "Players",
        unit: "count",
        axis: "left",
        fill: true,
      },
    ],
    axes: {
      left: { unit: "count", yRange },
    },
  };
}

export type AvgOverlayOptions = {
  dailyAvg?: boolean;
  weeklyAvg?: boolean;
};

export function createServerPlayersChart(
  id: string,
  yRange: YRangeSpec = "auto",
  avgOverlays?: AvgOverlayOptions,
  color?: ChartSeriesColor,
): ChartDefinition {
  const def = createPlayersChart(id, yRange);
  const primarySeries = def.series[0];
  if (color) {
    primarySeries.color = color;
  }
  if (avgOverlays?.dailyAvg) {
    def.series.push({
      key: "players_daily_avg",
      label: "Daily avg",
      unit: "count",
      axis: "left",
      color: SERIES_CYAN,
      spanGaps: true,
    });
  }
  if (avgOverlays?.weeklyAvg) {
    def.series.push({
      key: "players_weekly_avg",
      label: "Weekly avg",
      unit: "count",
      axis: "left",
      color: SERIES_PINK,
      spanGaps: true,
    });
  }
  return def;
}

export const totalPlayersChart: ChartDefinition = {
  id: "total-players",
  title: "Total players",
  series: [
    {
      key: "players_online",
      label: "Total",
      unit: "count",
      axis: "left",
      fill: true,
    },
    {
      key: "players_java",
      label: "Java",
      unit: "count",
      axis: "left",
      color: SERIES_CYAN,
    },
    {
      key: "players_bedrock",
      label: "Bedrock",
      unit: "count",
      axis: "left",
      color: SERIES_PINK,
    },
  ],
  axes: {
    left: { unit: "count", yRange: "autoMin" },
  },
};
