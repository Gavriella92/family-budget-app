package com.familybudget.app;

import android.content.Context;
import android.graphics.Color;
import android.widget.RemoteViews;

/** Widget colors: background color + transparency chosen by the family, text colors that stay readable on it. */
final class WidgetTheme {
    static final String[] IDS = {"app", "white", "brand", "dark"};
    static final String[] NAMES = {"צבע האפליקציה", "לבן", "סגול", "כהה"};

    final int bg, ink, muted, good, warn, bad, divider, alpha;
    final boolean darkBg;

    private WidgetTheme(String id, int opacity) {
        switch (id) {
            case "white":
                bg = Color.WHITE; darkBg = false; break;
            case "brand":
                bg = Color.parseColor("#6C6CF5"); darkBg = true; break;
            case "dark":
                bg = Color.parseColor("#1E2140"); darkBg = true; break;
            default:
                bg = Color.parseColor("#EEF1FB"); darkBg = false;
        }
        ink = darkBg ? Color.WHITE : Color.parseColor("#1E2140");
        muted = darkBg ? Color.parseColor("#D4D6F6") : Color.parseColor("#6B7091");
        good = darkBg ? Color.parseColor("#6EE7A8") : Color.parseColor("#2FA86B");
        warn = darkBg ? Color.parseColor("#FFC861") : Color.parseColor("#E08A12");
        bad = darkBg ? Color.parseColor("#FF8A8A") : Color.parseColor("#E14B4B");
        divider = darkBg ? Color.parseColor("#33FFFFFF") : Color.parseColor("#DDE1F2");
        alpha = Math.round(Math.max(0, Math.min(100, opacity)) * 2.55f);
    }

    static WidgetTheme of(String id, int opacity) { return new WidgetTheme(id, opacity); }

    static WidgetTheme load(Context c) { return new WidgetTheme(Prefs.widgetTheme(c), Prefs.widgetOpacity(c)); }

    /** background color + transparency, refresh icon */
    void frame(RemoteViews v) {
        v.setInt(R.id.bg, "setColorFilter", bg);
        v.setInt(R.id.bg, "setImageAlpha", alpha);
        v.setInt(R.id.refresh, "setColorFilter", muted);
    }

    int level(int lvl) { return lvl == 2 ? bad : lvl == 1 ? warn : good; }
}
