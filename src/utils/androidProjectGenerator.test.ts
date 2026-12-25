import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_ANDROID_APP_CONFIG,
  buildAndroidProjectZipBytes,
  generateAndroidProjectFiles,
  sanitizePackageName,
} from './androidProjectGenerator';

test('sanitizePackageName enforces valid lowercase Java/Kotlin package identifiers', () => {
  assert.equal(sanitizePackageName('Com.BookPen.SPen-Mouse!'), 'com.bookpen.spenmouse');
  assert.equal(sanitizePackageName('invalidonlyone'), DEFAULT_ANDROID_APP_CONFIG.packageName);
  assert.equal(sanitizePackageName('com.123.app'), 'com.a123.app');
});

test('generateAndroidProjectFiles produces spec-verified USB HID mouse descriptor and native S Pen APIs', () => {
  const files = generateAndroidProjectFiles({
    ...DEFAULT_ANDROID_APP_CONFIG,
    bluetoothDeviceName: 'Galaxy S26 Ultra Mouse',
    maxHoverDistanceMm: 14,
    defaultSensitivity: 2.1,
  });

  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const manifest = byPath.get('app/src/main/AndroidManifest.xml');
  assert.ok(manifest, 'AndroidManifest.xml must exist');
  assert.match(manifest, /BLUETOOTH_CONNECT/);
  assert.match(manifest, /BLUETOOTH_ADVERTISE/);
  assert.match(manifest, /BLUETOOTH_SCAN/);

  const hid = byPath.get('app/src/main/java/com/bookpen/spenmouse/HidDescriptor.kt');
  assert.ok(hid, 'HidDescriptor.kt must exist');
  // Verify standard USB HID Usage X (0x09, 0x30), Y (0x09, 0x31), Wheel (0x09, 0x38), Report ID 1
  assert.match(hid, /0x85\.toByte\(\), 0x01\.toByte\(\)/);
  assert.match(hid, /0x09\.toByte\(\), 0x30\.toByte\(\)/);
  assert.match(hid, /0x09\.toByte\(\), 0x31\.toByte\(\)/);
  assert.match(hid, /0x09\.toByte\(\), 0x38\.toByte\(\)/);

  const btCtrl = byPath.get(
    'app/src/main/java/com/bookpen/spenmouse/BluetoothHidMouseController.kt'
  );
  assert.ok(btCtrl, 'BluetoothHidMouseController.kt must exist');
  assert.match(btCtrl, /BluetoothHidDeviceAppSdpSettings/);
  assert.match(btCtrl, /Galaxy S26 Ultra Mouse/);
  assert.match(btCtrl, /onGetReport/);

  const padView = byPath.get('app/src/main/java/com/bookpen/spenmouse/SPenMousePadView.kt');
  assert.ok(padView, 'SPenMousePadView.kt must exist');
  assert.match(padView, /appleBallistics/);
  assert.match(padView, /edgeMotionEnabled/);
  assert.match(padView, /ACTION_POINTER_DOWN/);
  assert.match(padView, /ACTION_HOVER_MOVE/);
  assert.match(padView, /AXIS_DISTANCE/);
  assert.match(padView, /BUTTON_STYLUS_PRIMARY/);
  assert.match(padView, /getHistoricalX/);
  assert.match(padView, /systemGestureExclusionRects/);
  assert.match(padView, /14\.0f/);
  assert.match(padView, /2\.1f/);

  const workflow = byPath.get('.github/workflows/build-apk.yml');
  assert.ok(workflow, 'GitHub Actions APK workflow must exist');
  assert.match(workflow, /gradle assembleDebug/);
});

test('Wi-Fi fallback exclusion omits WifiWebSocketClient and INTERNET permission cleanly', () => {
  const files = generateAndroidProjectFiles({
    ...DEFAULT_ANDROID_APP_CONFIG,
    includeWifiFallback: false,
  });

  const paths = files.map((f) => f.path);
  assert.equal(
    paths.some((p) => p.endsWith('WifiWebSocketClient.kt')),
    false
  );

  const manifest = files.find((f) => f.path.endsWith('AndroidManifest.xml'))?.content ?? '';
  assert.doesNotMatch(manifest, /android\.permission\.INTERNET/);
});

test('buildAndroidProjectZipBytes generates a valid ZIP archive verified by unzip -t', () => {
  const bytes = buildAndroidProjectZipBytes(DEFAULT_ANDROID_APP_CONFIG);
  assert.ok(bytes.byteLength > 10_000, 'ZIP should contain the full project sources');

  const tmpPath = join(tmpdir(), `bookpen_android_project_${Date.now()}.zip`);
  writeFileSync(tmpPath, bytes);
  try {
    const out = execFileSync('unzip', ['-t', tmpPath], { encoding: 'utf8' });
    assert.match(out, /No errors detected/i);
    assert.match(out, /BookPenMouse-Android\/app\/build\.gradle\.kts/);
    assert.match(out, /BookPenMouse-Android\/app\/src\/main\/AndroidManifest\.xml/);
    assert.match(out, /BookPenMouse-Android\/\.github\/workflows\/build-apk\.yml/);
  } finally {
    unlinkSync(tmpPath);
  }
});
