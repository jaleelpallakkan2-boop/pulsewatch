import React, { useEffect, useRef } from 'react';
import type { PulseStatus } from '../types/emergency';

interface PulseWaveformProps {
  bpm: number;
  pulseStatus: PulseStatus;
  height?: number;
}

export const PulseWaveform: React.FC<PulseWaveformProps> = ({
  bpm,
  pulseStatus,
  height = 56,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;
    const points: number[] = new Array(120).fill(0);

    const strokeColor =
      pulseStatus === 'absent'
        ? '#F43F5E'
        : pulseStatus === 'critical_low'
          ? '#F59E0B'
          : pulseStatus === 'checking'
            ? '#38BDF8'
            : '#10B981';

    const render = () => {
      const width = canvas.width;
      const h = canvas.height;
      const mid = h / 2;

      const rateHz = Math.max(0.5, bpm / 60);
      phase += 0.045 * rateHz;
      const cycle = phase % 1;

      let sample = 0;
      if (pulseStatus === 'absent') {
        // Pulseless flatline / low-amplitude agonal noise
        sample = (Math.random() - 0.5) * 0.06;
      } else if (pulseStatus === 'checking') {
        // Scanning optical PPG oscillation
        sample = Math.sin(phase * Math.PI * 3) * 0.25 + (Math.random() - 0.5) * 0.12;
      } else {
        // Realistic arterial QRS-like PPG complex
        if (cycle > 0.12 && cycle < 0.18) {
          sample = 0.2;
        } else if (cycle >= 0.18 && cycle < 0.22) {
          sample = -0.25;
        } else if (cycle >= 0.22 && cycle < 0.27) {
          sample = 0.92;
        } else if (cycle >= 0.27 && cycle < 0.32) {
          sample = -0.35;
        } else if (cycle >= 0.4 && cycle < 0.52) {
          sample = 0.28 * Math.sin(((cycle - 0.4) / 0.12) * Math.PI);
        } else {
          sample = (Math.random() - 0.5) * 0.03;
        }
        if (pulseStatus === 'critical_low') {
          sample *= 0.45;
        }
      }

      points.push(sample);
      if (points.length > 120) points.shift();

      ctx.clearRect(0, 0, width, h);

      // Subtle clinical grid baseline
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(width, mid);
      ctx.stroke();

      // Waveform line
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();

      for (let i = 0; i < points.length; i++) {
        const x = (i / (points.length - 1)) * width;
        const y = mid - points[i] * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [bpm, pulseStatus]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={height}
      aria-label="Live arterial pulse waveform"
      className="w-full block"
      style={{ height: `${height}px` }}
    />
  );
};
