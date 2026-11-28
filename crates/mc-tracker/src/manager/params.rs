use mc_api_types::{
    AsnsListSortField, ServersListPlatform, ServersListSortField, ServersListStatus, SortOrder,
};

/// Filters, sort and paging for the servers list. Defaults list every server.
#[derive(Debug, Clone, Copy)]
pub struct ServersListParams<'a> {
    pub search: Option<&'a str>,
    pub sort: ServersListSortField,
    pub order: SortOrder,
    pub platform: Option<ServersListPlatform>,
    pub status: Option<ServersListStatus>,
    pub limit: usize,
    pub offset: usize,
}

impl Default for ServersListParams<'_> {
    fn default() -> Self {
        Self {
            search: None,
            sort: ServersListSortField::default(),
            order: SortOrder::default(),
            platform: None,
            status: None,
            limit: usize::MAX,
            offset: 0,
        }
    }
}

/// Search, sort and paging for the networks list. Defaults list every network.
#[derive(Debug, Clone, Copy)]
pub struct AsnsListParams<'a> {
    pub search: Option<&'a str>,
    pub sort: AsnsListSortField,
    pub order: SortOrder,
    pub limit: usize,
    pub offset: usize,
}

impl Default for AsnsListParams<'_> {
    fn default() -> Self {
        Self {
            search: None,
            sort: AsnsListSortField::default(),
            order: SortOrder::default(),
            limit: usize::MAX,
            offset: 0,
        }
    }
}
