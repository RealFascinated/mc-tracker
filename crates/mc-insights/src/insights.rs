use std::any::Any;
use std::collections::BTreeMap;

use std::collections::HashMap;
use std::future::Future;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use chrono::{DateTime, SecondsFormat};
use mc_api_types::{
    AsnTimeseriesResponse, PerAsnTimeseriesItem, PerAsnTimeseriesResponse, PlayersMonthPeak,
    ServerTimeseriesResponse, ServersCompareTimeseriesItem, ServersCompareTimeseriesResponse,
    TimeseriesLanes,
};
use tokio::sync::RwLock;
use tracing::warn;
use uuid::Uuid;

use crate::catalog::{AsnPeakKey, ServerCatalog};
use crate::core::{
    build_per_asn_players_query, build_per_server_players_query, compare_servers_chart,
    current_month_start, fetch_asn_lane, fetch_server_lane, lane_to_timeseries_lanes,
    parse_chart_epochs, PlayersResolution,
};
use crate::error::InsightsError;
use crate::metric::query::align_samples_to_window;
use crate::metric::AlignedLane;
use crate::metric::{
    avg_trend_by_server, clamp_max_points, labels, peak_players_24h, peak_players_24h_by_asn,
    peak_players_24h_by_server, peak_players_7d, peak_players_month_query,
    total_players_by_type_breakdown_series, LabeledInstantValue, PlayerCountEntry,
    PlayerCountRegistry, VmPushClient, VmQueryBuilder, VmQueryClient, VmRangeQuery,
};

const PEAK_CACHE_TTL: Duration = Duration::from_secs(5);
const TREND_CACHE_TTL: Duration = Duration::from_secs(10);

const KEY_PEAKS_24H_BY_SERVER: &str = "peaks_24h_by_server_id";
const KEY_PEAKS_24H_BY_ASN: &str = "peaks_24h_by_asn_key";
const KEY_PEAK_PLAYERS_24H: &str = "peak_players_24h";
const KEY_PEAK_PLAYERS_7D: &str = "peak_players_7d";
const KEY_PEAK_PLAYERS_MONTH: &str = "peak_players_month";

/// Step used to sample the month for the peak, keeping payload and load small
/// while locating the peak to within five minutes.
const MONTH_PEAK_STEP_SECS: u64 = 5 * 60;
const KEY_TRENDS_BY_SERVER: &str = "trends_by_server_id";

/// One server's 24h/7d/30d average trend percentages; each is `None` when the
/// sample is missing or implausible.
type ServerTrends = (Option<f64>, Option<f64>);

/// Values of the lane labeled with the given platform `type` (`PC` or `PE`), or
/// `None` when that platform has no series in the queried window.
fn platform_lane_values<'lanes>(
    labeled_lanes: &'lanes [(Vec<String>, AlignedLane)],
    platform_type: &str,
) -> Option<&'lanes [Option<f64>]> {
    labeled_lanes
        .iter()
        .find(|(key, _)| key.first().is_some_and(|value| value == platform_type))
        .map(|(_, lane)| lane.values.as_slice())
}

/// Small in-process TTL cache for the expensive dashboard peak/trend queries.
///
/// These results change slowly (they aggregate 24h/7d/30d windows) yet are
/// recomputed on every dashboard poll (default every 30s per tab). Caching them
/// for a few seconds collapses the per-request VictoriaMetrics fan-out across
/// all concurrent viewers into a single upstream query per TTL window.
type CachedEntry = (Instant, Arc<dyn Any + Send + Sync>);

#[derive(Default)]
struct TtlCache {
    entries: RwLock<HashMap<&'static str, CachedEntry>>,
}

impl TtlCache {
    async fn get<T: Send + Sync + 'static>(
        &self,
        key: &'static str,
        ttl: Duration,
    ) -> Option<Arc<T>> {
        let entries = self.entries.read().await;
        let (at, value) = entries.get(key)?;
        if at.elapsed() >= ttl {
            return None;
        }
        value.clone().downcast().ok()
    }

    async fn insert<T: Send + Sync + 'static>(&self, key: &'static str, value: Arc<T>) {
        self.entries
            .write()
            .await
            .insert(key, (Instant::now(), value));
    }

    async fn clear(&self) {
        self.entries.write().await.clear();
    }
}

pub struct Insights {
    environment: String,
    query_client: RwLock<VmQueryClient>,
    push_client: RwLock<VmPushClient>,
    registry: RwLock<PlayerCountRegistry>,
    cache: TtlCache,
}

impl Insights {
    pub fn new(
        query_base_url: impl Into<String>,
        import_url: impl Into<String>,
        auth_token: Option<String>,
        environment: impl Into<String>,
    ) -> Self {
        let query_base_url = query_base_url.into();
        let import_url = import_url.into();
        let environment = environment.into();
        Self {
            query_client: RwLock::new(VmQueryClient::new(query_base_url, auth_token.clone())),
            push_client: RwLock::new(VmPushClient::new(import_url, auth_token.clone())),
            registry: RwLock::new(PlayerCountRegistry::new(&environment)),
            cache: TtlCache::default(),
            environment,
        }
    }

    pub async fn refresh(
        &self,
        query_base_url: impl Into<String>,
        import_url: impl Into<String>,
        auth_token: Option<String>,
    ) {
        let query_base_url = query_base_url.into();
        let import_url = import_url.into();
        *self.query_client.write().await = VmQueryClient::new(query_base_url, auth_token.clone());
        *self.push_client.write().await = VmPushClient::new(import_url, auth_token.clone());
        self.cache.clear().await;
    }

    pub fn environment(&self) -> &str {
        &self.environment
    }

    async fn cached<T: Send + Sync + 'static>(
        &self,
        key: &'static str,
        ttl: Duration,
        future: impl Future<Output = T>,
    ) -> Arc<T> {
        if let Some(value) = self.cache.get::<T>(key, ttl).await {
            return value;
        }
        let value = Arc::new(future.await);
        self.cache.insert(key, Arc::clone(&value)).await;
        value
    }

    pub async fn push_player_counts(
        &self,
        entries: &[PlayerCountEntry],
    ) -> Result<(), InsightsError> {
        let mut registry = self.registry.write().await;
        registry.reset();
        for entry in entries {
            registry.set(entry.clone());
        }
        let body = registry.encode();
        drop(registry);
        self.push_client.read().await.push(&body).await?;
        Ok(())
    }

    pub async fn peaks_24h_by_server_id(&self) -> Arc<BTreeMap<String, f64>> {
        self.cached(KEY_PEAKS_24H_BY_SERVER, PEAK_CACHE_TTL, async {
            let mut peaks: BTreeMap<String, f64> = BTreeMap::new();
            for entry in self
                .labeled_instant(&peak_players_24h_by_server(self.environment()))
                .await
            {
                let Some(id) = label_value(&entry.labels, labels::ID) else {
                    continue;
                };
                peaks
                    .entry(id)
                    .and_modify(|current| *current = current.max(entry.value))
                    .or_insert(entry.value);
            }
            peaks
        })
        .await
    }

    pub async fn peaks_24h_by_asn_key(&self) -> Arc<BTreeMap<AsnPeakKey, f64>> {
        self.cached(KEY_PEAKS_24H_BY_ASN, PEAK_CACHE_TTL, async {
            let mut peaks: BTreeMap<AsnPeakKey, f64> = BTreeMap::new();
            for entry in self
                .labeled_instant(&peak_players_24h_by_asn(self.environment()))
                .await
            {
                let Some(asn) = label_value(&entry.labels, labels::ASN) else {
                    continue;
                };
                let asn_org = label_value(&entry.labels, labels::ASN_ORG).unwrap_or_default();
                let key = AsnPeakKey { asn, asn_org };
                peaks
                    .entry(key)
                    .and_modify(|current| *current = current.max(entry.value))
                    .or_insert(entry.value);
            }
            peaks
        })
        .await
    }

    pub async fn peak_players_24h(&self) -> Option<f64> {
        *self
            .cached(
                KEY_PEAK_PLAYERS_24H,
                PEAK_CACHE_TTL,
                self.scalar(&peak_players_24h(self.environment())),
            )
            .await
    }

    pub async fn peak_players_7d(&self) -> Option<f64> {
        *self
            .cached(
                KEY_PEAK_PLAYERS_7D,
                PEAK_CACHE_TTL,
                self.scalar(&peak_players_7d(self.environment())),
            )
            .await
    }

    /// Highest total players since 00:00 UTC on the first of the current month,
    /// with the sample timestamp. Sampled in one cached range query.
    pub async fn peak_players_month(&self) -> Option<PlayersMonthPeak> {
        (*self
            .cached(KEY_PEAK_PLAYERS_MONTH, PEAK_CACHE_TTL, self.month_peak())
            .await)
            .clone()
    }

    async fn month_peak(&self) -> Option<PlayersMonthPeak> {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs() as i64;
        let from = current_month_start(now)?;
        let query = VmRangeQuery::builder()
            .promql(peak_players_month_query(self.environment()))
            .set_from(from)
            .set_to(now)
            .step(Duration::from_secs(MONTH_PEAK_STEP_SECS))
            .build()
            .map_err(|err| warn!(error = %err, "metrics month peak query build failed"))
            .ok()?;
        let lane = match self.lane(&query).await {
            Ok(lane) => lane,
            Err(err) => {
                warn!(error = %err, "metrics month peak query execute failed");
                return None;
            }
        };
        let (timestamp, value) = peak_point(&lane)?;
        Some(PlayersMonthPeak {
            value,
            timestamp: iso8601_utc(timestamp)?,
        })
    }

    /// Returns per-server trend percentages for 7d and 30d windows.
    ///
    /// All trends use daily averages (`avg_over_time(24h)`) as the base unit for
    /// stability, then compare to the equivalent period in the past:
    /// - 7d trend:  this week's avg vs last week's avg
    /// - 30d trend: this month's avg vs last month's avg
    ///
    /// Values outside ±500% are discarded (noisy — typically servers that just
    /// started tracking or were offline in the reference period).
    pub async fn trends_by_server_id(&self) -> Arc<HashMap<String, ServerTrends>> {
        self.cached(KEY_TRENDS_BY_SERVER, TREND_CACHE_TTL, async {
            let env = self.environment();
            let q_7d = avg_trend_by_server(env, "7d", "7d");
            let q_30d = avg_trend_by_server(env, "30d", "30d");
            let (trends_7d, trends_30d) =
                tokio::join!(self.labeled_instant(&q_7d), self.labeled_instant(&q_30d),);

            let sanitize = |v: f64| {
                if v.is_finite() && v.abs() <= 500.0 {
                    Some(v)
                } else {
                    None
                }
            };

            let mut all: HashMap<String, ServerTrends> = HashMap::new();

            for entry in trends_7d {
                let Some(id) = label_value(&entry.labels, labels::ID) else {
                    continue;
                };
                all.entry(id).or_default().0 = sanitize(entry.value);
            }
            for entry in trends_30d {
                let Some(id) = label_value(&entry.labels, labels::ID) else {
                    continue;
                };
                all.entry(id).or_default().1 = sanitize(entry.value);
            }

            all
        })
        .await
    }

    pub async fn server_players_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        id: Uuid,
        from: i64,
        to: i64,
        daily_avg: bool,
        weekly_avg: bool,
    ) -> Result<ServerTimeseriesResponse, InsightsError> {
        parse_chart_epochs(from, to)?;
        let lane = fetch_server_lane(self, catalog, id, from, to, PlayersResolution::Chart).await?;
        let query = crate::core::build_players_query(
            PlayersResolution::Chart,
            catalog.environment(),
            from,
            to,
            Some(&id.to_string()),
            None,
        )?;
        let mut lanes = lane_to_timeseries_lanes(&lane, query.window());

        let (daily_lane, weekly_lane) = tokio::join!(
            async {
                if daily_avg {
                    Some(
                        fetch_server_lane(
                            self,
                            catalog,
                            id,
                            from,
                            to,
                            PlayersResolution::DailyAverage,
                        )
                        .await,
                    )
                } else {
                    None
                }
            },
            async {
                if weekly_avg {
                    Some(
                        fetch_server_lane(
                            self,
                            catalog,
                            id,
                            from,
                            to,
                            PlayersResolution::WeeklyAverage,
                        )
                        .await,
                    )
                } else {
                    None
                }
            }
        );

        match daily_lane {
            Some(Ok(avg_lane)) => lanes.insert_lane(
                mc_api_types::timeseries_keys::PLAYERS_DAILY_AVG,
                avg_lane.step_secs,
                avg_lane.timestamps,
                avg_lane.values,
            ),
            Some(Err(error)) => {
                warn!(%id, %error, "failed to fetch daily average players lane");
            }
            None => {}
        }

        match weekly_lane {
            Some(Ok(avg_lane)) => lanes.insert_lane(
                mc_api_types::timeseries_keys::PLAYERS_WEEKLY_AVG,
                avg_lane.step_secs,
                avg_lane.timestamps,
                avg_lane.values,
            ),
            Some(Err(error)) => {
                warn!(%id, %error, "failed to fetch weekly average players lane");
            }
            None => {}
        }

        Ok(ServerTimeseriesResponse {
            id: id.to_string(),
            timeseries: lanes,
            events: vec![],
        })
    }

    pub async fn total_players_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        from: i64,
        to: i64,
    ) -> Result<ServerTimeseriesResponse, InsightsError> {
        parse_chart_epochs(from, to)?;

        // One grouped query yields the Java (PC) and Bedrock (PE) lanes; the
        // total is their per-timestamp sum, so the three lanes stay consistent.
        let environment = catalog.environment();
        let query = VmRangeQuery::builder()
            .promql(total_players_by_type_breakdown_series(environment))
            .set_from(from)
            .set_to(to)
            .chart_step()
            .build()
            .map_err(InsightsError::from)?;

        let labeled_lanes = self
            .query_client
            .read()
            .await
            .execute_labeled_lanes_by(&query, &["type"])
            .await
            .map_err(InsightsError::from)?;

        // A platform with no series in the window is an all-empty lane, not an error.
        let (timestamps, empty_values) =
            align_samples_to_window(query.window(), Vec::<(i64, Option<f64>)>::new());
        let java_values = platform_lane_values(&labeled_lanes, "PC").unwrap_or(&empty_values);
        let bedrock_values = platform_lane_values(&labeled_lanes, "PE").unwrap_or(&empty_values);

        let total_values: Vec<Option<f64>> = (0..timestamps.len())
            .map(|index| {
                match (
                    java_values.get(index).copied().flatten(),
                    bedrock_values.get(index).copied().flatten(),
                ) {
                    (None, None) => None,
                    (java, bedrock) => Some(java.unwrap_or(0.0) + bedrock.unwrap_or(0.0)),
                }
            })
            .collect();

        let step_secs = query.window().step_seconds();
        let mut lanes =
            TimeseriesLanes::new(query.window().epoch_from(), query.window().epoch_to());
        lanes.insert_lane(
            mc_api_types::timeseries_keys::PLAYERS_ONLINE,
            step_secs,
            timestamps.clone(),
            total_values,
        );
        lanes.insert_lane(
            mc_api_types::timeseries_keys::PLAYERS_JAVA,
            step_secs,
            timestamps.clone(),
            java_values.to_vec(),
        );
        lanes.insert_lane(
            mc_api_types::timeseries_keys::PLAYERS_BEDROCK,
            step_secs,
            timestamps,
            bedrock_values.to_vec(),
        );

        Ok(ServerTimeseriesResponse {
            id: "total".to_string(),
            timeseries: lanes,
            events: vec![],
        })
    }

    /// Per-server player lanes for the given window. `max_points` (clamped to the
    /// supported budget) coarsens the step; `None` keeps the default chart resolution.
    pub async fn per_server_players_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        from: i64,
        to: i64,
        max_points: Option<u64>,
    ) -> Result<ServersCompareTimeseriesResponse, InsightsError> {
        parse_chart_epochs(from, to)?;
        let max_points = max_points.map(clamp_max_points);
        let query = build_per_server_players_query(catalog.environment(), from, to, max_points)?;

        let labeled_lanes = self
            .query_client
            .read()
            .await
            .execute_labeled_lanes(&query, "id")
            .await
            .map_err(InsightsError::from)?;

        let mut servers = Vec::with_capacity(labeled_lanes.len());

        for (id_str, lane) in labeled_lanes {
            let id = match uuid::Uuid::parse_str(&id_str) {
                Ok(id) => id,
                Err(_) => continue,
            };
            let meta = match catalog.server_detail(id).await {
                Some(meta) => meta,
                None => continue,
            };
            let mut lanes = TimeseriesLanes::new(from, to);
            lanes.insert_lane(
                mc_api_types::timeseries_keys::PLAYERS_ONLINE,
                lane.step_secs,
                lane.timestamps,
                lane.values,
            );
            servers.push(ServersCompareTimeseriesItem {
                id: meta.id.to_string(),
                name: meta.name,
                timeseries: lanes,
            });
        }

        Ok(ServersCompareTimeseriesResponse {
            from,
            to,
            servers,
            errors: vec![],
        })
    }

    pub async fn per_asn_players_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        from: i64,
        to: i64,
    ) -> Result<PerAsnTimeseriesResponse, InsightsError> {
        parse_chart_epochs(from, to)?;
        let query = build_per_asn_players_query(catalog.environment(), from, to)?;

        let labeled_lanes = self
            .query_client
            .read()
            .await
            .execute_labeled_lanes_by(&query, &[labels::ASN, labels::ASN_ORG])
            .await
            .map_err(InsightsError::from)?;

        let mut asns = Vec::with_capacity(labeled_lanes.len());

        for (key, lane) in &labeled_lanes {
            let mut lanes = TimeseriesLanes::new(from, to);
            lanes.insert_lane(
                mc_api_types::timeseries_keys::PLAYERS_ONLINE,
                lane.step_secs,
                lane.timestamps.clone(),
                lane.values.clone(),
            );
            asns.push(PerAsnTimeseriesItem {
                asn: key[0].clone(),
                asn_org: key[1].clone(),
                timeseries: lanes,
            });
        }

        Ok(PerAsnTimeseriesResponse { from, to, asns })
    }

    pub async fn asn_players_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        asn: &str,
        asn_org: &str,
        from: i64,
        to: i64,
    ) -> Result<AsnTimeseriesResponse, InsightsError> {
        parse_chart_epochs(from, to)?;
        let lane = fetch_asn_lane(
            self,
            catalog,
            asn,
            asn_org,
            from,
            to,
            PlayersResolution::Chart,
        )
        .await?;
        let query = crate::core::build_players_query(
            PlayersResolution::Chart,
            catalog.environment(),
            from,
            to,
            None,
            Some((asn, asn_org)),
        )?;
        Ok(AsnTimeseriesResponse {
            asn: asn.to_string(),
            asn_org: asn_org.to_string(),
            timeseries: lane_to_timeseries_lanes(&lane, query.window()),
        })
    }

    pub async fn compare_servers_lanes(
        &self,
        catalog: &dyn ServerCatalog,
        ids: &[Uuid],
        from: i64,
        to: i64,
    ) -> Result<ServersCompareTimeseriesResponse, InsightsError> {
        compare_servers_chart(self, catalog, ids, from, to).await
    }

    pub(crate) async fn lane(&self, query: &VmRangeQuery) -> Result<AlignedLane, InsightsError> {
        self.query_client
            .read()
            .await
            .execute_lane(query)
            .await
            .map_err(InsightsError::from)
    }

    async fn labeled_instant(&self, promql: &str) -> Vec<LabeledInstantValue> {
        let query = match VmQueryBuilder::default().query(promql).build() {
            Ok(query) => query,
            Err(err) => {
                warn!(error = %err, "metrics labeled instant query build failed");
                return Vec::new();
            }
        };
        let client = self.query_client.read().await;
        let response = match client.execute(&query).await {
            Ok(response) => response,
            Err(err) => {
                warn!(error = %err, "metrics labeled instant query execute failed");
                return Vec::new();
            }
        };
        VmQueryClient::labeled_instant_values(&response)
    }

    async fn scalar(&self, promql: &str) -> Option<f64> {
        let query = match VmQueryBuilder::default().query(promql).build() {
            Ok(query) => query,
            Err(err) => {
                warn!(error = %err, "metrics scalar query build failed");
                return None;
            }
        };
        let client = self.query_client.read().await;
        let response = match client.execute(&query).await {
            Ok(response) => response,
            Err(err) => {
                warn!(error = %err, "metrics scalar query execute failed");
                return None;
            }
        };
        VmQueryClient::scalar_value(&response)
    }
}

/// Highest finite sample in a lane, as a (timestamp, value) pair.
fn peak_point(lane: &AlignedLane) -> Option<(i64, f64)> {
    let mut peak: Option<(i64, f64)> = None;
    for (timestamp, value) in lane.timestamps.iter().zip(&lane.values) {
        let Some(value) = *value else { continue };
        if !value.is_finite() {
            continue;
        }
        if peak.is_none_or(|(_, current)| value > current) {
            peak = Some((*timestamp, value));
        }
    }
    peak
}

fn iso8601_utc(timestamp: i64) -> Option<String> {
    DateTime::from_timestamp(timestamp, 0).map(|dt| dt.to_rfc3339_opts(SecondsFormat::Secs, true))
}

fn label_value(labels: &serde_json::Map<String, serde_json::Value>, key: &str) -> Option<String> {
    labels.get(key).map(|value| match value {
        serde_json::Value::String(text) => text.clone(),
        other => other.to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn peak_point_picks_highest_finite_sample_and_its_timestamp() {
        let lane = AlignedLane {
            step_secs: 300,
            timestamps: vec![1_709_251_200, 1_709_251_500, 1_709_251_800, 1_709_252_100],
            values: vec![Some(10.0), None, Some(42.0), Some(42.0)],
        };
        assert_eq!(peak_point(&lane), Some((1_709_251_800, 42.0)));
    }

    #[test]
    fn peak_point_is_none_for_empty_or_null_lane() {
        let empty = AlignedLane {
            step_secs: 300,
            timestamps: vec![],
            values: vec![],
        };
        assert_eq!(peak_point(&empty), None);

        let nulls = AlignedLane {
            step_secs: 300,
            timestamps: vec![1_709_251_200],
            values: vec![None],
        };
        assert_eq!(peak_point(&nulls), None);
    }

    #[test]
    fn iso8601_utc_uses_second_precision_with_z_suffix() {
        assert_eq!(
            iso8601_utc(1_710_000_000).as_deref(),
            Some("2024-03-09T16:00:00Z")
        );
    }
}
