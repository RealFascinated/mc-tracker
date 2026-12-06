use std::time::Duration;

use mc_common::constants::time::SECONDS_PER_DAY;

use crate::error::InsightsError;
use crate::metric::{
    avg_over_time, per_server_players_bucket_max_series, per_server_players_series,
    player_count_series, players_by_asn_series, players_for_asn_series, total_players_series,
    MetricQueryWindow, VmRangeQuery,
};

use super::resolution::PlayersResolution;

pub fn build_players_query(
    resolution: PlayersResolution,
    environment: &str,
    from_epoch: i64,
    to_epoch: i64,
    server_id: Option<&str>,
    asn: Option<(&str, &str)>,
) -> Result<VmRangeQuery, InsightsError> {
    let series = match (server_id, asn) {
        (Some(id), None) => player_count_series(environment, id),
        (None, None) => total_players_series(environment),
        (None, Some((asn, asn_org))) => players_for_asn_series(environment, asn, asn_org),
        _ => {
            return Err(InsightsError::InvalidRange(
                "invalid players query target".into(),
            ));
        }
    };
    let (promql, step) = match resolution {
        PlayersResolution::Chart => (series, None),
        // One point per day: the 1d average is evaluated once per day, not per chart bucket.
        PlayersResolution::DailyAverage => (
            avg_over_time(&series, "1d"),
            Some(Duration::from_secs(SECONDS_PER_DAY as u64)),
        ),
    };

    let builder = VmRangeQuery::builder()
        .promql(promql)
        .set_from(from_epoch)
        .set_to(to_epoch);
    let builder = match step {
        Some(step) => builder.step(step),
        None => builder.chart_step(),
    };
    builder.build().map_err(InsightsError::from)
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
    fn daily_average_query_steps_once_per_day() {
        let from = 1_700_000_000;
        let to = from + 3_600;
        let query = build_players_query(
            PlayersResolution::DailyAverage,
            "production",
            from,
            to,
            Some("abc"),
            None,
        )
        .unwrap();
        assert_eq!(
            query.window().step(),
            Duration::from_secs(SECONDS_PER_DAY as u64)
        );
    }
}
