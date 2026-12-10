package com.familybudget.app;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.google.android.gms.auth.api.phone.SmsRetriever;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Status;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads the SMS codes of a savings update (Clal) and sends them to the family's server, one login after the other.
 * Opened from the app's page with familybudget://otp?ticket=<the update's ticket>&back=<address>.
 * Android's "SMS User Consent": when an SMS with a code arrives, Android asks once "allow the app to read this
 * message?" – only that message is read, no SMS permission. The code goes to <server>/api/funds/ticket/code;
 * when the update is done (or a code is wrong) it goes back to the page.
 */
public class OtpActivity extends Activity {
    private static final int CONSENT = 41;
    private static final Pattern CODE = Pattern.compile("(?<!\\d)(\\d{4,8})(?!\\d)");
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private BroadcastReceiver receiver;
    private String server;
    private String ticket;
    private String back;
    private boolean done;
    private boolean listening;
    private int handledStep;      // the login whose SMS we already waited for
    private int failures;
    private TextView title;
    private TextView hint;
    private Button button;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Uri data = getIntent() != null ? getIntent().getData() : null;
        server = Prefs.server(this);
        ticket = data != null ? data.getQueryParameter("ticket") : null;
        back = data != null ? data.getQueryParameter("back") : null;
        // only back to the family's own app
        if (server != null && (back == null || !back.startsWith(server + "/"))) back = server + "/#savings";
        if (server == null || ticket == null) { finish(); return; }
        showWaiting();
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (!SmsRetriever.SMS_RETRIEVED_ACTION.equals(intent.getAction()) || intent.getExtras() == null) return;
                Status status = (Status) intent.getExtras().get(SmsRetriever.EXTRA_STATUS);
                if (status == null) return;
                if (status.getStatusCode() == CommonStatusCodes.SUCCESS) {
                    Intent consent = intent.getExtras().getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT);
                    try {
                        if (consent != null) startActivityForResult(consent, CONSENT);
                    } catch (Exception e) {
                        goBack();
                    }
                } else if (status.getStatusCode() == CommonStatusCodes.TIMEOUT) {
                    goBack();
                }
            }
        };
        IntentFilter f = new IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(receiver, f, SmsRetriever.SEND_PERMISSION, null, Context.RECEIVER_EXPORTED);
        else registerReceiver(receiver, f, SmsRetriever.SEND_PERMISSION, null);
        poll();
    }

    /** Start waiting for the next SMS with a code (any sender: Clal's SMS comes from a name). */
    private void listen() {
        listening = true;
        SmsRetriever.getClient(this).startSmsUserConsent(null).addOnFailureListener(e -> goBack());
    }

    /** Where the update is: a new login → wait for its SMS; finished or a wrong code → back to the page. */
    private void poll() {
        if (done) return;
        IO.execute(() -> {
            JSONObject st = call("GET", "/api/funds/ticket", null);
            ui.post(() -> {
                if (done) return;
                if (st == null) {
                    if (++failures >= 5) { goBack(); return; }
                } else {
                    failures = 0;
                    String status = st.optString("status");
                    int step = st.optInt("step");
                    if ("ok".equals(status) || "failed".equals(status)) { goBack(); return; }
                    if ("need_code".equals(status) && st.optInt("attempt") > 1) { goBack(); return; } // a wrong code – type it in the app
                    String who = st.optString("label");
                    int of = st.optInt("of");
                    String whose = of > 1 && !who.isEmpty() ? " – " + who + " (" + step + "/" + of + ")" : "";
                    if (step > handledStep && ("starting".equals(status) || "need_code".equals(status))) {
                        handledStep = step;
                        if (!listening) listen();
                    }
                    if (listening) {
                        // waiting for this login's SMS
                        title.setText("מחכים ל־SMS עם הקוד" + whose);
                        hint.setText("כשההודעה תגיע, אנדרואיד ישאל אם לתת לאפליקציה לקרוא אותה – לוחצים „אפשר”, והכניסה תמשיך לבד.");
                        button.setText("להקליד בעצמי");
                    } else {
                        // the code was read and sent: what the server is doing now – nothing to type
                        String msg = st.optString("message");
                        title.setText("נכנסים לכלל" + whose);
                        hint.setText(!msg.isEmpty() && !"null".equals(msg) ? "✅ " + msg
                                : "checking".equals(status) ? "✅ הקוד נקרא ונשלח. בודקים אותו…"
                                : "saving".equals(status) ? "✅ שומר…" : "✅ הקוד נקרא ונשלח. ממשיכים…");
                        button.setText("לסגור – העדכון ימשיך ברקע");
                    }
                }
                ui.postDelayed(this::poll, 1500);
            });
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != CONSENT) return;
        listening = false;
        String code = null;
        if (resultCode == RESULT_OK && data != null) {
            String sms = data.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE);
            if (sms != null) {
                Matcher m = CODE.matcher(sms);
                if (m.find()) code = m.group(1);
            }
        }
        if (code == null) { goBack(); return; } // not allowed / no code in it – type it in the app
        final String c = code;
        final int step = handledStep;
        title.setText("נכנסים לכלל");
        hint.setText("✅ הקוד נקרא ונשלח. ממשיכים…");
        button.setText("לסגור – העדכון ימשיך ברקע");
        IO.execute(() -> {
            JSONObject r = null;
            try {
                r = call("POST", "/api/funds/ticket/code?step=" + step, new JSONObject().put("code", c).toString());
            } catch (Exception ignored) { /* below */ }
            if (r == null) ui.post(this::goBack);
        });
    }

    /** One call to the family's server with the update's ticket; null when it didn't work. */
    private JSONObject call(String method, String path, String body) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(server + path).openConnection();
            c.setRequestMethod(method);
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestProperty("X-Otp-Ticket", ticket);
            c.setRequestProperty("Accept", "application/json");
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = c.getResponseCode();
            if (code != 200) { c.disconnect(); return null; }
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = r.readLine()) != null) sb.append(line);
            }
            c.disconnect();
            return new JSONObject(sb.toString());
        } catch (Exception e) {
            return null;
        }
    }

    /** Back to the app's page (it shows how the update went). */
    private void goBack() {
        if (done) return;
        done = true;
        Intent i = new Intent(this, TwaActivity.class);
        i.setData(Uri.parse(back));
        startActivity(i);
        finish();
    }

    @Override
    protected void onDestroy() {
        done = true;
        ui.removeCallbacksAndMessages(null);
        if (receiver != null) {
            try { unregisterReceiver(receiver); } catch (Exception ignored) { /* not registered */ }
        }
        super.onDestroy();
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private void showWaiting() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(24), dp(24), dp(24), dp(20));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.WHITE);
        bg.setCornerRadius(dp(24));
        box.setBackground(bg);

        TextView icon = new TextView(this);
        icon.setText("📱");
        icon.setTextSize(40);
        icon.setGravity(Gravity.CENTER);
        box.addView(icon);

        title = new TextView(this);
        title.setText("מתחברים לכלל…");
        title.setTextSize(19);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Color.parseColor("#1E2140"));
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        hint = new TextView(this);
        hint.setText("עוד רגע כלל ישלחו SMS עם קוד. כשהוא יגיע, אנדרואיד ישאל אם לתת לאפליקציה לקרוא אותו – לוחצים „אפשר”, והכניסה תמשיך לבד.");
        hint.setTextSize(14);
        hint.setTextColor(Color.parseColor("#6B7091"));
        hint.setGravity(Gravity.CENTER);
        hint.setPadding(0, dp(8), 0, dp(16));
        box.addView(hint);

        Button cancel = new Button(this);
        button = cancel;
        cancel.setText("לסגור – העדכון ימשיך ברקע");
        cancel.setAllCaps(false);
        cancel.setTextColor(Color.parseColor("#3D4166"));
        GradientDrawable b = new GradientDrawable();
        b.setColor(Color.parseColor("#EEF1FB"));
        b.setCornerRadius(dp(14));
        cancel.setBackground(b);
        cancel.setOnClickListener(v -> goBack());
        box.addView(cancel, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(48)));

        LinearLayout outer = new LinearLayout(this);
        outer.setGravity(Gravity.CENTER);
        outer.setPadding(dp(28), dp(28), dp(28), dp(28));
        outer.setBackgroundColor(Color.parseColor("#66000000"));
        outer.addView(box, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setContentView(outer);
    }
}
