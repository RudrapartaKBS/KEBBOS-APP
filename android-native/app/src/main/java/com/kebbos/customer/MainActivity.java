package com.kebbos.customer;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public final class MainActivity extends Activity {
    private final NavigationPolicy policy = new NavigationPolicy(BuildConfig.CUSTOMER_URL);
    private WebView web;
    private FrameLayout content;
    private LinearLayout overlay;
    private boolean failed;

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), 0, dp(8), 0);
        TextView title = new TextView(this);
        title.setText("Kebbo’s");
        title.setTextColor(Color.rgb(0, 75, 45));
        title.setTextSize(22);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        Button reload = new Button(this);
        reload.setText("Refresh");
        reload.setAllCaps(false);
        reload.setOnClickListener(v -> openCustomer());
        bar.addView(reload);
        root.addView(bar, new LinearLayout.LayoutParams(-1, dp(54)));

        content = new FrameLayout(this);
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        web = new WebView(this);
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                String url = request.getUrl().toString();
                NavigationPolicy.Destination destination = policy.classify(url);
                if (destination == NavigationPolicy.Destination.CUSTOMER ||
                    destination == NavigationPolicy.Destination.STRIPE) return false;
                if (destination == NavigationPolicy.Destination.EXTERNAL && request.hasGesture()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                    catch (ActivityNotFoundException ignored) { }
                }
                return true;
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                failed = false;
                showLoading();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!failed) hideOverlay();
                CookieManager.getInstance().flush();
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showError();
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) showError();
            }
        });
        content.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        openCustomer();
    }

    private void clearOverlay() {
        if (overlay != null) content.removeView(overlay);
        overlay = null;
    }
    private void hideOverlay() { clearOverlay(); }
    private void addOverlay() {
        clearOverlay();
        overlay = new LinearLayout(this);
        overlay.setOrientation(LinearLayout.VERTICAL);
        overlay.setGravity(Gravity.CENTER);
        overlay.setPadding(dp(20), dp(20), dp(20), dp(20));
        overlay.setBackgroundColor(Color.WHITE);
        content.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
    }
    private void showLoading() {
        addOverlay();
        overlay.addView(new ProgressBar(this));
    }
    private void showError() {
        failed = true;
        addOverlay();
        TextView message = new TextView(this);
        message.setText("Unable to connect to Kebbo’s staging. Check your internet connection and try again.");
        message.setTextColor(Color.DKGRAY);
        message.setGravity(Gravity.CENTER);
        overlay.addView(message);
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(v -> openCustomer());
        overlay.addView(retry);
    }
    private void openCustomer() {
        if (!policy.configured()) { showError(); return; }
        failed = false;
        showLoading();
        web.loadUrl(BuildConfig.CUSTOMER_URL);
    }
    @Override public void onBackPressed() {
        if (!failed && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
    @Override protected void onStop() {
        CookieManager.getInstance().flush();
        super.onStop();
    }
    @Override protected void onDestroy() {
        if (web != null) {
            content.removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }
}
