import { artworkInks } from '../../lib/artworkInks';
import type { GarmentColorway, PresetArtwork, UploadedArtwork } from '../../../shared/types';

interface ArtworkGraphicProps {
  preset: PresetArtwork;
  upload: UploadedArtwork | null;
  /** Fabric the artwork sits on; decides ink and accent colors. Omit for neutral thumbnails. */
  colorway?: GarmentColorway;
  className?: string;
}

export function ArtworkGraphic({ preset, upload, colorway, className = 'h-full w-full' }: ArtworkGraphicProps) {
  if (upload) {
    return (
      <img
        src={upload.url}
        alt={`Uploaded artwork: ${upload.fileName}`}
        className={`${className} pointer-events-none object-contain select-none`}
        draggable={false}
      />
    );
  }

  const { ink, accent, subtle } = artworkInks(colorway);
  const svgProps = {
    viewBox: '0 0 180 180',
    className,
    role: 'img',
    'aria-label': preset.name,
    fontFamily: 'var(--font-sans)',
  } as const;

  switch (preset.type) {
    case 'crest':
      return (
        <svg {...svgProps}>
          <circle cx="90" cy="90" r="76" fill="none" stroke={accent} strokeWidth="6" />
          <circle cx="90" cy="90" r="66" fill="none" stroke={ink} strokeWidth="1.75" />
          <text x="90" y="83" textAnchor="middle" fill={ink} fontWeight="800" fontSize="26">
            DSGN
          </text>
          <text x="90" y="109" textAnchor="middle" fill={ink} fontWeight="800" fontSize="26">
            KRFT
          </text>
          <text x="90" y="129" textAnchor="middle" fill={subtle} fontWeight="600" fontSize="7.5" letterSpacing="1.2">
            STUDIO · EST 2026
          </text>
        </svg>
      );

    case 'arch':
      return (
        <svg {...svgProps}>
          <defs>
            <path id={`arch-${preset.id}`} d="M 26 112 A 64 64 0 0 1 154 112" />
          </defs>
          <text fill={ink} fontWeight="800" fontSize="22" letterSpacing="3">
            <textPath href={`#arch-${preset.id}`} startOffset="50%" textAnchor="middle">
              STUDIO
            </textPath>
          </text>
          <path d="M 90 96 l 7 14 15 2 -11 10 3 15 -14 -7 -14 7 3 -15 -11 -10 15 -2 z" fill={accent} />
          <text x="90" y="160" textAnchor="middle" fill={ink} fontWeight="800" fontSize="24" letterSpacing="4">
            2026
          </text>
        </svg>
      );

    case 'grid':
      return (
        <svg {...svgProps}>
          <rect x="22" y="22" width="136" height="136" fill="none" stroke={ink} strokeWidth="4" />
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2].map((c) => {
              const x = 38 + c * 38;
              const y = 38 + r * 38;
              const key = `${r}-${c}`;
              if ((r + c) % 2 === 0)
                return <circle key={key} cx={x + 14} cy={y + 14} r="12" fill={r === 1 && c === 1 ? accent : ink} />;
              return <rect key={key} x={x + 3} y={y + 3} width="22" height="22" fill="none" stroke={ink} strokeWidth="3" />;
            }),
          )}
        </svg>
      );

    case 'monogram':
      return (
        <svg {...svgProps}>
          <rect x="18" y="18" width="144" height="144" rx="20" fill="none" stroke={accent} strokeWidth="6" />
          <text x="90" y="118" textAnchor="middle" fill={ink} fontWeight="900" fontSize="84" letterSpacing="-6">
            DK
          </text>
          <text x="90" y="146" textAnchor="middle" fill={subtle} fontWeight="700" fontSize="9" letterSpacing="3">
            HEAVY GOODS
          </text>
        </svg>
      );
  }
}
