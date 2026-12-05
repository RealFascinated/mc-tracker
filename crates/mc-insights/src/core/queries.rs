use crate::error::InsightsError;
use crate::metric::{
    avg_over_time, per_server_players_bucket_max_series, per_server_players_series,
    player_count_series, players_by_asn_series, players_for_asn_series,
    total_players_by_type_series, total_players_series, MetricQueryWindow, VmRangeQuery,
};

use super::resolution::PlayersResolution;

pub fn build_total_players_by_type_query(
    resolution: PlayersResolution,
    environment: &str,
    platform_type: &str,
    from_epoch: i64,
    to_epoch: i64,
) -> Result<VmRangeQuery, InsightsError> {
    let promql = match resolution {
        PlayersResolution::Chart => total_players_by_type_series(environment, platform_type),
        PlayersResolution::DailyAverage => avg_over_time(
            &total_players_by_type_series(environment, platform_type),
            "1d",
        ),
        PlayersResolution::WeeklyAverage => avg_over_time(
            &total_players_by_type_series(environment, platform_type),
            "7d",
        ),
    };

    VmRangeQuery::builder()
        .promql(promql)
        .set_from(from_epoch)
        .set_to(to_epoch)
        .chart_step()
        .build()
        .map_err(InsightsError::from)
}

pub fn build_players_query(
    resolution: PlayersResolution,
    environment: &str,
    from_epoch: i64,
    to_epoch: i64,
    server_id: Option<&str>,
    asn: Option<(&str, &str)>,
) -> Result<VmRangeQuery, InsightsError> {
    let promql = match (server_id, asn) {
        (Some(id), None) => match resolution {
            PlayersResolution::Chart => player_count_series(environment, id),
            PlayersResolution::DailyAverage => {
                avg_over_time(&player_count_series(environment, id), "1d")
            }
            PlayersResolution::WeeklyAverage => {
                avg_over_time(&player_count_series(environment, id), "7d")
            }
        },
        (None, None) => match resolution {
            PlayersResolution::Chart => total_players_series(environment),
            PlayersResolution::DailyAverage => {
                avg_over_time(&total_players_series(environment), "1d")
            }
            PlayersResolution::WeeklyAverage => {
                avg_over_time(&total_players_series(environment), "7d")
            }
        },
        (None, Some((asn, asn_org))) => match resolution {
            PlayersResolution::Chart => players_for_asn_series(environment, asn, asn_org),
            PlayersResolution::DailyAverage => {
                avg_over_time(&players_for_asn_series(environment, asn, asn_org), "1d")
            }
            PlayersResolution::WeeklyAverage => {
                avg_over_time(&players_for_asn_series(environment, asn, asn_org), "7d")
            }
        },
        _ => {
            return Err(InsightsError::InvalidRange(
                "invalid players query target".into(),
            ));
        }
    };

    VmRangeQuery::builder()
        .promql(promql)
        .set_from(from_epoch)
        .set_to(to_epoch)
        .chart_step()
        .build()
        .map_err(InsightsError::from)
}

fn build_chart_lanes_query(
    promql: String,
    from_epoch: i64,
    to_epoch: i64,
) -> Result<VmRangeQuery, InsightsError> {
    VmRangeQuery::builder()
        .promql(promql)
        .set_from(from_epoch)
        .set_to(to_epoch)
        .chart_step()
        .build()
        .map_err(InsightsError::from)
}

/// Builds the homepage per-server lanes query. Without `max_points` it keeps the
/// default chart step; with it, the step is coarsened to that point budget and
/// each bucket reports its peak instead of a single sample.
pub fn build_per_server_players_query(
    environment: &str,
    from_epoch: i64,
    to_epoch: i64,
    max_points: Option<u64>,
) -> Result<VmRangeQuery, InsightsError> {
    let Some(max_points) = max_points else {
        return build_chart_lanes_query(
            per_server_players_series(environment),
            from_epoch,
            to_epoch,
        );
    };

    let step = MetricQueryWindow::parse_with_max_points(from_epoch, to_epoch, max_points)
        .map_err(InsightsError::from)?
        .step();
    VmRangeQuery::builder()
        .promql(per_server_players_bucket_max_series(environment, step))
        .set_from(from_epoch)
        .set_to(to_epoch)
        .step(step)
        .build()
        .map_err(InsightsError::from)
}

pub fn build_per_asn_players_query(
    environment: &str,
    from_epoch: i64,
    to_epoch: i64,
) -> Result<VmRangeQuery, InsightsError> {
    build_chart_lanes_query(players_by_asn_series(environment), from_epoch, to_epoch)
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use crate::metric::max_points;
    use crate::metric::query::step_for;

    use super::*;

    #[test]
    fn chart_server_query() {
        let from = 1_700_000_000;
        let to = 1_700_003_600;
        let query = build_players_query(
            PlayersResolution::Chart,
            "production",
            from,
            to,
            Some("abc"),
            None,
        )
        .unwrap();
        assert!(query
            .to_vm_query()
            .unwrap()
            .promql()
            .contains(r#"id="abc""#));
        assert_eq!(
            query.window().step(),
            step_for(Duration::from_secs((to - from) as u64), max_points())
        );
    }

    #[test]
    fn daily_server_query_uses_avg_over_time() {
        let from = 1_700_000_000;
        let to = 1_730_000_000;
        let query = build_players_query(
            PlayersResolution::DailyAverage,
            "production",
            from,
            to,
            Some("abc"),
            None,
        )
        .unwrap();
        assert!(query
            .to_vm_query()
            .unwrap()
            .promql()
            .starts_with("avg_over_time("));
        assert_eq!(
            query.window().step(),
            step_for(Duration::from_secs((to - from) as u64), max_points())
        );
    }

    #[test]
    fn daily_average_overlay_keeps_chart_step_for_short_window() {
        let from = 1_700_000_000;
        let to = from + 3_600;
        for resolution in [
            PlayersResolution::DailyAverage,
            PlayersResolution::WeeklyAverage,
        ] {
            let query =
                build_players_query(resolution, "production", from, to, Some("abc"), None).unwrap();
            assert_eq!(
                query.window().step(),
                step_for(Duration::from_secs((to - from) as u64), max_points())
            );
        }
    }

    #[test]
    fn weekly_server_query_uses_avg_over_time() {
        let from = 1_700_000_000;
        let to = 1_770_000_000;
        let query = build_players_query(
            PlayersResolution::WeeklyAverage,
            "production",
            from,
            to,
            Some("abc"),
            None,
        )
        .unwrap();
        assert!(query
            .to_vm_query()
            .unwrap()
            .promql()
            .starts_with("avg_over_time("));
        assert_eq!(
            query.window().step(),
            step_for(Duration::from_secs((to - from) as u64), max_points())
        );
    }
}
