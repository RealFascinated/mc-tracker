use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimeseriesQuery {
    pub from: i64,
    pub to: i64,
    #[serde(default)]
    pub daily_avg: bool,
    #[serde(default)]
    pub weekly_avg: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerServerTimeseriesQuery {
    pub from: i64,
    pub to: i64,
    /// Point budget per server; clamped server-side. Omit for the default chart resolution.
    pub max_points: Option<u64>,
}
