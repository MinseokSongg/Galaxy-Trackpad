import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, Download } from 'lucide-react';
import {
  DEFAULT_ANDROID_APP_CONFIG,
  generateAndroidProjectFiles,
  type AndroidAppConfig,
} from '../utils/androidProjectGenerator';
import { createZipBlob } from '../utils/zipBuilder';

export function AndroidAppView() {
  const [config, setConfig] = useState<AndroidAppConfig>(DEFAULT_ANDROID_APP_CONFIG);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const projectFiles = useMemo(() => generateAndroidProjectFiles(config), [config]);

  const activeFile = useMemo(() => {
    const exact = projectFiles.find((f) => f.path === selectedPath);
    return exact ?? projectFiles.find((f) => f.path.endsWith('SPenMousePadView.kt')) ?? projectFiles[0];
  }, [projectFiles, selectedPath]);

  const handleDownloadZip = () => {
    const blob = createZipBlob(
      projectFiles.map((file) => ({
        path: `BookPenMouse-Android/${file.path}`,
        content: file.content,
      }))
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BookPen_Android_App.zip';
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2000);
  };

  const handleCopyActiveFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Android 네이티브 앱
        </h1>
        <p className="text-sm text-slate-600">
          PC 프로그램 없이 Bluetooth HID 하드웨어 마우스로 바로 연결되는 Kotlin 프로젝트입니다. Android Studio에서 열어 S26 Ultra에 설치하세요.
        </p>
      </div>

      <section
        aria-label="Android 앱 설정 및 다운로드"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="android-bt-name" className="block text-xs font-medium text-slate-700 mb-1">
              블루투스 표시 이름
            </label>
            <input
              id="android-bt-name"
              type="text"
              maxLength={32}
              value={config.bluetoothDeviceName}
              onChange={(e) => setConfig((prev) => ({ ...prev, bluetoothDeviceName: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="android-sens" className="font-medium text-slate-700">
                기본 커서 감도
              </label>
              <span className="font-mono tabular-nums text-slate-700">
                {config.defaultSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="android-sens"
              type="range"
              min="0.6"
              max="3.6"
              step="0.1"
              value={config.defaultSensitivity}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, defaultSensitivity: Number(e.target.value) }))
              }
              className="w-full mt-2 accent-blue-700"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.enableProHoverDrag}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, enableProHoverDrag: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700"
            />
            <span>S펜 호버 모드 기본 켜기 (끄면 애플 트랙패드 방식)</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeWifiFallback}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, includeWifiFallback: e.target.checked }))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-700"
            />
            <span>Wi-Fi WebSocket 연결 포함 (BookPen_MousePad.bat 호환)</span>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="android-download-zip"
            onClick={handleDownloadZip}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            {downloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            {downloaded ? 'BookPen_Android_App.zip 저장됨' : 'BookPen_Android_App.zip 다운로드'}
          </button>

          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span>소스 보기 ({projectFiles.length}개 파일)</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCode ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </section>

      {showCode && (
        <section
          aria-label="Android 프로젝트 소스 코드"
          className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="border-b border-slate-800 bg-slate-950/60 px-3 py-2.5">
            <div role="tablist" aria-label="프로젝트 파일" className="flex flex-wrap gap-1.5">
              {projectFiles.map((file) => {
                const shortName =
                  file.path === 'app/build.gradle.kts'
                    ? 'app/build.gradle.kts'
                    : (file.path.split('/').pop() ?? file.path);
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedPath(file.path)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-4">
            <span data-testid="android-active-filepath" className="text-xs font-mono text-slate-300 truncate">
              BookPenMouse-Android/{activeFile?.path}
            </span>
            <button
              type="button"
              onClick={handleCopyActiveFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '복사됨' : '복사'}
            </button>
          </div>

          <pre
            data-testid="android-code-preview"
            className="p-4 text-xs font-mono text-slate-200 leading-relaxed overflow-x-auto max-h-[460px] overflow-y-auto"
          >
            <code>{activeFile?.content ?? ''}</code>
          </pre>
        </section>
      )}
    </main>
  );
}
