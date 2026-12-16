package com.modu.reader;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

/**
 * 墨读 Reader —— WebView 套壳主 Activity
 * 关键点：
 *  1. 用 WebViewAssetLoader 以 https 源加载 assets，规避 file:// 安全/同源问题，localStorage 正常
 *  2. 实现 onShowFileChooser，支持 <input type="file"> 导入 TXT/EPUB
 *  3. 声明 configChanges，折叠屏展开/折叠时 WebView 不重建，阅读状态保持
 */
public class MainActivity extends Activity {

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int REQ_FILE_CHOOSER = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);      // localStorage：进度/书签/设置记忆必需
        settings.setAllowFileAccess(false);       // 用 AssetLoader，无需 file://
        settings.setAllowContentAccess(true);
        // 关键：不要用 setUseWideViewPort/setLoadWithOverviewMode，
        // 它们会让 window.innerWidth 失真，导致 H5 无法正确判断内外屏。
        // 保留 index.html 里的 width=device-width，innerWidth 才等于真实 dp 宽度。
        settings.setMediaPlaybackRequiresUserGesture(false);

        // 将 assets/ 映射为 https://appassets.androidplatform.net/assets/
        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });

        // 文件选择器：支持导入本地书籍
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null); // 取消上一次
                filePathCallback = cb;
                Intent intent;
                try {
                    intent = params.createIntent();
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                try {
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                String dataString = data.getDataString();
                if (dataString != null) {
                    results = new Uri[]{Uri.parse(dataString)};
                }
            }
            filePathCallback.onReceiveValue(results); // 取消时必须回调 null，不能是空数组
            filePathCallback = null;
        }
    }

    // 折叠屏展开/折叠、旋转、多窗口：WebView 不重建，主动通知 H5 按新尺寸重排
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        webView.invalidate();
        // window resize 事件在部分折叠场景不会自动触发，这里显式通知 H5 重新检测屏幕形态。
        // postDelayed 等待 WebView 完成新尺寸的布局，再读取 innerWidth/innerHeight。
        webView.postDelayed(new Runnable() {
            @Override public void run() {
                webView.evaluateJavascript(
                    "if(window.__moduRelayout)window.__moduRelayout();", null);
            }
        }, 120);
    }

    // 返回键：在阅读页时先回书架，在书架页时退出
    @Override
    public void onBackPressed() {
        webView.evaluateJavascript(
            "(function(){" +
            "var r=document.getElementById('page-reader');" +
            "if(r&&r.classList.contains('active')){" +
            "var b=document.getElementById('btn-back');if(b){b.click();return true;}}" +
            "return false;})()",
            value -> {
                if (!"true".equals(value)) finish();
            }
        );
    }

    @Override
    protected void onPause() {
        super.onPause();
        // 切后台时通知 H5 保存进度（双保险，H5 自身也监听了 visibilitychange）
        webView.evaluateJavascript("if(window.dispatchEvent)window.dispatchEvent(new Event('pagehide'));", null);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
