import React, { useState } from 'react';
import { Download, Watch, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showWatchGuide, setShowWatchGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs font-medium text-emerald-400 whitespace-nowrap shrink-0">
        Installed as App
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowWatchGuide(true);
      }
      return;
    }
    setShowWatchGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="min-h-[40px] inline-flex items-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
      >
        {isInstallable ? <Download className="w-4 h-4" /> : <Watch className="w-4 h-4" />}
        <span>{isInstallable ? 'Install Watch App' : 'Install on Watch'}</span>
      </button>

      {showWatchGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="watch-install-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-slate-800 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/pwa-192x192.png"
                  alt="PulseWatch app logo"
                  width={48}
                  height={48}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl border border-slate-700 shrink-0"
                />
                <div>
                  <h3 id="watch-install-title" className="text-lg font-semibold text-white">
                    Install PulseWatch on Your Watch
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Offline-ready standalone wearable installation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWatchGuide(false)}
                aria-label="Close installation instructions"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              {isIOS ? (
                <div className="bg-[#0B0F17] border border-slate-800 rounded-xl p-4 space-y-2">
                  <p className="font-semibold text-white">iPhone &amp; Apple Watch Companion</p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    1. Open this page in Safari and tap the <strong className="text-slate-200">Share</strong> button.
                    <br />
                    2. Scroll down and tap <strong className="text-slate-200">Add to Home Screen</strong>.
                    <br />
                    3. Launch PulseWatch standalone for haptic and audio CPR alerts.
                  </p>
                </div>
              ) : (
                <div className="bg-[#0B0F17] border border-slate-800 rounded-xl p-4 space-y-2">
                  <p className="font-semibold text-white">Wear OS / Android Smartwatch Browser</p>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    1. Open this URL in Samsung Internet or Chrome on your smartwatch.
                    <br />
                    2. Open the browser menu and select <strong className="text-slate-200">Install app</strong> or <strong className="text-slate-200">Add to Home screen</strong>.
                    <br />
                    3. Switch the app to <strong className="text-slate-200">Watch Fullscreen</strong> mode for one-tap SOS and pulse check.
                  </p>
                </div>
              )}

              <div className="bg-[#0B0F17] border border-slate-800 rounded-xl p-4 space-y-1.5">
                <p className="font-semibold text-white text-xs">Offline &amp; Hardware Readiness</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Service worker caching is active so CPR voice instructions, emergency siren, and your saved emergency contacts remain accessible even without internet.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowWatchGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium transition-colors px-4 py-2.5"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
