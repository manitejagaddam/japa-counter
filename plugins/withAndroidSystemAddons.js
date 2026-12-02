const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins');

function getAndroidPackageName(config) {
  return config.android?.package || 'com.japacounter.app';
}

function buildProximityModuleKotlin(pkg) {
  return `package ${pkg}

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class JapaProximityModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), SensorEventListener, LifecycleEventListener {

  private val sensorManager: SensorManager? =
    reactContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
  private val proximitySensor: Sensor? =
    sensorManager?.getDefaultSensor(Sensor.TYPE_PROXIMITY)

  private var isListening = false
  private var wasNear = false
  private var lastTriggerMs = 0L

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = "JapaProximity"

  @ReactMethod
  fun setEnabled(enabled: Boolean) {
    if (enabled == isListening) return
    if (enabled) {
      val sensor = proximitySensor ?: return
      wasNear = false
      sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL)
      isListening = true
    } else {
      sensorManager?.unregisterListener(this)
      isListening = false
      wasNear = false
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by React Native NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by React Native NativeEventEmitter
  }

  override fun onSensorChanged(event: SensorEvent) {
    if (!isListening) return
    val sensor = proximitySensor ?: return
    val distance = event.values.firstOrNull() ?: return
    val nearThreshold = minOf(sensor.maximumRange, 5.0f)
    val isNear = distance < nearThreshold

    if (isNear && !wasNear) {
      val now = SystemClock.elapsedRealtime()
      if (now - lastTriggerMs >= 380L) {
        lastTriggerMs = now
        if (reactContext.hasReactInstance()) {
          try {
            reactContext
              .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
              .emit("JapaProximityNear", "near")
          } catch (_: Throwable) {
            // Ignore transient bridge errors
          }
        }
      }
    }
    wasNear = isNear
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
    // Not used
  }

  override fun onHostResume() {
    if (isListening) {
      proximitySensor?.let { sensor ->
        sensorManager?.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL)
      }
    }
  }

  override fun onHostPause() {
    if (isListening) {
      sensorManager?.unregisterListener(this)
    }
  }

  override fun onHostDestroy() {
    sensorManager?.unregisterListener(this)
    isListening = false
  }
}
`;
}

function buildWidgetModuleKotlin(pkg) {
  return `package ${pkg}

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class JapaWidgetModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "JapaWidgetBridge"

  @ReactMethod
  fun updateWidgetData(
    counterId: String,
    counterName: String,
    mantraText: String,
    todayCount: Int,
    todayMalas: Int,
    beadsPerMala: Int,
    streak: Int
  ) {
    val prefs = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString("counter_id", counterId)
      .putString("counter_name", counterName)
      .putString("mantra_text", mantraText)
      .putInt("today_count", todayCount)
      .putInt("today_malas", todayMalas)
      .putInt("beads_per_mala", beadsPerMala)
      .putInt("streak", streak)
      .apply()

    val manager = AppWidgetManager.getInstance(reactContext)
    val component = ComponentName(reactContext, JapaSummaryWidgetProvider::class.java)
    val ids = manager.getAppWidgetIds(component)
    if (ids.isNotEmpty()) {
      val intent = Intent(reactContext, JapaSummaryWidgetProvider::class.java).apply {
        action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
        putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      }
      reactContext.sendBroadcast(intent)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N_MR1 && counterId.isNotEmpty()) {
      try {
        val shortcutManager = reactContext.getSystemService(ShortcutManager::class.java)
        val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse("japacounter://counter/$counterId")).apply {
          setPackage(reactContext.packageName)
        }
        val shortcut = ShortcutInfo.Builder(reactContext, "last_used_japa")
          .setShortLabel(counterName.take(22))
          .setLongLabel("Continue $counterName")
          .setIcon(Icon.createWithResource(reactContext, R.mipmap.ic_launcher))
          .setIntent(launchIntent)
          .build()
        shortcutManager?.dynamicShortcuts = listOf(shortcut)
      } catch (_: Throwable) {
        // Ignore on devices restricting dynamic shortcuts
      }
    }
  }

  companion object {
    const val PREFS_NAME = "japa_widget_prefs"
  }
}
`;
}

function buildWidgetProviderKotlin(pkg) {
  return `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class JapaSummaryWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray
  ) {
    val prefs = context.getSharedPreferences(JapaWidgetModule.PREFS_NAME, Context.MODE_PRIVATE)
    val counterId = prefs.getString("counter_id", "") ?: ""
    val counterName = prefs.getString("counter_name", "Japa Counter") ?: "Japa Counter"
    val mantraText = prefs.getString("mantra_text", "ॐ नमः शिवाय") ?: "ॐ नमः शिवाय"
    val todayCount = prefs.getInt("today_count", 0)
    val todayMalas = prefs.getInt("today_malas", 0)
    val streak = prefs.getInt("streak", 0)

      val deepLink = if (counterId.isNotEmpty()) {
        "japacounter://counter/$counterId"
      } else {
        "japacounter://"
      }
      val quickTapLink = if (counterId.isNotEmpty()) {
        "japacounter://counter/$counterId?quickTap=1"
      } else {
        "japacounter://"
      }

      for (appWidgetId in appWidgetIds) {
        val views = RemoteViews(context.packageName, R.layout.japa_widget)
        views.setTextViewText(R.id.widget_title, counterName)
        views.setTextViewText(R.id.widget_mantra, mantraText)
        views.setTextViewText(
          R.id.widget_stats,
          "$todayMalas malas • $todayCount today • $streak day streak"
        )

        val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink)).apply {
          setPackage(context.packageName)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val pendingIntent = PendingIntent.getActivity(
          context,
          appWidgetId,
          launchIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)

        val tapIntent = Intent(Intent.ACTION_VIEW, Uri.parse(quickTapLink)).apply {
          setPackage(context.packageName)
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val tapPendingIntent = PendingIntent.getActivity(
          context,
          appWidgetId + 10000,
          tapIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_quick_tap, tapPendingIntent)

        appWidgetManager.updateAppWidget(appWidgetId, views)
      }
  }
}
`;
}

function buildQuickTileServiceKotlin(pkg) {
  return `package ${pkg}

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.annotation.RequiresApi

@RequiresApi(Build.VERSION_CODES.N)
class JapaQuickTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val prefs = getSharedPreferences(JapaWidgetModule.PREFS_NAME, Context.MODE_PRIVATE)
    val name = prefs.getString("counter_name", "Japa Counter") ?: "Japa Counter"
    qsTile?.let { tile ->
      tile.label = name
      tile.state = Tile.STATE_ACTIVE
      tile.updateTile()
    }
  }

  override fun onClick() {
    super.onClick()
    val prefs = getSharedPreferences(JapaWidgetModule.PREFS_NAME, Context.MODE_PRIVATE)
    val counterId = prefs.getString("counter_id", "") ?: ""
    val deepLink = if (counterId.isNotEmpty()) {
      "japacounter://counter/$counterId"
    } else {
      "japacounter://"
    }

    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink)).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val pendingIntent = PendingIntent.getActivity(
        this,
        0,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      startActivityAndCollapse(pendingIntent)
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}
`;
}

function buildAndroidAddonsPackageKotlin(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class JapaAndroidAddonsPackage : ReactPackage {
  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(
      JapaProximityModule(reactContext),
      JapaWidgetModule(reactContext)
    )

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()
}
`;
}

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="#FFF8F0" />
  <stroke android:width="1dp" android:color="#E8D8C4" />
  <corners android:radius="20dp" />
</shape>
`;

const WIDGET_BTN_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="#C26D27" />
  <corners android:radius="14dp" />
</shape>
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:id="@+id/widget_root"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/japa_widget_bg"
  android:orientation="horizontal"
  android:padding="14dp"
  android:gravity="center_vertical">

  <LinearLayout
    android:layout_width="0dp"
    android:layout_height="wrap_content"
    android:layout_weight="1"
    android:orientation="vertical"
    android:paddingEnd="8dp">

    <TextView
      android:id="@+id/widget_title"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:text="Japa Counter"
      android:textColor="#C26D27"
      android:textSize="14sp"
      android:textStyle="bold"
      android:maxLines="1"
      android:ellipsize="end" />

    <TextView
      android:id="@+id/widget_mantra"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="4dp"
      android:text="ॐ नमः शिवाय"
      android:textColor="#241911"
      android:textSize="16sp"
      android:textStyle="bold"
      android:maxLines="1"
      android:ellipsize="end" />

    <TextView
      android:id="@+id/widget_stats"
      android:layout_width="match_parent"
      android:layout_height="wrap_content"
      android:layout_marginTop="6dp"
      android:text="0 malas • 0 today • 0 day streak"
      android:textColor="#6B5749"
      android:textSize="12sp"
      android:maxLines="1"
      android:ellipsize="end" />
  </LinearLayout>

  <TextView
    android:id="@+id/widget_quick_tap"
    android:layout_width="46dp"
    android:layout_height="46dp"
    android:background="@drawable/japa_widget_btn_bg"
    android:text="+1"
    android:textColor="#FFFFFF"
    android:textSize="15sp"
    android:textStyle="bold"
    android:gravity="center" />
</LinearLayout>
`;

function buildShortcutsXml(pkg) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <shortcut
    android:shortcutId="new_mantra"
    android:enabled="true"
    android:icon="@mipmap/ic_launcher"
    android:shortcutShortLabel="@string/shortcut_new_mantra">
    <intent
      android:action="android.intent.action.VIEW"
      android:targetPackage="${pkg}"
      android:data="japacounter://counter/form" />
  </shortcut>
  <shortcut
    android:shortcutId="view_stats"
    android:enabled="true"
    android:icon="@mipmap/ic_launcher"
    android:shortcutShortLabel="@string/shortcut_view_stats">
    <intent
      android:action="android.intent.action.VIEW"
      android:targetPackage="${pkg}"
      android:data="japacounter://(tabs)/stats" />
  </shortcut>
</shortcuts>
`;
}

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:initialLayout="@layout/japa_widget"
  android:minWidth="180dp"
  android:minHeight="96dp"
  android:targetCellWidth="3"
  android:targetCellHeight="2"
  android:resizeMode="horizontal|vertical"
  android:updatePeriodMillis="1800000"
  android:widgetCategory="home_screen|keyguard" />
`;

function withAndroidSystemAddons(config) {
  const pkg = getAndroidPackageName(config);

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const platformRoot = modConfig.modRequest.platformProjectRoot;
      const javaDir = path.join(platformRoot, 'app', 'src', 'main', 'java', ...pkg.split('.'));
      const resDir = path.join(platformRoot, 'app', 'src', 'main', 'res');

      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(
        path.join(javaDir, 'JapaProximityModule.kt'),
        buildProximityModuleKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(javaDir, 'JapaWidgetModule.kt'),
        buildWidgetModuleKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(javaDir, 'JapaSummaryWidgetProvider.kt'),
        buildWidgetProviderKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(javaDir, 'JapaQuickTileService.kt'),
        buildQuickTileServiceKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(javaDir, 'JapaAndroidAddonsPackage.kt'),
        buildAndroidAddonsPackageKotlin(pkg),
        'utf8'
      );

      const drawableDir = path.join(resDir, 'drawable');
      const layoutDir = path.join(resDir, 'layout');
      const xmlDir = path.join(resDir, 'xml');
      const valuesDir = path.join(resDir, 'values');
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.mkdirSync(valuesDir, { recursive: true });

      fs.writeFileSync(path.join(drawableDir, 'japa_widget_bg.xml'), WIDGET_BG_XML, 'utf8');
      fs.writeFileSync(path.join(drawableDir, 'japa_widget_btn_bg.xml'), WIDGET_BTN_BG_XML, 'utf8');
      fs.writeFileSync(path.join(layoutDir, 'japa_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
      fs.writeFileSync(path.join(xmlDir, 'japa_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
      fs.writeFileSync(path.join(xmlDir, 'shortcuts.xml'), buildShortcutsXml(pkg), 'utf8');
      fs.writeFileSync(
        path.join(valuesDir, 'japa_shortcuts_strings.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="shortcut_new_mantra">New Mantra</string>\n  <string name="shortcut_view_stats">Practice Stats</string>\n</resources>\n`,
        'utf8'
      );

      return modConfig;
    },
  ]);

  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('JapaAndroidAddonsPackage()')) {
      const marker = 'PackageList(this).packages.apply {';
      if (contents.includes(marker)) {
        contents = contents.replace(
          marker,
          `${marker}\n          add(JapaAndroidAddonsPackage())`
        );
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  config = withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    app.receiver = app.receiver || [];
    const hasWidgetReceiver = app.receiver.some(
      (r) => r.$?.['android:name'] === '.JapaSummaryWidgetProvider'
    );
    if (!hasWidgetReceiver) {
      app.receiver.push({
        $: {
          'android:name': '.JapaSummaryWidgetProvider',
          'android:exported': 'true',
          'android:label': 'Japa Counter',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/japa_widget_info',
            },
          },
        ],
      });
    }

    app.service = app.service || [];
    const hasTileService = app.service.some(
      (s) => s.$?.['android:name'] === '.JapaQuickTileService'
    );
    if (!hasTileService) {
      app.service.push({
        $: {
          'android:name': '.JapaQuickTileService',
          'android:exported': 'true',
          'android:icon': '@mipmap/ic_launcher',
          'android:label': 'Japa Counter',
          'android:permission': 'android.permission.BIND_QUICK_SETTINGS_TILE',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.service.quicksettings.action.QS_TILE' } },
            ],
          },
        ],
      });
    }

    const mainActivity = (app.activity || []).find(
      (a) => a.$?.['android:name'] === '.MainActivity'
    );
    if (mainActivity) {
      mainActivity['meta-data'] = mainActivity['meta-data'] || [];
      const hasShortcuts = mainActivity['meta-data'].some(
        (m) => m.$?.['android:name'] === 'android.app.shortcuts'
      );
      if (!hasShortcuts) {
        mainActivity['meta-data'].push({
          $: {
            'android:name': 'android.app.shortcuts',
            'android:resource': '@xml/shortcuts',
          },
        });
      }
    }

    return modConfig;
  });

  return config;
}

module.exports = withAndroidSystemAddons;
