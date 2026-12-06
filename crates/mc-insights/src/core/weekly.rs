use std::collections::BTreeMap;

use mc_common::constants::time::SECONDS_PER_DAY;

use crate::metric::AlignedLane;

const DAYS_PER_WEEK: i64 = 7;
/// The Unix epoch (1970-01-01) was a Thursday, three days after Monday.
const EPOCH_DAYS_SINCE_MONDAY: i64 = 3;

/// Collapses a daily-average lane into one point per Monday-start UTC week.
///
/// Each point is the mean of the week's non-null daily values, timestamped at
/// the week start. Partial first and last weeks are kept.
pub fn weekly_average_lane(daily: &AlignedLane) -> AlignedLane {
    let mut weeks: BTreeMap<i64, (f64, usize)> = BTreeMap::new();
    for (timestamp, value) in daily.timestamps.iter().zip(daily.values.iter()) {
        let Some(value) = value else {
            continue;
        };
        let day = timestamp.div_euclid(SECONDS_PER_DAY);
        let week_start_day = day - (day + EPOCH_DAYS_SINCE_MONDAY).rem_euclid(DAYS_PER_WEEK);
        let entry = weeks.entry(week_start_day).or_insert((0.0, 0));
        entry.0 += value;
        entry.1 += 1;
    }

    let mut timestamps = Vec::with_capacity(weeks.len());
    let mut values = Vec::with_capacity(weeks.len());
    for (week_start_day, (sum, count)) in weeks {
        timestamps.push(week_start_day * SECONDS_PER_DAY);
        values.push(Some(sum / count as f64));
    }

    AlignedLane {
        step_secs: DAYS_PER_WEEK * SECONDS_PER_DAY,
        timestamps,
        values,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: i64 = SECONDS_PER_DAY;
    // 2023-11-13 is a Monday.
    const MONDAY: i64 = 1_699_833_600;

    #[test]
    fn groups_days_into_monday_start_weeks() {
        let daily = AlignedLane {
            step_secs: DAY,
            timestamps: (0..10)
                .map(|offset| MONDAY - 2 * DAY + offset * DAY)
                .collect(),
            values: vec![
                Some(10.0),
                Some(20.0),
                Some(1.0),
                Some(2.0),
                None,
                Some(3.0),
                Some(4.0),
                Some(5.0),
                Some(6.0),
                Some(7.0),
            ],
        };
        let weekly = weekly_average_lane(&daily);
        assert_eq!(
            weekly.timestamps,
            vec![MONDAY - 7 * DAY, MONDAY, MONDAY + 7 * DAY]
        );
        assert_eq!(weekly.values, vec![Some(15.0), Some(3.5), Some(7.0)]);
        assert_eq!(weekly.step_secs, 7 * DAY);
    }
}
