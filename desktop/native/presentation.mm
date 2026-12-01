// macOS の表示オプション (メニューバー・Dock) を切り替える N-API の部品。desktop/main.js が Projector の全画面の間だけ使う。
//   setHidden(true)  = メニューバーと Dock を出さない (上端にカーソルを持っていっても出ない)
//   setHidden(false) = 既定に戻す
//   ビルド: scripts/build_presentation.sh (desktop/bin/presentation.node を作る。N-API なので Electron の版が変わっても作り直さなくてよい)
#include <node_api.h>
#import <AppKit/AppKit.h>

static napi_value SetHidden(napi_env env, napi_callback_info info){
  size_t argc = 1; napi_value argv[1]; bool hidden = false;
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if(argc > 0) napi_get_value_bool(env, argv[0], &hidden);
  NSApplicationPresentationOptions o = hidden
    ? (NSApplicationPresentationHideDock | NSApplicationPresentationHideMenuBar)
    : NSApplicationPresentationDefault;
  @try{ [NSApp setPresentationOptions:o]; }@catch(NSException *e){}
  napi_value r; napi_get_boolean(env, ([NSApp presentationOptions] & NSApplicationPresentationHideMenuBar) != 0, &r);
  return r;
}

static napi_value Init(napi_env env, napi_value exports){
  napi_value fn;
  napi_create_function(env, "setHidden", NAPI_AUTO_LENGTH, SetHidden, NULL, &fn);
  napi_set_named_property(env, exports, "setHidden", fn);
  return exports;
}
NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
