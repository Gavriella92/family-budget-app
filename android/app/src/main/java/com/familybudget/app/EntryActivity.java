package com.familybudget.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Launcher. First time: asks for the app's address. With familybudget://connect?server=…&token=…
 * (the "connect widget" button in the app's settings): saves the widget code. Otherwise: opens the app.
 */
public class EntryActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    private void handle(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (data != null && "familybudget".equals(data.getScheme())) {
            String server = Prefs.normalize(data.getQueryParameter("server"));
            String token = data.getQueryParameter("token");
            if ("connect".equals(data.getHost()) && server != null && token != null) {
                Prefs.setServer(this, server);
                Prefs.setToken(this, token);
                BudgetWidget.refreshAll(this);
                Toast.makeText(this, "✅ הווידג׳ט חובר. מוסיפים אותו בלחיצה ארוכה על מסך הבית ← ווידג׳טים", Toast.LENGTH_LONG).show();
                openApp(server + "/#settings/android");
                return;
            }
            if ("otp".equals(data.getHost()) && Prefs.server(this) != null) {
                // wait for an SMS code (savings update) – see OtpActivity
                Intent o = new Intent(this, OtpActivity.class);
                o.setData(data);
                startActivity(o);
                finish();
                return;
            }
            String path = data.getQueryParameter("path");
            if ("open".equals(data.getHost()) && Prefs.server(this) != null) {
                openApp(Prefs.server(this) + "/" + (path != null ? path : "#home"));
                return;
            }
        }
        boolean forceSetup = intent != null && "com.familybudget.app.SETUP".equals(intent.getAction());
        String server = Prefs.server(this);
        if (server == null || forceSetup) showSetup(server);
        else openApp(server + "/#home");
    }

    private void openApp(String url) {
        Intent i = new Intent(this, TwaActivity.class);
        i.setData(Uri.parse(url));
        startActivity(i);
        finish();
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private void showSetup(String current) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        box.setGravity(Gravity.CENTER_VERTICAL);
        box.setPadding(dp(28), dp(28), dp(28), dp(28));
        box.setBackgroundColor(Color.parseColor("#EEF1FB"));

        TextView icon = new TextView(this);
        icon.setText("💰");
        icon.setTextSize(52);
        icon.setGravity(Gravity.CENTER);
        box.addView(icon);

        TextView title = new TextView(this);
        title.setText("התקציב שלנו");
        title.setTextSize(26);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Color.parseColor("#1E2140"));
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView hint = new TextView(this);
        hint.setText("מה הכתובת של האפליקציה שלכם?\nאפשר להעתיק אותה בכרום, או מהגדרות ← אפליקציה לטלפון.");
        hint.setTextSize(15);
        hint.setTextColor(Color.parseColor("#6B7091"));
        hint.setGravity(Gravity.CENTER);
        hint.setPadding(0, dp(10), 0, dp(18));
        box.addView(hint);

        EditText url = new EditText(this);
        url.setHint("https://….sslip.io");
        url.setInputType(InputType.TYPE_TEXT_VARIATION_URI);
        url.setImeOptions(EditorInfo.IME_ACTION_GO);
        url.setTextDirection(View.TEXT_DIRECTION_LTR);
        url.setSingleLine(true);
        url.setPadding(dp(16), dp(14), dp(16), dp(14));
        GradientDrawable field = new GradientDrawable();
        field.setColor(Color.WHITE);
        field.setCornerRadius(dp(16));
        url.setBackground(field);
        if (current != null) url.setText(current);
        box.addView(url, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        Button go = new Button(this);
        go.setText("כניסה");
        go.setTextColor(Color.WHITE);
        go.setTextSize(17);
        go.setAllCaps(false);
        GradientDrawable btn = new GradientDrawable();
        btn.setColor(Color.parseColor("#6C6CF5"));
        btn.setCornerRadius(dp(16));
        go.setBackground(btn);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(54));
        lp.topMargin = dp(14);
        box.addView(go, lp);

        Runnable save = () -> {
            String s = Prefs.normalize(url.getText().toString());
            if (s == null || !s.contains(".")) {
                url.setError("כתובת לא תקינה");
                return;
            }
            if (!s.equals(Prefs.server(this))) Prefs.setToken(this, null);
            Prefs.setServer(this, s);
            BudgetWidget.refreshAll(this);
            openApp(s + "/#home");
        };
        go.setOnClickListener(v -> save.run());
        url.setOnEditorActionListener((v, a, e) -> { save.run(); return true; });
        setContentView(box);
    }
}
