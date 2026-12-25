import { createZipBytes } from './zipBuilder';

export interface AndroidAppConfig {
  appName: string;
  packageName: string;
  bluetoothDeviceName: string;
  defaultSensitivity: number;
  maxHoverDistanceMm: number;
  enableProHoverDrag: boolean;
  includeWifiFallback: boolean;
  defaultWifiPort: number;
}

export interface AndroidProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'properties' | 'markdown';
  summary: string;
  content: string;
}

export const DEFAULT_ANDROID_APP_CONFIG: AndroidAppConfig = {
  appName: 'BookPen Mouse',
  packageName: 'com.bookpen.spenmouse',
  bluetoothDeviceName: 'BookPen S-Pen Mouse',
  defaultSensitivity: 1.6,
  maxHoverDistanceMm: 12.0,
  enableProHoverDrag: false,
  includeWifiFallback: true,
  defaultWifiPort: 8765,
};

export function sanitizePackageName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.+|\.+$/g, '');

  const parts = cleaned
    .split('.')
    .filter((seg) => seg.length > 0)
    .map((seg) => (/^[a-z]/.test(seg) ? seg : `a${seg}`));

  if (parts.length < 2) {
    return DEFAULT_ANDROID_APP_CONFIG.packageName;
  }
  return parts.join('.');
}

function escapeKotlinString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateAndroidProjectFiles(rawConfig: AndroidAppConfig): AndroidProjectFile[] {
  const pkg = sanitizePackageName(rawConfig.packageName);
  const pkgPath = pkg.replace(/\./g, '/');
  const appName = rawConfig.appName.trim() || DEFAULT_ANDROID_APP_CONFIG.appName;
  const btName =
    rawConfig.bluetoothDeviceName.trim().slice(0, 32) ||
    DEFAULT_ANDROID_APP_CONFIG.bluetoothDeviceName;
  const sensitivity = Math.max(0.5, Math.min(4.0, Number(rawConfig.defaultSensitivity) || 1.6));
  const maxHoverMm = Math.max(3.0, Math.min(24.0, Number(rawConfig.maxHoverDistanceMm) || 12.0));
  const proHoverDrag = Boolean(rawConfig.enableProHoverDrag);
  const includeWifi = Boolean(rawConfig.includeWifiFallback);
  const wifiPort = Math.max(1024, Math.min(65535, Math.round(rawConfig.defaultWifiPort || 8765)));

  const files: AndroidProjectFile[] = [];

  files.push({
    path: 'settings.gradle.kts',
    language: 'gradle',
    summary: 'Gradle 프로젝트 및 저장소 설정',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "BookPenMouse"
include(":app")
`,
  });

  files.push({
    path: 'build.gradle.kts',
    language: 'gradle',
    summary: 'AGP 8.7.3 + Kotlin 2.0.21 루트 빌드 설정',
    content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
  });

  files.push({
    path: 'gradle.properties',
    language: 'properties',
    summary: 'AndroidX 및 JVM 메모리 설정',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  });

  files.push({
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    summary: 'Gradle 8.9 배포판 지정',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  });

  files.push({
    path: 'app/build.gradle.kts',
    language: 'gradle',
    summary: '앱 모듈 설정 (SDK 35, minSdk 28 BluetoothHidDevice)',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 28
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.constraintlayout:constraintlayout:2.2.0")
}
`,
  });

  files.push({
    path: 'app/proguard-rules.pro',
    language: 'properties',
    summary: 'ProGuard 기본 규칙',
    content: `# Keep Bluetooth HID and S Pen input classes
-keep class ${pkg}.** { *; }
`,
  });

  files.push({
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    summary: 'Android 12~16 Bluetooth HID 권한 및 메인 액티비티 선언',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Android 11 이하 Bluetooth 권한 -->
    <uses-permission
        android:name="android.permission.BLUETOOTH"
        android:maxSdkVersion="30" />
    <uses-permission
        android:name="android.permission.BLUETOOTH_ADMIN"
        android:maxSdkVersion="30" />

    <!-- Android 12~16 (Galaxy S26 Ultra) Bluetooth HID 권한 -->
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" />
    <uses-permission
        android:name="android.permission.BLUETOOTH_SCAN"
        android:usesPermissionFlags="neverForLocation" />
${includeWifi ? '\n    <!-- 로컬 Wi-Fi WebSocket 모드 (BookPen_MousePad.bat 호환) -->\n    <uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />' : ''}
    <uses-feature
        android:name="android.hardware.bluetooth"
        android:required="true" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.BookPenMouse"${includeWifi ? '\n        android:usesCleartextTraffic="true"' : ''}>

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  });

  files.push({
    path: `app/src/main/java/${pkgPath}/HidDescriptor.kt`,
    language: 'kotlin',
    summary: '표준 USB HID 상대좌표 마우스 디스크립터 (Report ID 1, 4바이트 패킷)',
    content: `package ${pkg}

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

object HidDescriptor {
    const val REPORT_ID_MOUSE: Int = 1

    const val BUTTON_LEFT: Int = 0x01
    const val BUTTON_RIGHT: Int = 0x02
    const val BUTTON_MIDDLE: Int = 0x04

    val MOUSE_REPORT_DESCRIPTOR: ByteArray = byteArrayOf(
        0x05.toByte(), 0x01.toByte(), // USAGE_PAGE (Generic Desktop)
        0x09.toByte(), 0x02.toByte(), // USAGE (Mouse)
        0xA1.toByte(), 0x01.toByte(), // COLLECTION (Application)
        0x85.toByte(), 0x01.toByte(), //   REPORT_ID (1)
        0x09.toByte(), 0x01.toByte(), //   USAGE (Pointer)
        0xA1.toByte(), 0x00.toByte(), //   COLLECTION (Physical)
        0x05.toByte(), 0x09.toByte(), //     USAGE_PAGE (Button)
        0x19.toByte(), 0x01.toByte(), //     USAGE_MINIMUM (Button 1)
        0x29.toByte(), 0x03.toByte(), //     USAGE_MAXIMUM (Button 3)
        0x15.toByte(), 0x00.toByte(), //     LOGICAL_MINIMUM (0)
        0x25.toByte(), 0x01.toByte(), //     LOGICAL_MAXIMUM (1)
        0x95.toByte(), 0x03.toByte(), //     REPORT_COUNT (3)
        0x75.toByte(), 0x01.toByte(), //     REPORT_SIZE (1)
        0x81.toByte(), 0x02.toByte(), //     INPUT (Data,Var,Abs)
        0x95.toByte(), 0x01.toByte(), //     REPORT_COUNT (1)
        0x75.toByte(), 0x05.toByte(), //     REPORT_SIZE (5)
        0x81.toByte(), 0x03.toByte(), //     INPUT (Cnst,Var,Abs)
        0x05.toByte(), 0x01.toByte(), //     USAGE_PAGE (Generic Desktop)
        0x09.toByte(), 0x30.toByte(), //     USAGE (X)
        0x09.toByte(), 0x31.toByte(), //     USAGE (Y)
        0x09.toByte(), 0x38.toByte(), //     USAGE (Wheel)
        0x15.toByte(), 0x81.toByte(), //     LOGICAL_MINIMUM (-127)
        0x25.toByte(), 0x7F.toByte(), //     LOGICAL_MAXIMUM (127)
        0x75.toByte(), 0x08.toByte(), //     REPORT_SIZE (8)
        0x95.toByte(), 0x03.toByte(), //     REPORT_COUNT (3)
        0x81.toByte(), 0x06.toByte(), //     INPUT (Data,Var,Rel)
        0xC0.toByte(),                //   END_COLLECTION
        0xC0.toByte()                 // END_COLLECTION
    )

    fun buildMouseReports(buttons: Int, dx: Int, dy: Int, wheel: Int = 0): List<ByteArray> {
        val reports = mutableListOf<ByteArray>()
        var remX = dx
        var remY = dy
        var remW = wheel

        do {
            val stepX = max(-127, min(127, remX))
            val stepY = max(-127, min(127, remY))
            val stepW = max(-127, min(127, remW))
            reports.add(
                byteArrayOf(
                    (buttons and 0x07).toByte(),
                    stepX.toByte(),
                    stepY.toByte(),
                    stepW.toByte()
                )
            )
            remX -= stepX
            remY -= stepY
            remW -= stepW
        } while (abs(remX) > 0 || abs(remY) > 0 || abs(remW) > 0)

        return reports
    }
}
`,
  });

  files.push({
    path: `app/src/main/java/${pkgPath}/OneEuroFilter.kt`,
    language: 'kotlin',
    summary: '1€ 적응형 호버링 떨림 보정 필터 및 착지 순간 흔들림 억제기',
    content: `package ${pkg}

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.hypot

class OneEuroFilter1D(
    private val minCutoff: Float = 1.6f,
    private val beta: Float = 0.015f,
    private val dCutoff: Float = 1.0f
) {
    private var prevRaw: Float = 0f
    private var prevFiltered: Float = 0f
    private var prevDeriv: Float = 0f
    private var prevTimeSec: Double = -1.0

    fun reset() {
        prevTimeSec = -1.0
    }

    fun filter(value: Float, timestampMs: Long): Float {
        val timeSec = timestampMs / 1000.0
        if (prevTimeSec < 0.0) {
            prevRaw = value
            prevFiltered = value
            prevDeriv = 0f
            prevTimeSec = timeSec
            return value
        }

        val dt = (timeSec - prevTimeSec).toFloat().coerceIn(0.001f, 0.2f)
        prevTimeSec = timeSec

        val rawDeriv = (value - prevRaw) / dt
        prevRaw = value

        val alphaD = smoothingFactor(dt, dCutoff)
        val filteredDeriv = lerp(prevDeriv, rawDeriv, alphaD)
        prevDeriv = filteredDeriv

        val adaptiveCutoff = minCutoff + beta * abs(filteredDeriv)
        val alpha = smoothingFactor(dt, adaptiveCutoff)
        val filtered = lerp(prevFiltered, value, alpha)
        prevFiltered = filtered
        return filtered
    }

    private fun smoothingFactor(dt: Float, cutoffHz: Float): Float {
        val tau = (1.0 / (2.0 * PI * cutoffHz.toDouble())).toFloat()
        return 1.0f / (1.0f + tau / dt)
    }

    private fun lerp(prev: Float, next: Float, alpha: Float): Float {
        return alpha * next + (1f - alpha) * prev
    }
}

class OneEuroFilter2D(
    minCutoff: Float = 1.6f,
    beta: Float = 0.015f,
    dCutoff: Float = 1.0f
) {
    private val filterX = OneEuroFilter1D(minCutoff, beta, dCutoff)
    private val filterY = OneEuroFilter1D(minCutoff, beta, dCutoff)

    fun reset() {
        filterX.reset()
        filterY.reset()
    }

    fun filter(x: Float, y: Float, timestampMs: Long): Pair<Float, Float> {
        return Pair(
            filterX.filter(x, timestampMs),
            filterY.filter(y, timestampMs)
        )
    }
}

object LandingStabilizer {
    private const val FREEZE_WINDOW_MS = 38L
    private const val MAX_SUPPRESSED_PX = 8.0f

    fun shouldSuppress(elapsedSinceDownMs: Long, totalTravelPx: Float): Boolean {
        return elapsedSinceDownMs in 0..FREEZE_WINDOW_MS && totalTravelPx < MAX_SUPPRESSED_PX
    }

    fun distancePx(x1: Float, y1: Float, x2: Float, y2: Float): Float {
        return hypot(x2 - x1, y2 - y1)
    }
}
`,
  });

  files.push({
    path: `app/src/main/java/${pkgPath}/MouseTransport.kt`,
    language: 'kotlin',
    summary: 'Bluetooth HID 및 Wi-Fi WebSocket 공통 입력 전송 인터페이스',
    content: `package ${pkg}

interface MouseTransport {
    fun moveRelative(dx: Float, dy: Float)
    fun leftClick()
    fun doubleClick()
    fun rightClick()
    fun setLeftPressed(pressed: Boolean)
    fun scroll(steps: Int)
    fun disconnect()
}
`,
  });

  files.push({
    path: `app/src/main/java/${pkgPath}/BluetoothHidMouseController.kt`,
    language: 'kotlin',
    summary: 'Android BluetoothHidDevice 기반 무설치 하드웨어 마우스 컨트롤러',
    content: `package ${pkg}

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHidDevice
import android.bluetooth.BluetoothHidDeviceAppQosSettings
import android.bluetooth.BluetoothHidDeviceAppSdpSettings
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.Context
import android.os.Handler
import android.os.Looper
import java.util.concurrent.Executors
import kotlin.math.truncate

class BluetoothHidMouseController(
    private val context: Context,
    private val deviceDisplayName: String = "${escapeKotlinString(btName)}",
    private val onStateChanged: (statusText: String, connected: Boolean, hostName: String?) -> Unit
) : MouseTransport {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val btExecutor = Executors.newSingleThreadExecutor()

    private val bluetoothAdapter: BluetoothAdapter? =
        (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    private var hidDevice: BluetoothHidDevice? = null
    private var connectedHost: BluetoothDevice? = null
    private var isAppRegistered: Boolean = false

    private val lock = Any()
    private var buttonMask: Int = 0
    private var fracX: Float = 0f
    private var fracY: Float = 0f

    private val serviceListener = object : BluetoothProfile.ServiceListener {
        @SuppressLint("MissingPermission")
        override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            val deviceProxy = proxy as BluetoothHidDevice
            hidDevice = deviceProxy
            registerHidApp(deviceProxy)
        }

        override fun onServiceDisconnected(profile: Int) {
            if (profile != BluetoothProfile.HID_DEVICE) return
            hidDevice = null
            connectedHost = null
            isAppRegistered = false
            notifyState("Bluetooth HID 서비스 연결 끊김", false, null)
        }
    }

    private val hidCallback = object : BluetoothHidDevice.Callback() {
        @SuppressLint("MissingPermission")
        override fun onAppStatusChanged(pluggedDevice: BluetoothDevice?, registered: Boolean) {
            isAppRegistered = registered
            if (registered) {
                val pluggedName = pluggedDevice?.name
                if (pluggedDevice != null) {
                    hidDevice?.connect(pluggedDevice)
                    notifyState("HID 등록됨 · $pluggedName 연결 시도 중", false, pluggedName)
                } else {
                    notifyState("HID 마우스 준비됨 · PC를 선택하세요", false, null)
                }
            } else {
                connectedHost = null
                notifyState("HID 등록 해제됨", false, null)
            }
        }

        @SuppressLint("MissingPermission")
        override fun onConnectionStateChanged(device: BluetoothDevice?, state: Int) {
            val hostName = device?.name ?: device?.address ?: "Windows PC"
            when (state) {
                BluetoothProfile.STATE_CONNECTED -> {
                    connectedHost = device
                    synchronized(lock) {
                        buttonMask = 0
                        fracX = 0f
                        fracY = 0f
                    }
                    notifyState("Bluetooth HID 연결됨 · $hostName", true, hostName)
                }
                BluetoothProfile.STATE_CONNECTING -> {
                    notifyState("$hostName 연결 중...", false, hostName)
                }
                BluetoothProfile.STATE_DISCONNECTED -> {
                    if (connectedHost?.address == device?.address) {
                        connectedHost = null
                    }
                    notifyState("연결 해제됨 · PC를 선택해 다시 연결", false, null)
                }
            }
        }

        @SuppressLint("MissingPermission")
        override fun onGetReport(device: BluetoothDevice?, type: Byte, id: Byte, bufferSize: Int) {
            val proxy = hidDevice ?: return
            if (device != null) {
                proxy.replyReport(
                    device,
                    type,
                    id,
                    byteArrayOf(buttonMask.toByte(), 0, 0, 0)
                )
            }
        }

        @SuppressLint("MissingPermission")
        override fun onSetReport(device: BluetoothDevice?, type: Byte, id: Byte, data: ByteArray?) {
            val proxy = hidDevice ?: return
            if (device != null) {
                proxy.reportError(device, BluetoothHidDevice.ERROR_RSP_SUCCESS)
            }
        }
    }

    @SuppressLint("MissingPermission")
    fun start() {
        val adapter = bluetoothAdapter
        if (adapter == null) {
            notifyState("Bluetooth를 지원하지 않는 기기", false, null)
            return
        }
        if (!adapter.isEnabled) {
            notifyState("휴대폰 블루투스를 켜주세요", false, null)
            return
        }
        notifyState("Bluetooth HID 프로필 초기화 중...", false, null)
        adapter.getProfileProxy(context, serviceListener, BluetoothProfile.HID_DEVICE)
    }

    @SuppressLint("MissingPermission")
    private fun registerHidApp(proxy: BluetoothHidDevice) {
        val sdp = BluetoothHidDeviceAppSdpSettings(
            deviceDisplayName,
            "Galaxy S Pen Precision Mouse",
            "BookPen Bridge",
            BluetoothHidDevice.SUBCLASS1_MOUSE,
            HidDescriptor.MOUSE_REPORT_DESCRIPTOR
        )
        val outQos = BluetoothHidDeviceAppQosSettings(
            BluetoothHidDeviceAppQosSettings.SERVICE_BEST_EFFORT,
            800,
            9,
            0,
            11250,
            BluetoothHidDeviceAppQosSettings.MAX
        )
        val ok = proxy.registerApp(sdp, null, outQos, btExecutor, hidCallback)
        if (!ok) {
            notifyState("HID 앱 등록 실패 (다른 HID 앱 종료 후 재시도)", false, null)
        }
    }

    @SuppressLint("MissingPermission")
    fun getBondedDevices(): List<BluetoothDevice> {
        val adapter = bluetoothAdapter ?: return emptyList()
        return adapter.bondedDevices
            ?.sortedBy { it.name ?: it.address }
            ?: emptyList()
    }

    @SuppressLint("MissingPermission")
    fun connectToHost(device: BluetoothDevice) {
        val proxy = hidDevice
        if (proxy == null || !isAppRegistered) {
            notifyState("HID 초기화 대기 중... 잠시 후 다시 시도", false, null)
            return
        }
        connectedHost?.let { existing ->
            if (existing.address != device.address) {
                proxy.disconnect(existing)
            }
        }
        val hostName = device.name ?: device.address
        notifyState("$hostName 에 HID 마우스 연결 요청 중...", false, hostName)
        proxy.connect(device)
    }

    @SuppressLint("MissingPermission")
    override fun moveRelative(dx: Float, dy: Float) {
        val intX: Int
        val intY: Int
        val mask: Int
        synchronized(lock) {
            fracX += dx
            fracY += dy
            intX = truncate(fracX).toInt()
            intY = truncate(fracY).toInt()
            fracX -= intX
            fracY -= intY
            mask = buttonMask
        }
        if (intX == 0 && intY == 0) return
        sendMousePackets(mask, intX, intY, 0)
    }

    @SuppressLint("MissingPermission")
    override fun setLeftPressed(pressed: Boolean) {
        val mask: Int
        synchronized(lock) {
            buttonMask = if (pressed) {
                buttonMask or HidDescriptor.BUTTON_LEFT
            } else {
                buttonMask and HidDescriptor.BUTTON_LEFT.inv()
            }
            mask = buttonMask
        }
        sendMousePackets(mask, 0, 0, 0)
    }

    override fun leftClick() {
        btExecutor.execute {
            sendButtonTap(HidDescriptor.BUTTON_LEFT)
        }
    }

    override fun doubleClick() {
        btExecutor.execute {
            sendButtonTap(HidDescriptor.BUTTON_LEFT)
            Thread.sleep(45)
            sendButtonTap(HidDescriptor.BUTTON_LEFT)
        }
    }

    override fun rightClick() {
        btExecutor.execute {
            sendButtonTap(HidDescriptor.BUTTON_RIGHT)
        }
    }

    override fun scroll(steps: Int) {
        if (steps == 0) return
        val mask = synchronized(lock) { buttonMask }
        sendMousePackets(mask, 0, 0, steps)
    }

    private fun sendButtonTap(bit: Int) {
        val downMask: Int
        val upMask: Int
        synchronized(lock) {
            downMask = buttonMask or bit
            upMask = buttonMask and bit.inv()
            buttonMask = upMask
        }
        sendMousePackets(downMask, 0, 0, 0)
        Thread.sleep(16)
        sendMousePackets(upMask, 0, 0, 0)
    }

    @SuppressLint("MissingPermission")
    private fun sendMousePackets(mask: Int, dx: Int, dy: Int, wheel: Int) {
        val proxy = hidDevice ?: return
        val host = connectedHost ?: return
        val packets = HidDescriptor.buildMouseReports(mask, dx, dy, wheel)
        for (packet in packets) {
            proxy.sendReport(host, HidDescriptor.REPORT_ID_MOUSE, packet)
        }
    }

    @SuppressLint("MissingPermission")
    override fun disconnect() {
        val proxy = hidDevice
        val host = connectedHost
        if (proxy != null && host != null) {
            proxy.disconnect(host)
        }
        connectedHost = null
    }

    @SuppressLint("MissingPermission")
    fun release() {
        val proxy = hidDevice
        if (proxy != null) {
            connectedHost?.let { proxy.disconnect(it) }
            if (isAppRegistered) {
                proxy.unregisterApp()
            }
            bluetoothAdapter?.closeProfileProxy(BluetoothProfile.HID_DEVICE, proxy)
        }
        hidDevice = null
        connectedHost = null
        isAppRegistered = false
        btExecutor.shutdownNow()
    }

    private fun notifyState(status: String, connected: Boolean, hostName: String?) {
        mainHandler.post { onStateChanged(status, connected, hostName) }
    }
}
`,
  });

  if (includeWifi) {
    files.push({
      path: `app/src/main/java/${pkgPath}/WifiWebSocketClient.kt`,
      language: 'kotlin',
      summary: 'BookPen_MousePad.bat 로컬 WebSocket(/ws) 초저지연 클라이언트 (외부 라이브러리 없음)',
      content: `package ${pkg}

import android.os.Handler
import android.os.Looper
import android.util.Base64
import java.io.BufferedInputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.security.SecureRandom
import java.util.concurrent.Executors
import kotlin.math.truncate

class WifiWebSocketClient(
    private val onStateChanged: (statusText: String, connected: Boolean) -> Unit
) : MouseTransport {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val ioExecutor = Executors.newSingleThreadExecutor()
    private val random = SecureRandom()

    @Volatile
    private var socket: Socket? = null
    @Volatile
    private var output: OutputStream? = null
    @Volatile
    private var isConnected: Boolean = false

    private val accLock = Any()
    private var fracX: Float = 0f
    private var fracY: Float = 0f

    fun connect(host: String, port: Int = ${wifiPort}) {
        ioExecutor.execute {
            closeInternal()
            notifyState("Wi-Fi 연결 중 ($host:$port)...", false)
            try {
                val sock = Socket()
                sock.tcpNoDelay = true
                sock.connect(InetSocketAddress(host.trim(), port), 4000)

                val keyBytes = ByteArray(16)
                random.nextBytes(keyBytes)
                val secKey = Base64.encodeToString(keyBytes, Base64.NO_WRAP)

                val out = sock.getOutputStream()
                val req = buildString {
                    append("GET /ws HTTP/1.1\\r\\n")
                    append("Host: \${host.trim()}:\$port\\r\\n")
                    append("Upgrade: websocket\\r\\n")
                    append("Connection: Upgrade\\r\\n")
                    append("Sec-WebSocket-Key: \$secKey\\r\\n")
                    append("Sec-WebSocket-Version: 13\\r\\n\\r\\n")
                }
                out.write(req.toByteArray(Charsets.US_ASCII))
                out.flush()

                val input = BufferedInputStream(sock.getInputStream())
                val headerBuf = StringBuilder()
                while (true) {
                    val b = input.read()
                    if (b == -1) throw IllegalStateException("서버 응답 없음")
                    headerBuf.append(b.toChar())
                    if (headerBuf.endsWith("\\r\\n\\r\\n")) break
                    if (headerBuf.length > 4096) throw IllegalStateException("핸드셰이크 오류")
                }

                if (!headerBuf.toString().contains("101")) {
                    throw IllegalStateException("WebSocket 101 응답 실패")
                }

                socket = sock
                output = out
                isConnected = true
                synchronized(accLock) {
                    fracX = 0f
                    fracY = 0f
                }
                notifyState("Wi-Fi WebSocket 연결됨 · $host:$port", true)
            } catch (e: Exception) {
                closeInternal()
                notifyState("Wi-Fi 연결 실패: \${e.message ?: "IP/포트 확인"}", false)
            }
        }
    }

    override fun moveRelative(dx: Float, dy: Float) {
        val intX: Int
        val intY: Int
        synchronized(accLock) {
            fracX += dx
            fracY += dy
            intX = truncate(fracX).toInt()
            intY = truncate(fracY).toInt()
            fracX -= intX
            fracY -= intY
        }
        if (intX == 0 && intY == 0) return
        sendTextFrame("m,\$intX,\$intY")
    }

    override fun leftClick() = sendTextFrame("c")
    override fun doubleClick() = sendTextFrame("d")
    override fun rightClick() = sendTextFrame("r")
    override fun setLeftPressed(pressed: Boolean) = sendTextFrame(if (pressed) "ld" else "lu")
    override fun scroll(steps: Int) {
        if (steps != 0) sendTextFrame("w,\${steps * 120}")
    }

    override fun disconnect() {
        ioExecutor.execute {
            closeInternal()
            notifyState("Wi-Fi 연결 해제됨", false)
        }
    }

    fun release() {
        closeInternal()
        ioExecutor.shutdownNow()
    }

    private fun sendTextFrame(payloadText: String) {
        if (!isConnected) return
        ioExecutor.execute {
            val out = output ?: return@execute
            try {
                val payload = payloadText.toByteArray(Charsets.UTF_8)
                val mask = ByteArray(4)
                random.nextBytes(mask)

                val headerLen = if (payload.size < 126) 2 else 4
                val frame = ByteArray(headerLen + 4 + payload.size)
                frame[0] = 0x81.toByte() // FIN + text frame
                var pos = 1
                if (payload.size < 126) {
                    frame[pos++] = (0x80 or payload.size).toByte()
                } else {
                    frame[pos++] = (0x80 or 126).toByte()
                    frame[pos++] = ((payload.size ushr 8) and 0xFF).toByte()
                    frame[pos++] = (payload.size and 0xFF).toByte()
                }
                System.arraycopy(mask, 0, frame, pos, 4)
                pos += 4
                for (i in payload.indices) {
                    frame[pos + i] = (payload[i].toInt() xor mask[i and 3].toInt()).toByte()
                }
                out.write(frame)
                out.flush()
            } catch (_: Exception) {
                closeInternal()
                notifyState("Wi-Fi 연결 끊김", false)
            }
        }
    }

    private fun closeInternal() {
        isConnected = false
        try {
            socket?.close()
        } catch (_: Exception) {
        }
        socket = null
        output = null
    }

    private fun notifyState(status: String, connected: Boolean) {
        mainHandler.post { onStateChanged(status, connected) }
    }
}
`,
    });
  }

  files.push({
    path: `app/src/main/java/${pkgPath}/SPenMousePadView.kt`,
    language: 'kotlin',
    summary: '애플 트랙패드(떼면 즉시 클러치·가장자리 자동 밀기·S커브 가속·2손가락 관성 스크롤) + S펜 호버 클러치 뷰',
    content: `package ${pkg}

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.roundToInt

class SPenMousePadView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    var transport: MouseTransport? = null
    var sensitivity: Float = ${sensitivity.toFixed(1)}f
    var maxHoverDistanceMm: Float = ${maxHoverMm.toFixed(1)}f
    var proHoverDragEnabled: Boolean = ${proHoverDrag}
    var edgeMotionEnabled: Boolean = true
    var stylusOnlyPalmRejection: Boolean = false
    var onTelemetryChanged: ((stateLabel: String, hoverDistanceMm: Float) -> Unit)? = null

    private val hoverFilter = OneEuroFilter2D(minCutoff = 1.6f, beta = 0.015f, dCutoff = 1.0f)
    private val uiHandler = Handler(Looper.getMainLooper())

    private var lastHoverX: Float = 0f
    private var lastHoverY: Float = 0f
    private var lastHoverTimeMs: Long = 0L
    private var hasHoverOrigin: Boolean = false
    private var currentHoverX: Float = -1f
    private var currentHoverY: Float = -1f
    private var isHovering: Boolean = false
    private var isHoverPausedByHeight: Boolean = false
    private var lastHoverDistanceMm: Float = 0f

    private var barrelDown: Boolean = false
    private var barrelMoved: Boolean = false

    private var touchDownX: Float = 0f
    private var touchDownY: Float = 0f
    private var lastTouchX: Float = 0f
    private var lastTouchY: Float = 0f
    private var lastTouchTimeMs: Long = 0L
    private var touchDownTimeMs: Long = 0L
    private var touchTravelPx: Float = 0f
    private var isTouchDragging: Boolean = false
    private var isTipActive: Boolean = false
    private var lastTapTimeMs: Long = 0L
    private val dragClutchReleaseRunnable = Runnable {
        if (isTouchDragging) {
            transport?.setLeftPressed(false)
            isTouchDragging = false
            onTelemetryChanged?.invoke("드래그 해제", 0f)
            invalidate()
        }
    }

    private var twoFingerActive: Boolean = false
    private var twoFingerStartMs: Long = 0L
    private var twoFingerLastMidY: Float = 0f
    private var twoFingerLastTimeMs: Long = 0L
    private var twoFingerMovedPx: Float = 0f
    private var twoFingerAccumY: Float = 0f
    private var scrollVelocityPxPerSec: Float = 0f

    private var edgeNormX: Float = 0.5f
    private var edgeNormY: Float = 0.5f
    private var edgeActiveLeft: Boolean = false
    private var edgeActiveRight: Boolean = false
    private var edgeActiveTop: Boolean = false
    private var edgeActiveBottom: Boolean = false
    private var lastTickMs: Long = 0L

    private val frameTickRunnable = object : Runnable {
        override fun run() {
            val now = System.currentTimeMillis()
            val dtMs = if (lastTickMs == 0L) 16L else (now - lastTickMs).coerceIn(4L, 40L)
            lastTickMs = now
            var keepRunning = false

            if (edgeMotionEnabled && isTipActive && !twoFingerActive) {
                val maxV = 760f * (sensitivity / 1.4f).coerceIn(0.6f, 2.0f)
                var vx = 0f
                var vy = 0f
                if (edgeNormX < 0.11f) {
                    val d = (0.11f - edgeNormX) / 0.11f
                    vx = -maxV * (0.28f + 0.72f * d * d)
                } else if (edgeNormX > 0.89f) {
                    val d = (edgeNormX - 0.89f) / 0.11f
                    vx = maxV * (0.28f + 0.72f * d * d)
                }
                if (edgeNormY < 0.11f) {
                    val d = (0.11f - edgeNormY) / 0.11f
                    vy = -maxV * (0.28f + 0.72f * d * d)
                } else if (edgeNormY > 0.89f) {
                    val d = (edgeNormY - 0.89f) / 0.11f
                    vy = maxV * (0.28f + 0.72f * d * d)
                }
                if (vx != 0f || vy != 0f) {
                    transport?.moveRelative(vx * dtMs / 1000f, vy * dtMs / 1000f)
                    onTelemetryChanged?.invoke("가장자리 자동 밀기", 0f)
                    keepRunning = true
                }
            }

            if (abs(scrollVelocityPxPerSec) > 35f && !twoFingerActive) {
                val dtSec = dtMs / 1000f
                twoFingerAccumY += scrollVelocityPxPerSec * dtSec
                val stepPx = 28f
                if (abs(twoFingerAccumY) >= stepPx) {
                    val steps = (twoFingerAccumY / stepPx).toInt()
                    if (steps != 0) {
                        transport?.scroll(steps)
                        twoFingerAccumY -= steps * stepPx
                    }
                }
                scrollVelocityPxPerSec *= exp(-5.2f * dtSec)
                if (abs(scrollVelocityPxPerSec) > 35f) {
                    keepRunning = true
                } else {
                    scrollVelocityPxPerSec = 0f
                }
            }

            if (keepRunning) {
                uiHandler.postDelayed(this, 16L)
            } else {
                lastTickMs = 0L
            }
        }
    }

    private val bgPaint = Paint().apply { color = Color.parseColor("#0F172A") }
    private val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#1E293B")
        style = Paint.Style.FILL
    }
    private val edgeGlowPaint = Paint().apply {
        color = Color.argb(170, 59, 130, 246)
        style = Paint.Style.FILL
    }
    private val ringPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#38BDF8")
        style = Paint.Style.STROKE
        strokeWidth = 3f
    }
    private val activeRingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#2563EB")
        style = Paint.Style.FILL
    }
    private val pausedRingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#F59E0B")
        style = Paint.Style.STROKE
        strokeWidth = 3f
    }
    private val hudPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#94A3B8")
        textSize = 32f
    }

    init {
        isFocusable = true
        isClickable = true
    }

    override fun onDetachedFromWindow() {
        super.onDetachedFromWindow()
        uiHandler.removeCallbacks(frameTickRunnable)
        uiHandler.removeCallbacks(dragClutchReleaseRunnable)
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        super.onLayout(changed, left, top, right, bottom)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && width > 0 && height > 0) {
            val edgeBandPx = (48 * resources.displayMetrics.density).toInt()
            val maxStripHeight = (200 * resources.displayMetrics.density).toInt().coerceAtMost(height)
            val centerTop = ((height - maxStripHeight) / 2).coerceAtLeast(0)
            systemGestureExclusionRects = listOf(
                Rect(0, centerTop, edgeBandPx, centerTop + maxStripHeight),
                Rect((width - edgeBandPx).coerceAtLeast(0), centerTop, width, centerTop + maxStripHeight)
            )
        }
    }

    private fun appleBallistics(rawDx: Float, rawDy: Float, dtMs: Long): Pair<Float, Float> {
        val speed = hypot(rawDx, rawDy) / dtMs.coerceAtLeast(1L).toFloat()
        val gain = when {
            speed < 0.15f -> 0.60f + (speed / 0.15f) * 0.35f
            speed < 0.85f -> 0.95f + ((speed - 0.15f) / 0.70f).toDouble().pow(1.25).toFloat() * 1.30f
            else -> (2.25f + (speed - 0.85f).toDouble().pow(0.85).toFloat() * 1.45f).coerceAtMost(4.2f)
        }
        val scale = sensitivity * gain * 0.85f
        return Pair(rawDx * scale, rawDy * scale)
    }

    private fun updateEdgeZone(x: Float, y: Float, active: Boolean) {
        if (!active || !edgeMotionEnabled || width <= 0 || height <= 0) {
            edgeActiveLeft = false
            edgeActiveRight = false
            edgeActiveTop = false
            edgeActiveBottom = false
            return
        }
        edgeNormX = (x / width.toFloat()).coerceIn(0f, 1f)
        edgeNormY = (y / height.toFloat()).coerceIn(0f, 1f)
        edgeActiveLeft = edgeNormX < 0.11f
        edgeActiveRight = edgeNormX > 0.89f
        edgeActiveTop = edgeNormY < 0.11f
        edgeActiveBottom = edgeNormY > 0.89f
        if (edgeActiveLeft || edgeActiveRight || edgeActiveTop || edgeActiveBottom) {
            startFrameLoop()
        }
    }

    private fun startFrameLoop() {
        uiHandler.removeCallbacks(frameTickRunnable)
        lastTickMs = System.currentTimeMillis()
        uiHandler.post(frameTickRunnable)
    }

    override fun onGenericMotionEvent(event: MotionEvent): Boolean {
        if (!proHoverDragEnabled) {
            return super.onGenericMotionEvent(event)
        }
        val toolType = event.getToolType(0)
        val isStylus = toolType == MotionEvent.TOOL_TYPE_STYLUS || toolType == MotionEvent.TOOL_TYPE_ERASER
        if (!isStylus && stylusOnlyPalmRejection) {
            return super.onGenericMotionEvent(event)
        }

        when (event.actionMasked) {
            MotionEvent.ACTION_HOVER_ENTER -> {
                isHovering = true
                hoverFilter.reset()
                hasHoverOrigin = false
                barrelDown = (event.buttonState and MotionEvent.BUTTON_STYLUS_PRIMARY) != 0
                barrelMoved = false
                processHoverSample(event.x, event.y, event.eventTime, event.getAxisValue(MotionEvent.AXIS_DISTANCE), barrelDown)
                invalidate()
                return true
            }

            MotionEvent.ACTION_HOVER_MOVE -> {
                isHovering = true
                val nowBarrel = (event.buttonState and MotionEvent.BUTTON_STYLUS_PRIMARY) != 0
                handleBarrelTransition(nowBarrel)

                val histCount = event.historySize
                for (i in 0 until histCount) {
                    val hx = event.getHistoricalX(0, i)
                    val hy = event.getHistoricalY(0, i)
                    val ht = event.getHistoricalEventTime(i)
                    val hd = event.getHistoricalAxisValue(MotionEvent.AXIS_DISTANCE, 0, i)
                    processHoverSample(hx, hy, ht, hd, nowBarrel)
                }

                processHoverSample(
                    event.x,
                    event.y,
                    event.eventTime,
                    event.getAxisValue(MotionEvent.AXIS_DISTANCE),
                    nowBarrel
                )
                invalidate()
                return true
            }

            MotionEvent.ACTION_HOVER_EXIT -> {
                handleBarrelTransition(false)
                isHovering = false
                hasHoverOrigin = false
                isHoverPausedByHeight = false
                currentHoverX = -1f
                currentHoverY = -1f
                hoverFilter.reset()
                onTelemetryChanged?.invoke("대기 중", 0f)
                invalidate()
                return true
            }
        }
        return super.onGenericMotionEvent(event)
    }

    private fun handleBarrelTransition(nowBarrel: Boolean) {
        if (nowBarrel && !barrelDown) {
            barrelDown = true
            barrelMoved = false
        } else if (!nowBarrel && barrelDown) {
            barrelDown = false
            if (!barrelMoved) {
                transport?.rightClick()
                performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
            }
            barrelMoved = false
        }
    }

    private fun processHoverSample(
        rawX: Float,
        rawY: Float,
        timestampMs: Long,
        rawDistance: Float,
        isBarrelHeld: Boolean
    ) {
        currentHoverX = rawX
        currentHoverY = rawY

        val distanceMm = when {
            rawDistance <= 0f -> 0f
            rawDistance <= 1.0f -> rawDistance * 14.0f
            else -> rawDistance
        }
        lastHoverDistanceMm = distanceMm

        if (distanceMm > maxHoverDistanceMm || isBarrelHeld) {
            if (isBarrelHeld) barrelMoved = true
            isHoverPausedByHeight = distanceMm > maxHoverDistanceMm
            hasHoverOrigin = false
            hoverFilter.reset()
            onTelemetryChanged?.invoke(if (isBarrelHeld) "호버 클러치 고정" else "높이 일시정지", distanceMm)
            return
        }
        isHoverPausedByHeight = false

        val (fx, fy) = hoverFilter.filter(rawX, rawY, timestampMs)
        if (!hasHoverOrigin) {
            lastHoverX = fx
            lastHoverY = fy
            lastHoverTimeMs = timestampMs
            hasHoverOrigin = true
            onTelemetryChanged?.invoke("S펜 호버 이동", distanceMm)
            return
        }

        val rawDx = fx - lastHoverX
        val rawDy = fy - lastHoverY
        val dtMs = (timestampMs - lastHoverTimeMs).coerceAtLeast(1L)
        lastHoverX = fx
        lastHoverY = fy
        lastHoverTimeMs = timestampMs

        val (outDx, outDy) = appleBallistics(rawDx, rawDy, dtMs)
        transport?.moveRelative(outDx, outDy)
        onTelemetryChanged?.invoke("S펜 호버 이동", distanceMm)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val toolType = event.getToolType(0)
        if (toolType == MotionEvent.TOOL_TYPE_MOUSE) return false
        val isStylus = toolType == MotionEvent.TOOL_TYPE_STYLUS || toolType == MotionEvent.TOOL_TYPE_ERASER
        if (stylusOnlyPalmRejection && !isStylus) {
            return true
        }

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                uiHandler.removeCallbacks(dragClutchReleaseRunnable)
                scrollVelocityPxPerSec = 0f
                twoFingerActive = false

                if (!proHoverDragEnabled && !isTouchDragging && (event.eventTime - lastTapTimeMs) in 30..280) {
                    isTouchDragging = true
                    transport?.setLeftPressed(true)
                    performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                }

                isTipActive = true
                touchDownX = event.x
                touchDownY = event.y
                lastTouchX = event.x
                lastTouchY = event.y
                lastTouchTimeMs = event.eventTime
                touchDownTimeMs = event.eventTime
                touchTravelPx = 0f
                currentHoverX = event.x
                currentHoverY = event.y
                updateEdgeZone(event.x, event.y, true)

                val isBarrel = (event.buttonState and MotionEvent.BUTTON_STYLUS_PRIMARY) != 0
                if (isBarrel) {
                    transport?.rightClick()
                    performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    invalidate()
                    return true
                }

                onTelemetryChanged?.invoke(if (isTouchDragging) "드래그 중" else "트랙패드 이동", 0f)
                invalidate()
                return true
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                if (event.pointerCount >= 2) {
                    twoFingerActive = true
                    twoFingerStartMs = event.eventTime
                    twoFingerLastMidY = (event.getY(0) + event.getY(1)) * 0.5f
                    twoFingerLastTimeMs = event.eventTime
                    twoFingerMovedPx = 0f
                    twoFingerAccumY = 0f
                    scrollVelocityPxPerSec = 0f
                    updateEdgeZone(0f, 0f, false)
                }
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                if (twoFingerActive && event.pointerCount >= 2) {
                    val midY = (event.getY(0) + event.getY(1)) * 0.5f
                    val dy = midY - twoFingerLastMidY
                    val dtMs = (event.eventTime - twoFingerLastTimeMs).coerceAtLeast(4L)
                    twoFingerLastMidY = midY
                    twoFingerLastTimeMs = event.eventTime
                    twoFingerMovedPx += abs(dy)
                    twoFingerAccumY += dy
                    scrollVelocityPxPerSec = (dy / dtMs.toFloat()) * 1000f

                    val stepPx = 28f
                    if (abs(twoFingerAccumY) >= stepPx) {
                        val steps = (twoFingerAccumY / stepPx).toInt()
                        if (steps != 0) {
                            transport?.scroll(steps)
                            twoFingerAccumY -= steps * stepPx
                        }
                    }
                    onTelemetryChanged?.invoke("2손가락 관성 스크롤", 0f)
                    invalidate()
                    return true
                }

                val nowX = event.x
                val nowY = event.y
                currentHoverX = nowX
                currentHoverY = nowY
                updateEdgeZone(nowX, nowY, true)

                val totalDist = LandingStabilizer.distancePx(touchDownX, touchDownY, nowX, nowY)
                touchTravelPx = maxOf(touchTravelPx, totalDist)
                val elapsed = event.eventTime - touchDownTimeMs

                if (proHoverDragEnabled && LandingStabilizer.shouldSuppress(elapsed, touchTravelPx)) {
                    lastTouchX = nowX
                    lastTouchY = nowY
                    lastTouchTimeMs = event.eventTime
                    invalidate()
                    return true
                }

                if (proHoverDragEnabled && !isTouchDragging && touchTravelPx >= 8f) {
                    isTouchDragging = true
                    transport?.setLeftPressed(true)
                    performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                }

                val dtMs = (event.eventTime - lastTouchTimeMs).coerceAtLeast(1L)
                val (dx, dy) = appleBallistics(nowX - lastTouchX, nowY - lastTouchY, dtMs)
                lastTouchX = nowX
                lastTouchY = nowY
                lastTouchTimeMs = event.eventTime
                transport?.moveRelative(dx, dy)
                onTelemetryChanged?.invoke(if (isTouchDragging) "드래그 중" else "트랙패드 이동", 0f)
                invalidate()
                return true
            }

            MotionEvent.ACTION_POINTER_UP -> {
                if (twoFingerActive && event.pointerCount <= 2) {
                    val dur = event.eventTime - twoFingerStartMs
                    if (dur <= 260L && twoFingerMovedPx < 24f) {
                        transport?.rightClick()
                        performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                        onTelemetryChanged?.invoke("2손가락 우클릭", 0f)
                    } else if (abs(scrollVelocityPxPerSec) > 80f) {
                        startFrameLoop()
                    }
                }
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                updateEdgeZone(0f, 0f, false)
                if (twoFingerActive) {
                    twoFingerActive = false
                    isTipActive = false
                    invalidate()
                    return true
                }

                val elapsed = event.eventTime - touchDownTimeMs
                if (isTouchDragging) {
                    if (!proHoverDragEnabled) {
                        uiHandler.postDelayed(dragClutchReleaseRunnable, 350L)
                    } else {
                        transport?.setLeftPressed(false)
                        isTouchDragging = false
                    }
                } else if (event.actionMasked == MotionEvent.ACTION_UP && elapsed <= 220L && touchTravelPx < 14f) {
                    val sinceLastTap = event.eventTime - lastTapTimeMs
                    if (sinceLastTap in 40..320) {
                        transport?.doubleClick()
                        lastTapTimeMs = 0L
                    } else {
                        transport?.leftClick()
                        lastTapTimeMs = event.eventTime
                    }
                    performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                }
                isTipActive = false
                hasHoverOrigin = false
                hoverFilter.reset()
                onTelemetryChanged?.invoke("대기 중", 0f)
                invalidate()
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

        val step = (28 * resources.displayMetrics.density).roundToInt().coerceAtLeast(24)
        var y = step
        while (y < height) {
            var x = step
            while (x < width) {
                canvas.drawCircle(x.toFloat(), y.toFloat(), 2.2f, dotPaint)
                x += step
            }
            y += step
        }

        val glowW = 14f * resources.displayMetrics.density
        if (edgeActiveLeft) canvas.drawRect(0f, 0f, glowW, height.toFloat(), edgeGlowPaint)
        if (edgeActiveRight) canvas.drawRect(width - glowW, 0f, width.toFloat(), height.toFloat(), edgeGlowPaint)
        if (edgeActiveTop) canvas.drawRect(0f, 0f, width.toFloat(), glowW, edgeGlowPaint)
        if (edgeActiveBottom) canvas.drawRect(0f, height - glowW, width.toFloat(), height.toFloat(), edgeGlowPaint)

        if (currentHoverX >= 0f && currentHoverY >= 0f) {
            if (isTipActive) {
                canvas.drawCircle(currentHoverX, currentHoverY, 22f, activeRingPaint)
            } else if (isHoverPausedByHeight || barrelDown) {
                canvas.drawCircle(currentHoverX, currentHoverY, 34f, pausedRingPaint)
            } else if (isHovering && proHoverDragEnabled) {
                val radius = (18f + lastHoverDistanceMm * 1.4f).coerceIn(18f, 44f)
                canvas.drawCircle(currentHoverX, currentHoverY, radius, ringPaint)
                canvas.drawCircle(currentHoverX, currentHoverY, 4f, activeRingPaint)
            }
        }

        val label = when {
            edgeActiveLeft || edgeActiveRight || edgeActiveTop || edgeActiveBottom -> "가장자리 자동 밀기 (계속 이동)"
            twoFingerActive -> "2손가락 관성 스크롤 · 탭=우클릭"
            isTipActive && isTouchDragging -> "드래그 중 (끝 자동밀기 · 잠깐 떼고 재위치 가능)"
            isTipActive -> "애플 트랙패드 이동 (떼면 역행 없음)"
            barrelDown -> "호버 클러치 고정 (펜 위치 재조정)"
            isHoverPausedByHeight -> "높이 초과 일시정지 (\${"%.1f".format(lastHoverDistanceMm)}mm)"
            isHovering && proHoverDragEnabled -> "S펜 호버 추적 중 (\${"%.1f".format(lastHoverDistanceMm)}mm)"
            proHoverDragEnabled -> "S펜 호버 모드 · 측면버튼 누른 채 옮기면 클러치"
            else -> "애플 트랙패드 모드 · 손가락/S펜으로 밀고 떼면 즉시 클러치"
        }
        canvas.drawText(label, 36f, 64f, hudPaint)
    }
}
`,
  });

  files.push({
    path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
    language: 'kotlin',
    summary: '권한 요청·Bluetooth HID PC 선택·Wi-Fi 전환·감도/호버높이 설정·하단 클릭 바',
    content: `package ${pkg}

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : AppCompatActivity() {

    private lateinit var padView: SPenMousePadView
    private lateinit var statusText: TextView
    private lateinit var telemetryText: TextView
    private lateinit var btnConnect: Button
    private lateinit var btnRotate: Button
    private lateinit var btnToggleSettings: Button
    private lateinit var btnFullscreen: Button
    private lateinit var settingsPanel: LinearLayout
    private lateinit var btnLeft: Button
    private lateinit var btnDragLock: Button
    private lateinit var btnRight: Button
${includeWifi ? '    private lateinit var btnModeBt: Button\n    private lateinit var btnModeWifi: Button\n    private lateinit var wifiRow: LinearLayout\n    private lateinit var editWifiIp: EditText\n' : ''}
    private lateinit var btController: BluetoothHidMouseController
${includeWifi ? '    private lateinit var wifiClient: WifiWebSocketClient\n    private var useWifiMode: Boolean = false\n' : ''}
    private var dragLocked: Boolean = false
    private var isImmersive: Boolean = false
    private var isLandscapeLocked: Boolean = false

    private val btPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val allGranted = results.values.all { it }
        if (allGranted) {
            btController.start()
        } else {
            statusText.text = "Bluetooth 권한이 필요합니다 (설정에서 근처 기기 허용)"
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        padView = findViewById(R.id.spenPadView)
        statusText = findViewById(R.id.txtStatus)
        telemetryText = findViewById(R.id.txtTelemetry)
        btnConnect = findViewById(R.id.btnConnectPc)
        btnRotate = findViewById(R.id.btnRotate)
        btnToggleSettings = findViewById(R.id.btnToggleSettings)
        btnFullscreen = findViewById(R.id.btnFullscreen)
        settingsPanel = findViewById(R.id.settingsPanel)
        btnLeft = findViewById(R.id.btnLeftClick)
        btnDragLock = findViewById(R.id.btnDragLock)
        btnRight = findViewById(R.id.btnRightClick)

        btController = BluetoothHidMouseController(this) { status, _, _ ->
            ${includeWifi ? 'if (!useWifiMode) statusText.text = status' : 'statusText.text = status'}
        }
${includeWifi ? `        wifiClient = WifiWebSocketClient { status, _ ->
            if (useWifiMode) statusText.text = status
        }
        btnModeBt = findViewById(R.id.btnModeBt)
        btnModeWifi = findViewById(R.id.btnModeWifi)
        wifiRow = findViewById(R.id.wifiRow)
        editWifiIp = findViewById(R.id.editWifiIp)
` : ''}
        padView.transport = btController
        padView.onTelemetryChanged = { label, mm ->
            telemetryText.text = if (mm > 0.1f) "$label · \${"%.1f".format(mm)}mm" else label
        }

        setupControls()
        ensureBluetoothPermissionsAndStart()
    }

    private fun setupControls() {
        btnConnect.setOnClickListener {
${includeWifi ? `            if (useWifiMode) {
                val raw = editWifiIp.text.toString().trim()
                val parts = raw.split(":")
                val host = parts[0]
                val port = parts.getOrNull(1)?.toIntOrNull() ?: ${wifiPort}
                if (host.isBlank()) {
                    Toast.makeText(this, "노트북 IP를 입력하세요 (예: 192.168.0.12)", Toast.LENGTH_SHORT).show()
                } else {
                    wifiClient.connect(host, port)
                }
            } else {
                showPairedPcPicker()
            }` : '            showPairedPcPicker()'}
        }

        btnRotate.setOnClickListener {
            isLandscapeLocked = !isLandscapeLocked
            requestedOrientation = if (isLandscapeLocked) {
                ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            } else {
                ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
            btnRotate.text = if (isLandscapeLocked) "세로" else "가로"
        }

        btnToggleSettings.setOnClickListener {
            settingsPanel.visibility =
                if (settingsPanel.visibility == View.VISIBLE) View.GONE else View.VISIBLE
        }

        btnFullscreen.setOnClickListener {
            isImmersive = !isImmersive
            applyImmersiveMode(isImmersive)
            btnFullscreen.text = if (isImmersive) "창모드" else "전체화면"
        }
${includeWifi ? `
        btnModeBt.setOnClickListener {
            useWifiMode = false
            wifiRow.visibility = View.GONE
            padView.transport = btController
            btnConnect.text = "PC 선택"
            statusText.text = "Bluetooth HID 모드 (Windows 무설치)"
        }

        btnModeWifi.setOnClickListener {
            useWifiMode = true
            wifiRow.visibility = View.VISIBLE
            padView.transport = wifiClient
            btnConnect.text = "Wi-Fi 연결"
            statusText.text = "Wi-Fi WebSocket 모드 (BookPen_MousePad.bat)"
        }
` : ''}
        val txtSens = findViewById<TextView>(R.id.txtSensitivityValue)
        val seekSens = findViewById<SeekBar>(R.id.seekSensitivity)
        seekSens.max = 30
        seekSens.progress = ((padView.sensitivity - 0.6f) * 10f).toInt().coerceIn(0, 30)
        txtSens.text = "\${"%.1f".format(padView.sensitivity)}x"
        seekSens.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                val v = 0.6f + progress / 10f
                padView.sensitivity = v
                txtSens.text = "\${"%.1f".format(v)}x"
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        val txtHover = findViewById<TextView>(R.id.txtHoverCutoffValue)
        val seekHover = findViewById<SeekBar>(R.id.seekHoverCutoff)
        seekHover.max = 16
        seekHover.progress = (padView.maxHoverDistanceMm - 4f).toInt().coerceIn(0, 16)
        txtHover.text = "\${"%.0f".format(padView.maxHoverDistanceMm)}mm"
        seekHover.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                val mm = 4f + progress.toFloat()
                padView.maxHoverDistanceMm = mm
                txtHover.text = "\${"%.0f".format(mm)}mm"
            }
            override fun onStartTrackingTouch(sb: SeekBar?) = Unit
            override fun onStopTrackingTouch(sb: SeekBar?) = Unit
        })

        val switchProDrag = findViewById<Switch>(R.id.switchProHoverDrag)
        switchProDrag.isChecked = padView.proHoverDragEnabled
        switchProDrag.setOnCheckedChangeListener { _, checked ->
            padView.proHoverDragEnabled = checked
        }

        val switchStylusOnly = findViewById<Switch>(R.id.switchStylusOnly)
        switchStylusOnly.isChecked = padView.stylusOnlyPalmRejection
        switchStylusOnly.setOnCheckedChangeListener { _, checked ->
            padView.stylusOnlyPalmRejection = checked
        }

        btnLeft.setOnClickListener {
            padView.transport?.leftClick()
            it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        }

        btnDragLock.setOnClickListener {
            dragLocked = !dragLocked
            padView.transport?.setLeftPressed(dragLocked)
            btnDragLock.text = if (dragLocked) "드래그 해제" else "드래그 잠금"
            it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
        }

        btnRight.setOnClickListener {
            padView.transport?.rightClick()
            it.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
        }
    }

    private fun ensureBluetoothPermissionsAndStart() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val needed = arrayOf(
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_ADVERTISE,
                Manifest.permission.BLUETOOTH_SCAN
            ).filter {
                ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
            }
            if (needed.isNotEmpty()) {
                btPermissionLauncher.launch(needed.toTypedArray())
                return
            }
        }
        btController.start()
    }

    @SuppressLint("MissingPermission")
    private fun showPairedPcPicker() {
        val bonded = btController.getBondedDevices()
        if (bonded.isEmpty()) {
            AlertDialog.Builder(this)
                .setTitle("페어링된 PC 없음")
                .setMessage("먼저 휴대폰과 Galaxy Book5 Pro의 Windows 블루투스 설정에서 서로 페어링(등록)한 뒤 다시 'PC 선택'을 눌러주세요.")
                .setPositiveButton("확인", null)
                .show()
            return
        }

        val labels = bonded.map { "\${it.name ?: "알 수 없는 기기"} (\${it.address})" }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("연결할 Windows PC 선택")
            .setItems(labels) { _, which ->
                btController.connectToHost(bonded[which])
            }
            .setNegativeButton("취소", null)
            .show()
    }

    private fun applyImmersiveMode(enabled: Boolean) {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (enabled) {
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        if (dragLocked) {
            padView.transport?.setLeftPressed(false)
        }
        btController.release()
${includeWifi ? '        wifiClient.release()\n' : ''}    }
}
`,
  });

  files.push({
    path: 'app/src/main/res/layout/activity_main.xml',
    language: 'xml',
    summary: '풀스크린 S펜 트랙패드 중심의 다크 레이아웃',
    content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0B1120"
    android:orientation="vertical">

    <!-- Top Control Bar -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="#111827"
        android:gravity="center_vertical"
        android:orientation="horizontal"
        android:paddingHorizontal="12dp"
        android:paddingVertical="8dp">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:id="@+id/txtStatus"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="Bluetooth HID 초기화 중..."
                android:textColor="#F8FAFC"
                android:textSize="13sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/txtTelemetry"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="대기 중"
                android:textColor="#94A3B8"
                android:textSize="11sp" />
        </LinearLayout>

        <Button
            android:id="@+id/btnConnectPc"
            android:layout_width="wrap_content"
            android:layout_height="36dp"
            android:backgroundTint="#1D4ED8"
            android:minWidth="0dp"
            android:paddingHorizontal="10dp"
            android:text="PC 선택"
            android:textColor="#FFFFFF"
            android:textSize="12sp" />

        <Button
            android:id="@+id/btnRotate"
            android:layout_width="wrap_content"
            android:layout_height="36dp"
            android:layout_marginStart="6dp"
            android:backgroundTint="#1E293B"
            android:minWidth="0dp"
            android:paddingHorizontal="10dp"
            android:text="가로"
            android:textColor="#E2E8F0"
            android:textSize="12sp" />

        <Button
            android:id="@+id/btnToggleSettings"
            android:layout_width="wrap_content"
            android:layout_height="36dp"
            android:layout_marginStart="6dp"
            android:backgroundTint="#1E293B"
            android:minWidth="0dp"
            android:paddingHorizontal="10dp"
            android:text="설정"
            android:textColor="#E2E8F0"
            android:textSize="12sp" />
    </LinearLayout>

    <!-- Collapsible Settings Drawer -->
    <LinearLayout
        android:id="@+id/settingsPanel"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="#1E293B"
        android:orientation="vertical"
        android:padding="12dp"
        android:visibility="gone">
${
  includeWifi
    ? `
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="horizontal"
            android:paddingBottom="8dp">

            <Button
                android:id="@+id/btnModeBt"
                android:layout_width="0dp"
                android:layout_height="36dp"
                android:layout_weight="1"
                android:backgroundTint="#1D4ED8"
                android:text="Bluetooth HID (무설치)"
                android:textColor="#FFFFFF"
                android:textSize="11sp" />

            <Button
                android:id="@+id/btnModeWifi"
                android:layout_width="0dp"
                android:layout_height="36dp"
                android:layout_marginStart="6dp"
                android:layout_weight="1"
                android:backgroundTint="#334155"
                android:text="Wi-Fi WS (.bat 연동)"
                android:textColor="#E2E8F0"
                android:textSize="11sp" />
        </LinearLayout>

        <LinearLayout
            android:id="@+id/wifiRow"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="horizontal"
            android:paddingBottom="8dp"
            android:visibility="gone">

            <EditText
                android:id="@+id/editWifiIp"
                android:layout_width="match_parent"
                android:layout_height="40dp"
                android:background="#0F172A"
                android:hint="노트북 IP:포트 (예: 192.168.0.12:${wifiPort})"
                android:inputType="textUri"
                android:paddingHorizontal="10dp"
                android:textColor="#F8FAFC"
                android:textColorHint="#64748B"
                android:textSize="13sp" />
        </LinearLayout>
`
    : ''
}
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <TextView
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:text="커서 감도"
                android:textColor="#E2E8F0"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/txtSensitivityValue"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="${sensitivity.toFixed(1)}x"
                android:textColor="#38BDF8"
                android:textSize="12sp" />
        </LinearLayout>

        <SeekBar
            android:id="@+id/seekSensitivity"
            android:layout_width="match_parent"
            android:layout_height="wrap_content" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <TextView
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:text="호버 최대 인식 높이 (AXIS_DISTANCE)"
                android:textColor="#E2E8F0"
                android:textSize="12sp" />

            <TextView
                android:id="@+id/txtHoverCutoffValue"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="${Math.round(maxHoverMm)}mm"
                android:textColor="#38BDF8"
                android:textSize="12sp" />
        </LinearLayout>

        <SeekBar
            android:id="@+id/seekHoverCutoff"
            android:layout_width="match_parent"
            android:layout_height="wrap_content" />

        <Switch
            android:id="@+id/switchProHoverDrag"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:text="프로 호버+드래그 (띄워 이동 · 대고 끌기)"
            android:textColor="#E2E8F0"
            android:textSize="12sp" />

        <Switch
            android:id="@+id/switchStylusOnly"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:text="S펜 전용 잠금 (손가락 터치 무시)"
            android:textColor="#E2E8F0"
            android:textSize="12sp" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:orientation="horizontal">

            <Button
                android:id="@+id/btnDragLock"
                android:layout_width="0dp"
                android:layout_height="38dp"
                android:layout_weight="1"
                android:backgroundTint="#334155"
                android:text="드래그 잠금"
                android:textColor="#E2E8F0"
                android:textSize="12sp" />

            <Button
                android:id="@+id/btnFullscreen"
                android:layout_width="0dp"
                android:layout_height="38dp"
                android:layout_marginStart="8dp"
                android:layout_weight="1"
                android:backgroundTint="#334155"
                android:text="전체화면"
                android:textColor="#E2E8F0"
                android:textSize="12sp" />
        </LinearLayout>
    </LinearLayout>

    <!-- Primary Trackpad Surface -->
    <${pkg}.SPenMousePadView
        android:id="@+id/spenPadView"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1" />

    <!-- Bottom Physical-Style Click Bar -->
    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="56dp"
        android:background="#111827"
        android:orientation="horizontal"
        android:padding="6dp">

        <Button
            android:id="@+id/btnLeftClick"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:backgroundTint="#1E293B"
            android:text="좌클릭"
            android:textColor="#F8FAFC"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnRightClick"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_marginStart="6dp"
            android:layout_weight="1"
            android:backgroundTint="#1E293B"
            android:text="우클릭"
            android:textColor="#F8FAFC"
            android:textSize="13sp" />
    </LinearLayout>
</LinearLayout>
`,
  });

  files.push({
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    summary: '앱 이름 리소스',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(appName)}</string>
</resources>
`,
  });

  files.push({
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    summary: 'Material 3 다크 노액션바 테마',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.BookPenMouse" parent="Theme.Material3.Dark.NoActionBar">
        <item name="colorPrimary">#1D4ED8</item>
        <item name="android:statusBarColor">#0B1120</item>
        <item name="android:navigationBarColor">#111827</item>
    </style>
</resources>
`,
  });

  files.push({
    path: '.github/workflows/build-apk.yml',
    language: 'yaml',
    summary: 'Android Studio 없이 GitHub에서 APK 자동 빌드 워크플로우',
    content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Setup Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.9'

      - name: Assemble Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: BookPenMouse-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`,
  });

  files.push({
    path: 'README.md',
    language: 'markdown',
    summary: 'Galaxy S26 Ultra 설치 및 Bluetooth HID 연결 가이드',
    content: `# ${appName} (Android Native S Pen HID Mouse)

Galaxy S26 Ultra의 S펜(Wacom EMR 호버링)을 **Windows 11 노트북(Galaxy Book5 Pro)용 무설치 Bluetooth HID 하드웨어 마우스**로 동작시키는 네이티브 Android(Kotlin) 앱입니다.

## 핵심 기능
- **Bluetooth HID 마우스 (\`BluetoothHidDevice\`)**: 노트북에 별도 프로그램이나 \`.bat\` 없이 블루투스 페어링만으로 즉시 마우스로 인식됩니다.
- **네이티브 S펜 호버링 (\`ACTION_HOVER_MOVE\` + 240Hz \`getHistoricalX/Y\`)**: 화면에 닿지 않은 상태에서도 커서가 부드럽게 이동합니다.
- **호버 높이 컷오프 (\`AXIS_DISTANCE\`)**: 펜을 설정 높이(${Math.round(maxHoverMm)}mm) 이상 들어 올리면 커서가 일시정지되어 마우스를 들어 옮기듯 쓸 수 있습니다.
- **1€ 적응형 떨림 보정 + 착지 고정**: 공중 호버링 미세 떨림과 클릭 시 펜끝 미끄러짐을 억제합니다.
- **에어 휠 & 프로 호버 드래그**: S펜 측면 버튼을 누른 채 상하 호버로 휠 스크롤, 짧은 누름으로 우클릭, 화면에 대고 끌기로 드래그합니다.
- **엣지 제스처 차단 + 팜 리젝션**: \`systemGestureExclusionRects\`로 뒤로가기 오작동을 막고 손바닥 터치를 무시합니다.

## APK 빌드 및 Galaxy S26 Ultra 설치 방법

### 방법 A: Android Studio + USB 케이블 (가장 빠름)
1. 이 폴더를 Android Studio에서 **Open** 합니다.
2. Galaxy S26 Ultra에서 \`설정 → 휴대전화 정보 → 소프트웨어 정보 → 빌드번호 7회 탭 → 개발자 옵션 → USB 디버깅 켜기\`를 활성화합니다.
3. USB-C 케이블로 노트북과 연결 후 Android Studio 상단 **Run (▶)** 버튼을 누르면 휴대폰에 바로 설치됩니다.

### 방법 B: Android Studio 없이 GitHub Actions로 APK 자동 빌드
1. 새 GitHub 저장소에 이 폴더 파일 전체를 업로드(Push)합니다.
2. 저장소의 **Actions → Build Android APK** 완료 후 \`BookPenMouse-debug-apk\` 아티팩트(\`app-debug.apk\`)를 다운로드해 Galaxy S26 Ultra에 설치합니다.

## Bluetooth HID 연결 방법
1. 먼저 Galaxy S26 Ultra와 Galaxy Book5 Pro를 일반 블루투스 설정에서 페어링합니다.
2. 앱을 실행하고 근처 기기(Bluetooth) 권한을 허용한 뒤 상단 **PC 선택**에서 Galaxy Book5 Pro를 탭하면 즉시 마우스로 연결됩니다.
`,
  });

  return files;
}

export function buildAndroidProjectZipBytes(config: AndroidAppConfig): Uint8Array {
  const files = generateAndroidProjectFiles(config);
  return createZipBytes(
    files.map((file) => ({
      path: `BookPenMouse-Android/${file.path}`,
      content: file.content,
    }))
  );
}
