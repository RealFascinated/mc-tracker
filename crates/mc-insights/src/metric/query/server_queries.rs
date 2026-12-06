use std::collections::BTreeMap;
use std::time::Duration;

use crate::metric::query::promql::vector_selector;
use crate::metric::query::step_policy;
use crate::metric::schema::{labels, METRIC_PLAYER_COUNT};

fn player_count_by_environment(environment: &str) -> String {
    vector_selector(
        METRIC_PLAYER_COUNT,
        &BTreeMap::from([(labels::ENVIRONMENT, environment)]),
    )
}

fn player_count_by_server(environment: &str) -> String {
    format!(
        r#"max by (id, type) ({})"#,
        player_count_by_environment(environment)
    )
}

/// `dashboard.yml` single-server panel:
/// `max by (id, type) (minecraft_server_player_count{id="$server",environment="production"})`
pub fn player_count_series(environment: &str, server_id: &str) -> String {
    format!(
        r#"max by (id, type) ({})"#,
        vector_selector(
            METRIC_PLAYER_COUNT,
            &BTreeMap::from([(labels::ENVIRONMENT, environment), (labels::ID, server_id),]),
        )
    )
}

fn total_players_aggregate(environment: &str) -> String {
    format!(r#"sum({})"#, player_count_by_server(environment))
}

/// `sum by (id) (max by (id, type) (minecraft_server_player_count{environment="..."}))`
/// Returns one time series per server, labeled by `id`.
pub fn per_server_players_series(environment: &str) -> String {
    format!(r#"sum by (id) ({})"#, player_count_by_server(environment))
}

/// Per-server players where each `step` bucket keeps its peak. The inner series
/// is sampled ~12 times per bucket (never finer than the policy minimum step),
/// which keeps long ranges cheap while still catching peaks.
/// `max_over_time(sum by (id) (max by (id, type) (...))[{step}s:{resolution}s])`
pub fn per_server_players_bucket_max_series(environment: &str, step: Duration) -> String {
    let resolution = (step / 12).max(step_policy::min_step());
    format!(
        r#"max_over_time(({})[{}s:{}s])"#,
        per_server_players_series(environment),
        step.as_secs(),
        resolution.as_secs(),
    )
}

/// `max_over_time(sum(max by (id, type) (...))[24h:])`
pub fn peak_players_24h(environment: &str) -> String {
    format!(
        r#"max_over_time({}[24h:])"#,
        total_players_aggregate(environment)
    )
}

/// `max_over_time(sum(max by (id, type) (...))[7d:])`
pub fn peak_players_7d(environment: &str) -> String {
    format!(
        r#"max_over_time({}[7d:])"#,
        total_players_aggregate(environment)
    )
}

/// `sum(max by (id, type) (minecraft_server_player_count{environment="production"}))`
pub fn total_players_series(environment: &str) -> String {
    total_players_aggregate(environment)
}

/// PromQL for the monthly peak: total players, sampled across the current
/// month with a coarse step so the max point's timestamp locates the peak.
pub fn peak_players_month_query(environment: &str) -> String {
    total_players_series(environment)
}

fn total_players_by_type_aggregate(environment: &str, platform_type: &str) -> String {
    let filtered = vector_selector(
        METRIC_PLAYER_COUNT,
        &BTreeMap::from([
            (labels::TYPE, platform_type),
            (labels::ENVIRONMENT, environment),
        ]),
    );
    format!(r#"sum(max by (id, type) ({filtered}))"#)
}

/// `sum(max by (id, type) (minecraft_server_player_count{type="PC",environment="production"}))`
pub fn total_players_by_type_series(environment: &str, platform_type: &str) -> String {
    total_players_by_type_aggregate(environment, platform_type)
}

/// One series per platform `type` label, each the total players of that type:
/// `sum by (type) (max by (id, type) (minecraft_server_player_count{environment="production"}))`
pub fn total_players_by_type_breakdown_series(environment: &str) -> String {
    format!(r#"sum by (type) ({})"#, player_count_by_server(environment))
}

/// `max_over_time(max by (id, type) (...)[24h:])` — one series per tracked server.
pub fn peak_players_24h_by_server(environment: &str) -> String {
    format!(
        r#"max_over_time({}[24h:])"#,
        player_count_by_server(environment)
    )
}

/// Trend percent: `(current_avg / previous_avg - 1) * 100`
///
/// Both `current` and `previous` use the same `window` duration for a fair
/// comparison. The `offset` shifts the reference period back in time.
///
/// Recommended call patterns (stable daily-average base):
/// - 24h trend: `avg_trend_by_server(env, "24h", "24h")`
/// - 7d trend:  `avg_trend_by_server(env, "7d", "7d")`
/// - 30d trend: `avg_trend_by_server(env, "30d", "30d")`
pub fn avg_trend_by_server(environment: &str, window: &str, offset: &str) -> String {
    let base = player_count_by_server(environment);
    let current = format!("avg_over_time({base}[{window}:])");
    let previous = format!("avg_over_time({base}[{window}:] offset {offset})");
    format!("( {current} / {previous} - 1 ) * 100")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn peak_players_24h_matches_dashboard_shape() {
        assert_eq!(
            peak_players_24h("production"),
            r#"max_over_time(sum(max by (id, type) (minecraft_server_player_count{environment="production"}))[24h:])"#
        );
    }

    #[test]
    fn peak_players_7d_matches_expected_shape() {
        assert_eq!(
            peak_players_7d("production"),
            r#"max_over_time(sum(max by (id, type) (minecraft_server_player_count{environment="production"}))[7d:])"#
        );
    }

    #[test]
    fn player_count_series_matches_dashboard_shape() {
        let query = player_count_series("production", "550e8400-e29b-41d4-a716-446655440000");
        assert_eq!(
            query,
            r#"max by (id, type) (minecraft_server_player_count{environment="production",id="550e8400-e29b-41d4-a716-446655440000"})"#
        );
    }

    #[test]
    fn peak_players_month_query_matches_total_series_shape() {
        assert_eq!(
            peak_players_month_query("production"),
            r#"sum(max by (id, type) (minecraft_server_player_count{environment="production"}))"#
        );
    }

    #[test]
    fn total_players_by_type_breakdown_series_matches_grouped_shape() {
        assert_eq!(
            total_players_by_type_breakdown_series("production"),
            r#"sum by (type) (max by (id, type) (minecraft_server_player_count{environment="production"}))"#
        );
    }

    #[test]
    fn total_players_series_matches_aggregate_shape() {
        assert_eq!(
            total_players_series("production"),
            r#"sum(max by (id, type) (minecraft_server_player_count{environment="production"}))"#
        );
    }
}
