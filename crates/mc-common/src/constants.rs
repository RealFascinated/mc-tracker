pub mod limits {
    /// Default cap for list/search/rank endpoints and chat tool results.
    pub const DEFAULT_LIST_LIMIT: u32 = 25;
    /// Default page size for paginated list endpoints (servers, networks).
    pub const DEFAULT_PAGE_LIMIT: u32 = 24;
    /// Largest page size a paginated list endpoint will serve.
    pub const MAX_PAGE_LIMIT: u32 = 100;
    /// Max servers in a compare request (chat + HTTP).
    pub const MAX_COMPARE_SERVERS: usize = 5;
}

pub mod time {
    pub const SECONDS_PER_DAY: i64 = 86_400;
    pub const SECONDS_PER_DAY_U64: u64 = 86_400;
}
