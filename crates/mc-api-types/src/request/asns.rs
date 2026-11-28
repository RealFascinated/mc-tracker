use serde::Deserialize;

use super::servers::SortOrder;

#[derive(Debug, Clone, Copy, Default, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum AsnsListSortField {
    #[default]
    Players,
    Servers,
    Name,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AsnsListQuery {
    #[serde(default)]
    pub search: Option<String>,
    #[serde(default)]
    pub sort: AsnsListSortField,
    #[serde(default)]
    pub order: SortOrder,
    #[serde(default)]
    pub limit: Option<u32>,
    #[serde(default)]
    pub offset: u32,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AsnDetailQuery {
    #[serde(default)]
    pub asn_org: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AsnTimeseriesQuery {
    pub from: i64,
    pub to: i64,
    pub asn: String,
    #[serde(default)]
    pub asn_org: Option<String>,
}
