package com.mkdev.glut;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Wtyczki z kodu aplikacji (nie z npm) rejestrujemy przed startem mostka.
        registerPlugin(GameServicesPlugin.class);
        super.onCreate(savedInstanceState);
        immersive();
        // The phone has no working WebView: Capacitor shows its own message.
        if (getBridge() == null) return;
        WebView page = getBridge().getWebView();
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

    /** Gra na pełnym ekranie: paski systemowe ukryte, wracają na chwilę po przeciągnięciu od krawędzi. */
    private void immersive() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
