use std::io::Write;

use mc_api_types::{ServerStatus, ServersListPlatform, ServersListStatus};
use mc_db::model::Platform;
use mc_search::{matches, score_str, SearchField};
use uuid::Uuid;

use super::tracked::TrackedServer;

pub(crate) type AsnAggregateKey = mc_insights::AsnPeakKey;

/// Longest decimal form of an `i32` port, including the sign.
const PORT_BUFFER_LEN: usize = 11;

#[derive(Debug, Clone)]
pub(crate) struct AsnAggregate {
    pub key: AsnAggregateKey,
    pub players_online: u64,
    pub server_count: u32,
}

/// Calls `visit` with the searchable values of `server`: name, host, platform, ASN, ASN org,
/// id and port (when set). The id and port are formatted into stack buffers so searching
/// does not heap-allocate per server.
fn with_server_search_values<T>(server: &TrackedServer, visit: impl FnOnce(&[&str]) -> T) -> T {
    let mut id_buffer = Uuid::encode_buffer();
    let id = server
        .config
        .id
        .as_hyphenated()
        .encode_lower(&mut id_buffer);
    let mut port_buffer = [0u8; PORT_BUFFER_LEN];
    let port = server
        .config
        .port
        .map(|value| format_port(value, &mut port_buffer));

    let values = [
        server.config.name.as_str(),
        server.config.host.as_str(),
        server.config.platform.as_str(),
        server.asn.asn.as_str(),
        server.asn.asn_org.as_str(),
        id,
        port.unwrap_or(""),
    ];
    let value_count = if port.is_some() { 7 } else { 6 };
    visit(&values[..value_count])
}

/// Writes `port` as decimal digits into `buffer` and returns them as a string slice.
fn format_port(port: i32, buffer: &mut [u8; PORT_BUFFER_LEN]) -> &str {
    let mut cursor: &mut [u8] = buffer.as_mut_slice();
    write!(cursor, "{port}").expect("an i32 always fits in the port buffer");
    let written = PORT_BUFFER_LEN - cursor.len();
    std::str::from_utf8(&buffer[..written]).expect("decimal digits are valid UTF-8")
}

pub(crate) fn matches_server_search(server: &TrackedServer, search: Option<&str>) -> bool {
    with_server_search_values(server, |values| {
        mc_search::matches_str(search.unwrap_or(""), values)
    })
}

/// Relevance score of `server` for `query` (0 = no match); see `mc_search::score_str`.
pub(crate) fn server_search_relevance(server: &TrackedServer, query: &str) -> u8 {
    with_server_search_values(server, |values| score_str(query, values))
}

pub(crate) fn asn_key(server: &TrackedServer) -> AsnAggregateKey {
    AsnAggregateKey {
        asn: server.asn.asn.clone(),
        asn_org: server.asn.asn_org.clone(),
    }
}

pub(crate) fn matches_platform(
    server: &TrackedServer,
    platform: Option<ServersListPlatform>,
) -> bool {
    match platform {
        None => true,
        Some(ServersListPlatform::Pc) => server.config.platform == Platform::Pc,
        Some(ServersListPlatform::Pe) => server.config.platform == Platform::Pe,
    }
}

pub(crate) fn matches_status(server: &TrackedServer, status: Option<ServersListStatus>) -> bool {
    match status {
        None => true,
        Some(ServersListStatus::Online) => server.status() == ServerStatus::Online,
        Some(ServersListStatus::Offline) => server.status() == ServerStatus::Offline,
    }
}

pub(crate) fn matches_asn_org(server: &TrackedServer, query: &str) -> bool {
    mc_search::matches_field(query, server.asn.asn_org.as_str())
}

pub(crate) fn matches_asn_key(server: &TrackedServer, asn: &str, asn_org: &str) -> bool {
    server.asn.asn == asn && server.asn.asn_org == asn_org
}

pub(crate) fn matches_asn_search(asn: &AsnAggregateKey, search: Option<&str>) -> bool {
    matches(
        search,
        &[
            SearchField::new(asn.asn.as_str()),
            SearchField::new(asn.asn_org.as_str()),
        ],
    )
}

pub(crate) fn players_sort_key(players: Option<u32>) -> i64 {
    players.map(i64::from).unwrap_or(-1)
}
