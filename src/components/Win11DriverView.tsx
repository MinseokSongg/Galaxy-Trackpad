import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, Download } from 'lucide-react';
import { generateWindowsMousePadBat } from '../utils/win11Generator';

export function Win11DriverView() {
  const [localPort, setLocalPort] = useState(8765);
  const [mouseSensitivity, setMouseSensitivity] = useState(1.6);
  const [edgeGuard, setEdgeGuard] = useState(true);
  const [hoverEnabled, setHoverEnabled] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const generatedCode = useMemo(
    () =>
      generateWindowsMousePadBat({
        localPort,
        mouseSensitivity,
        hoverEnabled,
        edgeGuard,
      }),
    [localPort, mouseSensitivity, hoverEnabled, edgeGuard]
  );

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'BookPen_MousePad.bat';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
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
          Windows 11 실행 파일
        </h1>
        <p className="text-sm text-slate-600">
          노트북에 <code className="font-mono">BookPen_MousePad.bat</code> 1개만 받아 더블클릭하고, 같은 Wi-Fi의 폰 브라우저에서 표시된 주소를 여세요.
        </p>
      </div>

      <section
        aria-label="실행 파일 설정"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="local-port" className="block text-xs font-medium text-slate-700 mb-1">
              로컬 포트
            </label>
            <input
              id="local-port"
              type="number"
              min={1024}
              max={65535}
              value={localPort}
              onChange={(e) => setLocalPort(Number(e.target.value) || 8765)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="win11-mouse-sens" className="font-medium text-slate-700">
                기본 커서 감도
              </label>
              <span className="font-mono tabular-nums text-slate-700">
                {mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="win11-mouse-sens"
              type="range"
              min="0.6"
              max="3.6"
              step="0.1"
              value={mouseSensitivity}
              onChange={(e) => setMouseSensitivity(Number(e.target.value))}
              className="w-full mt-2 accent-blue-700"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={edgeGuard}
              onChange={(e) => setEdgeGuard(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-700"
            />
            <span>PC 화면 가두기 기본 켜기 (삼성 멀티 컨트롤로 커서가 폰에 갇히는 현상 방지)</span>
          </label>
          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={hoverEnabled}
              onChange={(e) => setHoverEnabled(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-700"
            />
            <span>S펜 호버 이동 기본 켜기 (부가 기능 · 끄면 터치패드 중심)</span>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-testid="win11-download-primary"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            BookPen_MousePad.bat 다운로드
          </button>

          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span>소스 보기</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCode ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <p className="text-xs text-slate-500">
          SmartScreen 경고가 뜨면 [추가 정보] → [실행]을 누르세요. 파이썬이나 외부 설치가 필요 없습니다.
        </p>
      </section>

      {showCode && (
        <section
          aria-label="실행 파일 코드"
          className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-slate-300">
              BookPen_MousePad.bat · :{localPort}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '복사됨' : '복사'}
            </button>
          </div>
          <pre
            data-testid="win11-code-preview"
            className="p-4 text-xs font-mono text-slate-200 leading-relaxed overflow-x-auto max-h-[460px] overflow-y-auto"
          >
            <code>{generatedCode}</code>
          </pre>
        </section>
      )}
    </main>
  );
}
