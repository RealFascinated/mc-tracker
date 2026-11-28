use mc_api_types::request::auth::{ChangePasswordRequest, DeleteAccountRequest, LoginRequest};
use mc_api_types::request::servers::{
    CreateServerRequest, ServersListQuery, ServersListSortField, SortOrder, UpdateServerRequest,
};
use mc_api_types::request::settings::PatchSettingRequest;
use mc_api_types::response::admin_servers::AdminServerResponse;
use mc_api_types::response::auth::{LoginResponse, MeResponse};
use mc_api_types::response::settings::{SettingResponse, SettingsListResponse};
use mc_api_types::{
    ApiError, ApiErrorCode, EntityPeakStats, ErrorTarget, HealthResponse, PartialError,
    PlayersMonthPeak, PlayersPeakSummary, ServerListItemResponse, ServerStatus,
};

#[test]
fn health_response_serializes_camel_case() {
    let json = serde_json::to_string(&HealthResponse::ok(true, true)).unwrap();
    assert_eq!(json, r#"{"status":"ok","db":true,"maxmind":true}"#);
}

#[test]
fn peak_summary_serializes_month_peak_value_and_timestamp() {
    let summary = PlayersPeakSummary {
        players_24h: Some(1500.0),
        players_7d: Some(2800.0),
        players_month: Some(PlayersMonthPeak {
            value: 2900.0,
            timestamp: "2026-11-15T13:45:00Z".into(),
        }),
    };
    let json = serde_json::to_string(&summary).unwrap();
    assert_eq!(
        json,
        r#"{"players24h":1500.0,"players7d":2800.0,"playersMonth":{"value":2900.0,"timestamp":"2026-11-15T13:45:00Z"}}"#
    );
}

#[test]
fn api_error_serializes_camel_case() {
    let json = serde_json::to_string(&ApiError::new(ApiErrorCode::NotFound, "not found")).unwrap();
    assert_eq!(json, r#"{"code":"notFound","message":"not found"}"#);
}

#[test]
fn partial_error_serializes_server_target() {
    let error = PartialError::new(
        ApiErrorCode::NoData,
        "no data in range",
        ErrorTarget::Server { id: "abc".into() },
    );
    let json = serde_json::to_string(&error).unwrap();
    assert_eq!(
        json,
        r#"{"code":"noData","message":"no data in range","target":{"kind":"server","id":"abc"}}"#
    );
}

#[test]
fn partial_error_serializes_asn_target() {
    let error = PartialError::new(
        ApiErrorCode::NoData,
        "no data in range",
        ErrorTarget::Asn {
            asn: "AS13335".into(),
            asn_org: "Cloudflare".into(),
        },
    );
    let json = serde_json::to_string(&error).unwrap();
    assert_eq!(
        json,
        r#"{"code":"noData","message":"no data in range","target":{"kind":"asn","asn":"AS13335","asnOrg":"Cloudflare"}}"#
    );
}

#[test]
fn api_error_code_deserializes_camel_case() {
    let code: ApiErrorCode = serde_json::from_str(r#""invalidRange""#).unwrap();
    assert_eq!(code, ApiErrorCode::InvalidRange);
}

#[test]
fn login_request_deserializes_camel_case() {
    let req: LoginRequest =
        serde_json::from_str(r#"{"username":"admin","password":"secret"}"#).unwrap();
    assert_eq!(req.username, "admin");
    assert_eq!(req.password, "secret");
}

#[test]
fn delete_account_request_deserializes_camel_case() {
    let req: DeleteAccountRequest = serde_json::from_str(r#"{"password":"secret"}"#).unwrap();
    assert_eq!(req.password, "secret");
}

#[test]
fn change_password_request_deserializes_camel_case() {
    let req: ChangePasswordRequest =
        serde_json::from_str(r#"{"currentPassword":"old","newPassword":"new"}"#).unwrap();
    assert_eq!(req.current_password, "old");
    assert_eq!(req.new_password, "new");
}

#[test]
fn me_response_serializes_camel_case() {
    let json = serde_json::to_string(&MeResponse {
        email: "admin@example.com".into(),
        display_name: Some("Admin".into()),
        role: "admin".into(),
        flags: 0,
        chat_quota: None,
    })
    .unwrap();
    assert_eq!(
        json,
        r#"{"email":"admin@example.com","displayName":"Admin","role":"admin","flags":0}"#
    );
}

#[test]
fn create_server_request_deserializes_camel_case() {
    let req: CreateServerRequest = serde_json::from_str(
        r#"{"name":"Hypixel","host":"mc.hypixel.net","port":null,"type":"PC"}"#,
    )
    .unwrap();
    assert_eq!(req.name, "Hypixel");
    assert_eq!(req.host, "mc.hypixel.net");
    assert!(req.port.is_none());
    assert_eq!(req.server_type, "PC");
}

#[test]
fn update_server_request_deserializes_partial_fields() {
    let req: UpdateServerRequest =
        serde_json::from_str(r#"{"name":"New Name","port":25565}"#).unwrap();
    assert_eq!(req.name.as_deref(), Some("New Name"));
    assert!(req.host.is_none());
    assert_eq!(req.port, Some(25565));
    assert!(req.server_type.is_none());
    assert!(req.paused.is_none());
}

#[test]
fn update_server_request_deserializes_paused() {
    let req: UpdateServerRequest = serde_json::from_str(r#"{"paused":true}"#).unwrap();
    assert_eq!(req.paused, Some(true));
}

#[test]
fn admin_server_response_serializes_camel_case() {
    let json = serde_json::to_string(&AdminServerResponse {
        id: "b8dd1998-c3c8-4248-905c-52c26092baf5".into(),
        name: "Hypixel".into(),
        server_type: "PC".into(),
        host: "mc.hypixel.net".into(),
        port: None,
        created_at: "2026-06-30T12:00:00Z".into(),
        updated_at: "2026-06-30T12:00:00Z".into(),
        paused: false,
        players_online: None,
    })
    .unwrap();
    assert_eq!(
        json,
        r#"{"id":"b8dd1998-c3c8-4248-905c-52c26092baf5","name":"Hypixel","type":"PC","host":"mc.hypixel.net","port":null,"createdAt":"2026-06-30T12:00:00Z","updatedAt":"2026-06-30T12:00:00Z","paused":false,"playersOnline":null}"#
    );
}

#[test]
fn server_status_serializes_lowercase() {
    assert_eq!(
        serde_json::to_string(&ServerStatus::Online).unwrap(),
        "\"online\""
    );
    assert_eq!(
        serde_json::to_string(&ServerStatus::Offline).unwrap(),
        "\"offline\""
    );
}

#[test]
fn server_list_item_serializes_status() {
    let json = serde_json::to_string(&ServerListItemResponse {
        id: "b8dd1998-c3c8-4248-905c-52c26092baf5".into(),
        name: "Hypixel".into(),
        server_type: "PC".into(),
        host: "mc.hypixel.net".into(),
        port: None,
        asn: "AS13335".into(),
        asn_org: "Cloudflare".into(),
        players_online: None,
        status: ServerStatus::Offline,
        favicon: None,
        peaks: EntityPeakStats {
            players_24h: None,
            all_time: None,
        },
        trend_24h: None,
        trend_7d: None,
        trend_30d: None,
    })
    .unwrap();
    assert!(json.contains(r#""playersOnline":null"#));
    assert!(json.contains(r#""status":"offline""#));
}

#[test]
fn login_response_serializes_camel_case() {
    let json = serde_json::to_string(&LoginResponse {
        email: "user@example.com".into(),
        display_name: None,
        role: "user".into(),
    })
    .unwrap();
    assert_eq!(json, r#"{"email":"user@example.com","role":"user"}"#);
}

#[test]
fn setting_response_serializes_camel_case() {
    let json = serde_json::to_string(&SettingResponse {
        key: "pinger_timeout_ms".into(),
        setting_type: "INTEGER".into(),
        value: serde_json::json!(5000),
        updated_at: None,
    })
    .unwrap();
    assert!(json.contains(r#""key":"pinger_timeout_ms""#));
    assert!(json.contains(r#""type":"INTEGER""#));
    assert!(json.contains(r#""value":5000"#));
}

#[test]
fn settings_list_response_serializes_settings_array() {
    let json = serde_json::to_string(&SettingsListResponse {
        settings: vec![SettingResponse {
            key: "sign_up_enabled".into(),
            setting_type: "BOOLEAN".into(),
            value: serde_json::json!(false),
            updated_at: None,
        }],
    })
    .unwrap();
    assert!(json.contains(r#""settings""#));
    assert!(!json.contains(r#""signUpEnabled""#));
    assert!(json.contains(r#""sign_up_enabled""#));
}

#[test]
fn patch_setting_request_deserializes_value() {
    let req: PatchSettingRequest = serde_json::from_str(r#"{"value":"*/30 * * * * *"}"#).unwrap();
    assert_eq!(req.value, serde_json::json!("*/30 * * * * *"));
}

#[test]
fn servers_list_query_deserializes_sort_and_order() {
    let query: ServersListQuery = serde_json::from_str(r#"{"sort":"name","order":"asc"}"#).unwrap();
    assert_eq!(query.sort, ServersListSortField::Name);
    assert_eq!(query.order, SortOrder::Asc);
}

#[test]
fn servers_list_query_requires_sort_and_order() {
    assert!(serde_json::from_str::<ServersListQuery>(r#"{}"#).is_err());
    assert!(serde_json::from_str::<ServersListQuery>(r#"{"sort":"name"}"#).is_err());
}

#[test]
fn monitored_server_event_serializes_camel_case() {
    let event = mc_api_types::MonitoredServerEventResponse {
        id: "11111111-1111-1111-1111-111111111111".into(),
        server_id: "22222222-2222-2222-2222-222222222222".into(),
        server_name: "Hypixel".into(),
        server_type: "PC".into(),
        event_type: "added".into(),
        occurred_at: 1_700_000_000,
    };
    let json = serde_json::to_string(&event).unwrap();
    assert_eq!(
        json,
        r#"{"id":"11111111-1111-1111-1111-111111111111","serverId":"22222222-2222-2222-2222-222222222222","serverName":"Hypixel","type":"PC","eventType":"added","occurredAt":1700000000}"#
    );
}

#[test]
fn create_server_suggestion_request_deserializes_camel_case() {
    use mc_api_types::request::server_suggestions::CreateServerSuggestionRequest;
    let req: CreateServerSuggestionRequest = serde_json::from_str(
        r#"{"name":"Hypixel","host":"mc.hypixel.net","port":25565,"type":"PC"}"#,
    )
    .unwrap();
    assert_eq!(req.name, "Hypixel");
    assert_eq!(req.host, "mc.hypixel.net");
    assert_eq!(req.port, Some(25565));
    assert_eq!(req.server_type, "PC");
}

#[test]
fn approve_server_suggestion_request_deserializes_partial_fields() {
    use mc_api_types::request::server_suggestions::ApproveServerSuggestionRequest;
    let req: ApproveServerSuggestionRequest =
        serde_json::from_str(r#"{"name":"Renamed"}"#).unwrap();
    assert_eq!(req.name.as_deref(), Some("Renamed"));
    assert!(req.host.is_none());
    assert!(req.port.is_none());
    assert!(req.server_type.is_none());

    let empty: ApproveServerSuggestionRequest = serde_json::from_str(r#"{}"#).unwrap();
    assert!(empty.name.is_none());
}

#[test]
fn server_suggestion_response_serializes_camel_case() {
    use mc_api_types::request::server_suggestions::ServerSuggestionsListQuery;
    let query: ServerSuggestionsListQuery =
        serde_json::from_str(r#"{"status":"pending"}"#).unwrap();
    assert_eq!(query.status.as_deref(), Some("pending"));

    let response = mc_api_types::ServerSuggestionResponse {
        id: "11111111-1111-1111-1111-111111111111".into(),
        name: "Hypixel".into(),
        host: "mc.hypixel.net".into(),
        port: None,
        server_type: "PC".into(),
        status: "pending".into(),
        suggested_by: Some(mc_api_types::SuggestionAuthorResponse {
            id: "22222222-2222-2222-2222-222222222222".into(),
            name: "alice".into(),
        }),
        created_at: "2026-06-30T12:00:00Z".into(),
        updated_at: "2026-06-30T12:00:00Z".into(),
    };
    let json = serde_json::to_string(&response).unwrap();
    assert_eq!(
        json,
        r#"{"id":"11111111-1111-1111-1111-111111111111","name":"Hypixel","host":"mc.hypixel.net","port":null,"type":"PC","status":"pending","suggestedBy":{"id":"22222222-2222-2222-2222-222222222222","name":"alice"},"createdAt":"2026-06-30T12:00:00Z","updatedAt":"2026-06-30T12:00:00Z"}"#
    );
}
