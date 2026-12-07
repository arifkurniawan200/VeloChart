mod cache;

use cache::{CachedCandle, LocalCandleCache};
use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};
use tauri_plugin_notification::NotificationExt;

#[derive(Debug, Clone, Serialize)]
struct WindowSyncPayload {
    event_type: String,
    symbol: String,
    time: Option<i64>,
}

#[tauri::command]
fn cache_candles(
    cache: State<LocalCandleCache>,
    symbol: String,
    timeframe: String,
    candles: Vec<CachedCandle>,
) -> Result<usize, String> {
    cache
        .upsert_candles(&symbol, &timeframe, &candles)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn load_cached_candles(
    cache: State<LocalCandleCache>,
    symbol: String,
    timeframe: String,
    limit: Option<usize>,
) -> Result<Vec<CachedCandle>, String> {
    cache
        .load_candles(&symbol, &timeframe, limit.unwrap_or(100_000))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn detach_chart_window(app: AppHandle, symbol: String, timeframe: String) -> Result<String, String> {
    let label = format!("chart-{}", symbol.replace('.', "-").to_lowercase());
    if let Some(win) = app.get_webview_window(&label) {
        let _ = win.set_focus();
        return Ok(label);
    }
    let url = format!("/?symbol={symbol}&tf={timeframe}&detached=1");
    WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(url.into()))
        .title(format!("VeloChart · {symbol} ({timeframe})"))
        .inner_size(960.0, 620.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(label)
}

#[tauri::command]
fn sync_window_event(
    app: AppHandle,
    event_type: String,
    symbol: String,
    time: Option<i64>,
) -> Result<(), String> {
    app.emit("velochart://sync", WindowSyncPayload { event_type, symbol, time })
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn send_native_alert(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            std::fs::create_dir_all(&data_dir)?;
            let db_path = data_dir.join("velochart-candles.sqlite");
            let cache = LocalCandleCache::open(&db_path)
                .expect("failed to initialize local SQLite candle cache");
            app.manage(cache);

            // System Tray with Show/Hide & Quit
            let show_item = MenuItem::with_id(app, "show", "Show VeloChart", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
            TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            // Global Hotkey (Ctrl+Shift+V / Alt+Space quick toggle)
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyV);
            let _ = app.global_shortcut().on_shortcut(shortcut, |app, _sc, _ev| {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cache_candles,
            load_cached_candles,
            detach_chart_window,
            sync_window_event,
            send_native_alert
        ])
        .run(tauri::generate_context!())
        .expect("error while running VeloChart desktop");
}
