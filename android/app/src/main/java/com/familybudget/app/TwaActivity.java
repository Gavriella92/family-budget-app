package com.familybudget.app;

import android.net.Uri;

import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** The web app, full screen in Chrome. The address comes from the first-time setup. */
public class TwaActivity extends LauncherActivity {
    @Override
    protected Uri getLaunchingUrl() {
        Uri data = getIntent() != null ? getIntent().getData() : null;
        if (data != null && "https".equals(data.getScheme())) return mark(data);
        String server = Prefs.server(this);
        return mark(Uri.parse((server != null ? server : "https://example.invalid") + "/#home"));
    }

    /** ?app=otp tells the page that this app can read an SMS code for it (OtpActivity) */
    private static Uri mark(Uri u) {
        if ("otp".equals(u.getQueryParameter("app"))) return u;
        return u.buildUpon().appendQueryParameter("app", "otp").build();
    }
}
