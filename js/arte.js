/* ---------- ilustraciones ---------- */
export function svg(inner){return '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+inner+'</svg>';}
export var ART={
  silla:svg('<circle cx="30" cy="13" r="5"/><path d="M31 19l3 20M34 39H21M21 39v17M32 25l-9 8"/><path d="M34 44h14M48 22v34M36 44v12" opacity=".55"/><path d="M10 30V16M6 20l4-4 4 4" opacity=".8"/>'),
  pared:svg('<path d="M56 6v52" stroke-width="5" opacity=".55"/><circle cx="40" cy="14" r="5"/><path d="M37 21L28 38M28 38l-7 18M37 22l17-1M37 25l17 2"/>'),
  puente:svg('<path d="M4 57h56" opacity=".45"/><circle cx="9" cy="49" r="5"/><path d="M15 52l18-14M33 38l14-2M47 36l4 20M15 53h14"/><path d="M33 30V20M29 24l4-4 4 4" opacity=".8"/>'),
  talones:svg('<circle cx="24" cy="10" r="5"/><path d="M24 16v22M24 38v13M24 51l7 5M24 23l16 5"/><path d="M42 24v32M42 40h14M56 40v16" opacity=".55"/><path d="M10 50V38M6 42l4-4 4 4" opacity=".8"/>'),
  marcha:svg('<circle cx="32" cy="10" r="5"/><path d="M32 16v21M32 37v20M32 37l13 2M45 39v12M32 22l-9 9M32 22l9 8"/>'),
  bisagra:svg('<path d="M4 57h56" opacity=".45"/><circle cx="50" cy="20" r="5"/><path d="M30 56l-5-20M25 36l19-11M43 26l-9 9"/><path d="M12 30h8M12 30l4-4M12 30l4 4" opacity=".8"/>'),
  birddog:svg('<path d="M4 57h56" opacity=".45"/><circle cx="11" cy="31" r="5"/><path d="M17 37h23M18 38l-2 18M40 37v19M40 38l19 1"/>'),
  camina:svg('<circle cx="30" cy="10" r="5"/><path d="M30 16l2 20M32 36l-9 20M32 36l10 18M30 22l-9 9M30 22l10 8"/><path d="M6 58h8M50 58h8" opacity=".45"/>'),
  movil:svg('<circle cx="32" cy="14" r="5"/><path d="M32 20v19M32 39l-6 18M32 39l6 18M32 25l-12-9M32 25l12-9"/><path d="M12 26a9 9 0 010-16M52 26a9 9 0 000-16" opacity=".7"/>'),
  flexion:svg('<path d="M4 57h56" opacity=".45"/><circle cx="10" cy="32" r="5"/><path d="M16 36l38 14M16 36v21M54 50v7"/>'),
  inclinada:svg('<path d="M4 57h56" opacity=".45"/><path d="M4 34h18v23" opacity=".55"/><circle cx="12" cy="16" r="5"/><path d="M18 20l34 30M18 20v10M52 50v7"/>'),
  plancha:svg('<path d="M4 57h56" opacity=".45"/><circle cx="9" cy="34" r="5"/><path d="M15 38l39 12M15 38l3 19M54 50v7M10 57h14"/>'),
  zancada:svg('<path d="M4 57h56" opacity=".45"/><circle cx="30" cy="9" r="5"/><path d="M30 15v21M30 36l-14 4v17M30 36l14 6 8 15M30 21l-8 10M30 21l8 10"/>'),
  descanso:svg('<path d="M38 12a19 19 0 1014 30A15 15 0 0138 12z"/><path d="M12 12h8l-8 9h8M26 6h5l-5 6h5" stroke-width="2.4" opacity=".7"/>')
};
