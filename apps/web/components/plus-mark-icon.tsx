import type { SVGProps } from 'react';

import { cn } from '@/lib/utils';

/**
 * The Twin Ribbon — Trove Plus's custom mark, drawn on the 24-unit UI icon grid
 * without Lucide. Extends the Keepsake's bar-and-swallowtail geometry with a
 * second companion ribbon, echoing fine travel journals with two bookmarks: one
 * for the journey you are living and one for what you keep.
 *
 * `data-trove-icon` hooks into globals.css so the glyph follows `--icon-stroke`
 * (`1.5px` default, `1.25px` compact, `2px` emphasis) with non-scaling strokes.
 */
export function PlusMarkIcon({ className, ...props }: Readonly<SVGProps<SVGSVGElement>>) {
  return (
    <svg
      fill="none"
      focusable="false"
      height={24}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      width={24}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
      className={cn('shrink-0', className)}
      data-trove-icon=""
    >
      <rect height="3.5" rx="1.25" width="18" x="3" y="4" />
      <path d="M5.5 7.5V20L8.5 17.25L11.5 20V7.5" />
      <path d="M13.5 7.5V16.5L16 14.3L18.5 16.5V7.5" />
    </svg>
  );
}
