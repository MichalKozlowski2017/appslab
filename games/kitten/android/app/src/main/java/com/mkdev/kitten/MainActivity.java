package com.mkdev.kitten;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        immersive();
        WebView page = getBridge().getWebView();
        // The interface has one size, whatever the text size of the phone.
        page.getSettings().setTextZoom(100);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            /** The page closes what is open. Otherwise the game goes to the background: a destroyed page would lose its last save. */
            @Override
            public void handleOnBackPressed() {
                page.evaluateJavascript("dispatchEvent(new Event('back', { cancelable: true }))", (unhandled) -> {
                    if (!"false".equals(unhandled)) moveTaskToBack(true);
                });
            }
        });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    /** Full screen: the system bars come back for a moment after a swipe from the edge. */
    private void immersive() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        // Without this the strip beside the camera stays black.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams window = getWindow().getAttributes();
            window.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(window);
        }
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.hide(WindowInsetsCompat.Type.systemBars());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
