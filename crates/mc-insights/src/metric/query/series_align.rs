use crate::metric::query::MetricQueryWindow;

/// Expand sparse VictoriaMetrics samples onto the query window grid (at most [`max_points`]).
///
/// Buckets are indexed arithmetically by `(timestamp - start) / step`; samples
/// landing in the same bucket keep the maximum value, `None` samples are ignored.
pub fn align_samples_to_window(
    window: &MetricQueryWindow,
    samples: impl IntoIterator<Item = (i64, Option<f64>)>,
) -> (Vec<i64>, Vec<Option<f64>>) {
    let step = window.step_seconds().max(1);
    let from = window.epoch_from();
    let to = window.epoch_to();
    let start = (from / step) * step;

    let bucket_count = if to >= start {
        ((to - start) / step + 1) as usize
    } else {
        0
    };
    let mut values: Vec<Option<f64>> = vec![None; bucket_count];

    for (sample_ts, value) in samples {
        let Some(value) = value else {
            continue;
        };
        if sample_ts < start {
            continue;
        }
        let index = ((sample_ts - start) / step) as usize;
        let Some(bucket) = values.get_mut(index) else {
            continue;
        };
        *bucket = Some(match *bucket {
            Some(existing) => existing.max(value),
            None => value,
        });
    }

    let timestamps: Vec<i64> = (0..bucket_count as i64)
        .map(|index| start + index * step)
        .collect();
    (timestamps, values)
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, UNIX_EPOCH};

    use super::*;
    use crate::metric::query::MetricQueryWindow;

    #[test]
    fn align_samples_fills_window_grid_with_nulls() {
        let to = UNIX_EPOCH + Duration::from_secs(3_600);
        let from = to - Duration::from_secs(3_600);
        let window = MetricQueryWindow::parse(
            from.duration_since(UNIX_EPOCH).unwrap().as_secs() as i64,
            to.duration_since(UNIX_EPOCH).unwrap().as_secs() as i64,
        )
        .unwrap();

        let (timestamps, values) = align_samples_to_window(&window, []);
        assert!(!timestamps.is_empty());
        assert_eq!(timestamps.len(), values.len());
        assert!(values.iter().all(|value| value.is_none()));
    }

    #[test]
    fn align_samples_maps_off_grid_points_into_buckets() {
        let to = UNIX_EPOCH + Duration::from_secs(3_600);
        let from = to - Duration::from_secs(3_600);
        let window = MetricQueryWindow::parse(
            from.duration_since(UNIX_EPOCH).unwrap().as_secs() as i64,
            to.duration_since(UNIX_EPOCH).unwrap().as_secs() as i64,
        )
        .unwrap();
        let step = window.step_seconds();
        let start = (window.epoch_from() / step) * step;

        let (timestamps, values) =
            align_samples_to_window(&window, [(start + step / 2, Some(42.0))]);

        assert!(timestamps.contains(&start));
        assert_eq!(
            values[timestamps.iter().position(|ts| *ts == start).unwrap()],
            Some(42.0)
        );
    }

    #[test]
    fn align_samples_handles_gaps_edges_and_collisions() {
        let window = MetricQueryWindow::parse(0, 3_600).unwrap();
        let step = window.step_seconds();
        let start = (window.epoch_from() / step) * step;
        let to = window.epoch_to();

        let samples = [
            (start - step, Some(99.0)),
            (start, Some(1.0)),
            (start + 1, Some(5.0)),
            (start + 3 * step, None),
            (start + 4 * step + step - 1, Some(7.0)),
            (to, Some(9.0)),
            (to + step, Some(100.0)),
        ];
        let (timestamps, values) = align_samples_to_window(&window, samples);

        assert_eq!(timestamps.len(), values.len());
        assert_eq!(timestamps[0], start);
        assert_eq!(values[0], Some(5.0));
        assert_eq!(values[1], None);
        assert_eq!(values[3], None);
        assert_eq!(values[4], Some(7.0));
        assert_eq!(values[values.len() - 1], Some(9.0));
        assert!(*timestamps.last().unwrap() <= to);
        assert!(timestamps.windows(2).all(|pair| pair[1] - pair[0] == step));
    }
}
