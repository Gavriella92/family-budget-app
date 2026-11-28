package com.familybudget.app;

import android.content.Context;
import android.content.SharedPreferences;

/** Where the family's server is, and the widget's read-only code. */
final class Prefs {
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("budget", Context.MODE_PRIVATE); }

    static String server(Context c) { return p(c).getString("server", null); }
    static String token(Context c) { return p(c).getString("token", null); }
    static String lastJson(Context c) { return p(c).getString("last", null); }

    static String widgetTheme(Context c) { return p(c).getString("w_theme", "app"); }
    static int widgetOpacity(Context c) { return p(c).getInt("w_opacity", 100); }
    static void setWidgetLook(Context c, String theme, int opacity) {
        p(c).edit().putString("w_theme", theme).putInt("w_opacity", opacity).apply();
    }

    static void setServer(Context c, String s) { p(c).edit().putString("server", s).apply(); }
    static void setToken(Context c, String t) { p(c).edit().putString("token", t).apply(); }
    static void setLastJson(Context c, String j) { p(c).edit().putString("last", j).apply(); }

    /** "x.sslip.io" / "https://x.sslip.io/#home" → "https://x.sslip.io" */
    static String normalize(String raw) {
        if (raw == null) return null;
        String s = raw.trim();
        if (s.isEmpty()) return null;
        if (!s.startsWith("http://") && !s.startsWith("https://")) s = "https://" + s;
        int hash = s.indexOf('#');
        if (hash >= 0) s = s.substring(0, hash);
        int slash = s.indexOf('/', s.indexOf("://") + 3);
        if (slash >= 0) s = s.substring(0, slash);
        return s;
    }
}
