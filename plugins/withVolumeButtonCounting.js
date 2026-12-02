const fs = require('fs');
const path = require('path');
const {
  withDangerousMod,
  withMainActivity,
  withMainApplication,
} = require('@expo/config-plugins');

function getAndroidPackageName(config) {
  return config.android?.package || 'com.japacounter.app';
}

function buildModuleKotlin(pkg) {
  return `package ${pkg}

import android.view.KeyEvent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class JapaKeyEventModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  init {
    attach(reactContext)
  }

  override fun getName(): String = "JapaKeyEvent"

  @ReactMethod
  fun setEnabled(enabled: Boolean) {
    isInterceptEnabled = enabled
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by React Native NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by React Native NativeEventEmitter
  }

  companion object {
    @Volatile
    var isInterceptEnabled: Boolean = false

    @Volatile
    private var activeContext: ReactApplicationContext? = null

    fun attach(context: ReactApplicationContext) {
      activeContext = context
    }

    fun handleKeyEvent(event: KeyEvent): Boolean {
      if (!isInterceptEnabled) return false

      val keyName = when (event.keyCode) {
        KeyEvent.KEYCODE_VOLUME_UP -> "volume_up"
        KeyEvent.KEYCODE_VOLUME_DOWN -> "volume_down"
        KeyEvent.KEYCODE_HEADSETHOOK -> "headset_hook"
        KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> "media_play_pause"
        else -> return false
      }

      if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
        val ctx = activeContext
        if (ctx != null && ctx.hasReactInstance()) {
          try {
            ctx
              .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
              .emit("JapaHardwareKey", keyName)
          } catch (_: Throwable) {
            // Ignore transient JS bridge unavailability during app lifecycle transitions
          }
        }
      }
      return true
    }
  }
}
`;
}

function buildPackageKotlin(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class JapaKeyEventPackage : ReactPackage {
  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(JapaKeyEventModule(reactContext))

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()
}
`;
}

function withVolumeButtonCounting(config) {
  const pkg = getAndroidPackageName(config);

  // 1. Write Kotlin native module + package files
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const packageDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkg.split('.')
      );
      fs.mkdirSync(packageDir, { recursive: true });
      fs.writeFileSync(
        path.join(packageDir, 'JapaKeyEventModule.kt'),
        buildModuleKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(packageDir, 'JapaKeyEventPackage.kt'),
        buildPackageKotlin(pkg),
        'utf8'
      );
      return modConfig;
    },
  ]);

  // 2. Register JapaKeyEventPackage in MainApplication.kt
  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes('JapaKeyEventPackage()')) {
      const marker = 'PackageList(this).packages.apply {';
      if (contents.includes(marker)) {
        contents = contents.replace(
          marker,
          `${marker}\n          add(JapaKeyEventPackage())`
        );
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  // 3. Intercept hardware volume & media keys in MainActivity.kt
  config = withMainActivity(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes('import android.view.KeyEvent')) {
      contents = contents.replace(
        'import android.os.Bundle',
        'import android.os.Bundle\nimport android.view.KeyEvent'
      );
    }

    if (!contents.includes('JapaKeyEventModule.handleKeyEvent')) {
      const classHeader = 'class MainActivity : ReactActivity() {';
      if (contents.includes(classHeader)) {
        contents = contents.replace(
          classHeader,
          `${classHeader}
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (JapaKeyEventModule.handleKeyEvent(event)) {
      return true
    }
    return super.dispatchKeyEvent(event)
  }
`
        );
      }
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
}

module.exports = withVolumeButtonCounting;
