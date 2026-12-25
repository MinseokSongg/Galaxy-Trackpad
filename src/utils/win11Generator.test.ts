import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWindowsMousePadBat } from './win11Generator.ts';

test('generateWindowsMousePadBat generates CRLF standalone launcher with C# 5.0 WebSocket, SendInput, and valid phone JS', () => {
  const bat = generateWindowsMousePadBat({
    localPort: 8765,
    mouseSensitivity: 1.8,
    hoverEnabled: false,
  });

  assert.ok(bat.startsWith('@echo off\r\n'));
  assert.ok(!bat.startsWith('\uFEFF'));
  assert.ok(bat.includes('cd /d "%~dp0"'));
  assert.ok(bat.includes('-ExecutionPolicy Bypass'));
  assert.ok(bat.includes("$m='#PS_'+'START'"));
  assert.equal(bat.split('#PS_START').length - 1, 1);

  assert.ok(bat.includes('netsh advfirewall firewall add rule'));
  assert.ok(bat.includes('SendInput'));
  assert.ok(bat.includes('SetProcessDPIAware'));
  assert.ok(bat.includes('GetCursorPos'));
  assert.ok(bat.includes('SetCursorPos'));
  assert.ok(bat.includes('ClipCursor'));
  assert.ok(bat.includes('EscapeToPc'));
  assert.ok(bat.includes('GuardEdge'));
  assert.ok(bat.includes('258EAFA5-E914-47DA-95CA-C5AB0DC85B11'));
  assert.ok(bat.includes('appleAccel'));
  assert.ok(bat.includes('edgeAndMomentumLoop'));
  assert.ok(bat.includes('makeOneEuro'));
  assert.ok(bat.includes('soft-land'));
  assert.ok(bat.includes('toPadPt'));
  assert.ok(bat.includes("e.pointerType==='mouse'"));

  const padHtmlStart = bat.indexOf('PadHtmlBytes = Encoding.UTF8.GetBytes');
  assert.ok(padHtmlStart > 0);
  const scriptOpen = bat.indexOf('<script>', padHtmlStart);
  const scriptClose = bat.indexOf('</script>', scriptOpen);
  assert.ok(scriptOpen > padHtmlStart && scriptClose > scriptOpen);
  const embeddedJs = bat.slice(scriptOpen + '<script>'.length, scriptClose).replace(/""/g, '"');
  assert.doesNotThrow(() => new Function(embeddedJs));

  const csharpStart = bat.indexOf("$csharp = @'");
  assert.ok(csharpStart > 0 && padHtmlStart > csharpStart);
  const csharpLogic = bat.slice(csharpStart, padHtmlStart);
  assert.ok(!csharpLogic.includes('$"'));
  assert.ok(!csharpLogic.includes('?.'));
  assert.ok(!csharpLogic.includes('=>'));
});
