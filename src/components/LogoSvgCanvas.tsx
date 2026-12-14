'use client';

export type PreviewSurface = 'light' | 'grid' | 'dark';

interface LogoSvgCanvasProps {
  svg: string;
  surface?: PreviewSurface;
  className?: string;
}

export function LogoSvgCanvas({ svg, surface = 'light', className = '' }: LogoSvgCanvasProps) {
  const surfaceClass =
    surface === 'grid'
      ? 'ui-transparency-surface'
      : surface === 'dark'
        ? 'bg-[#0e101a]'
        : 'bg-white';

  return (
    <div
      className={`logo-svg-host relative flex items-center justify-center overflow-hidden rounded-xl p-5 transition-colors duration-200 ${surfaceClass} ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
