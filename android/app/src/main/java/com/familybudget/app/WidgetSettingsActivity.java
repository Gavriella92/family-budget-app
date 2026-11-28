package com.familybudget.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;

/** Widget look: background color and how see-through it is. Opens when adding a widget, and from its settings. */
public class WidgetSettingsActivity extends Activity {
    private String theme;
    private int opacity;
    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private FrameLayout preview;
    private TextView previewTitle, previewBig, previewSub, opacityLabel;
    private final Button[] chips = new Button[WidgetTheme.IDS.length];

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private GradientDrawable round(int color, int radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radiusDp));
        return g;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Bundle extras = getIntent().getExtras();
        if (extras != null) widgetId = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        // if the user backs out while adding, the widget is still added with the current look
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));

        theme = Prefs.widgetTheme(this);
        opacity = Prefs.widgetOpacity(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#EEF1FB"));
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        box.setPadding(dp(22), dp(28), dp(22), dp(28));
        scroll.addView(box);

        TextView h = new TextView(this);
        h.setText("🎨 עיצוב הווידג׳ט");
        h.setTextSize(24);
        h.setTypeface(Typeface.DEFAULT_BOLD);
        h.setTextColor(Color.parseColor("#1E2140"));
        box.addView(h);

        // preview on a "wallpaper"
        FrameLayout wall = new FrameLayout(this);
        GradientDrawable wp = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{Color.parseColor("#3A4A8C"), Color.parseColor("#C07A4A"), Color.parseColor("#2E6B5A")});
        wp.setCornerRadius(dp(20));
        wall.setBackground(wp);
        wall.setPadding(dp(22), dp(26), dp(22), dp(26));
        LinearLayout.LayoutParams wl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        wl.topMargin = dp(16);
        box.addView(wall, wl);

        preview = new FrameLayout(this);
        LinearLayout pv = new LinearLayout(this);
        pv.setOrientation(LinearLayout.VERTICAL);
        pv.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        pv.setPadding(dp(16), dp(14), dp(16), dp(14));
        previewTitle = new TextView(this);
        previewTitle.setText("💰 נובמבר");
        previewTitle.setTextSize(13);
        previewTitle.setTypeface(Typeface.DEFAULT_BOLD);
        previewBig = new TextView(this);
        previewBig.setText("נשאר ₪3,210");
        previewBig.setTextSize(22);
        previewBig.setTypeface(Typeface.DEFAULT_BOLD);
        previewSub = new TextView(this);
        previewSub.setText("הוצאתם ₪22,896 מתוך ₪26,106");
        previewSub.setTextSize(13);
        pv.addView(previewTitle);
        pv.addView(previewBig);
        pv.addView(previewSub);
        preview.addView(pv);
        wall.addView(preview, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));

        TextView c = label("צבע הרקע");
        box.addView(c);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < WidgetTheme.IDS.length; i++) {
            Button b = new Button(this);
            b.setAllCaps(false);
            b.setText(WidgetTheme.NAMES[i]);
            b.setTextSize(13);
            final String id = WidgetTheme.IDS[i];
            b.setOnClickListener(v -> { theme = id; refresh(); });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(46), 1);
            lp.setMarginStart(i == 0 ? 0 : dp(6));
            row.addView(b, lp);
            chips[i] = b;
        }
        box.addView(row);

        opacityLabel = label("");
        box.addView(opacityLabel);
        SeekBar seek = new SeekBar(this);
        seek.setMax(100);
        seek.setProgress(opacity);
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean u) { opacity = p; refresh(); }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        box.addView(seek, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(40)));

        TextView tip = new TextView(this);
        tip.setText("0% – שקוף לגמרי, רואים רק את הטקסט על הרקע של הטלפון. 100% – אטום.");
        tip.setTextSize(13);
        tip.setTextColor(Color.parseColor("#6B7091"));
        box.addView(tip);

        Button save = new Button(this);
        save.setText("שמירה");
        save.setAllCaps(false);
        save.setTextSize(17);
        save.setTextColor(Color.WHITE);
        save.setBackground(round(Color.parseColor("#6C6CF5"), 16));
        LinearLayout.LayoutParams sl = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(54));
        sl.topMargin = dp(22);
        box.addView(save, sl);
        save.setOnClickListener(v -> {
            Prefs.setWidgetLook(this, theme, opacity);
            BudgetWidget.render(this, Prefs.lastJson(this), null);
            BudgetWidget.refreshAll(this);
            finish();
        });

        setContentView(scroll);
        refresh();
    }

    private TextView label(String text) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(15);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setTextColor(Color.parseColor("#1E2140"));
        t.setPadding(0, dp(20), 0, dp(8));
        return t;
    }

    private void refresh() {
        WidgetTheme th = WidgetTheme.of(theme, opacity);
        int bg = (th.alpha << 24) | (th.bg & 0x00FFFFFF);
        preview.setBackground(round(bg, 24));
        previewTitle.setTextColor(th.muted);
        previewBig.setTextColor(th.ink);
        previewSub.setTextColor(th.muted);
        opacityLabel.setText("אטימות הרקע: " + opacity + "%");
        for (int i = 0; i < chips.length; i++) {
            boolean on = WidgetTheme.IDS[i].equals(theme);
            WidgetTheme t = WidgetTheme.of(WidgetTheme.IDS[i], 100);
            GradientDrawable g = round(t.bg, 14);
            g.setStroke(dp(on ? 3 : 1), Color.parseColor(on ? "#6C6CF5" : "#D5D9EE"));
            chips[i].setBackground(g);
            chips[i].setTextColor(t.ink);
        }
    }
}
