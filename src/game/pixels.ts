// Furniture the sprite set does not include, drawn from character maps.
const PALETTE: Record<string, string> = {
  k: '#20233a', d: '#2e3252', s: '#4a5078', l: '#8f9ac0', w: '#f3ead6', y: '#f2b134', o: '#d9793d',
  r: '#a63446', p: '#ff6fb5', g: '#58c08a', b: '#5aa9e6', v: '#b48cf2', n: '#c98e5a', m: '#8a5a3c',
};

export const PIXEL_ART: Record<string, string[]> = {
  duck: ['....yyy.', '...yyky.', '...yyyoo', 'y..yyyy.', 'yyyyyyy.', '.yyyyyy.', '..yyyy..'],
  arcade: [
    '..kkkkkkkkkkkk..', '..kppppppppppk..', '..kpywpywpywpk..', '..kppppppppppk..', '..kddddddddddk..', '..kdkkkkkkkkdk..',
    '..kdkbkkkkgkdk..', '..kdkkkykkkkdk..', '..kdkkyyykkkdk..', '..kdkgkkkkbkdk..', '..kdkkkkkkkkdk..', '..kddddddddddk..',
    '.kssssssssssssk.', '.ksrssssygsbssk.', '.kssssssssssssk.', '..kddddddddddk..', '..kdvvddddvvdk..', '..kddvvddvvddk..',
    '..kdddvvvvdddk..', '..kddddvvddddk..', '..kddddddddddk..', '..kddddddddddk..', '..kkkkkkkkkkkk..', '..kk........kk..',
  ],
  rack: [
    '.kkkkkkkkkkkkkk.', '.kddddddddddddk.', '.kdssssssssssdk.', '.kdsgsgsllllsdk.', '.kdssssssssssdk.', '.kddddddddddddk.',
    '.kdssssssssssdk.', '.kdsgsysllllsdk.', '.kdssssssssssdk.', '.kddddddddddddk.', '.kdssssssssssdk.', '.kdsbsgsllllsdk.',
    '.kdssssssssssdk.', '.kddddddddddddk.', '.kdssssssssssdk.', '.kdsgsgsllllsdk.', '.kdssssssssssdk.', '.kddddddddddddk.',
    '.kdssssssssssdk.', '.kdsysgsllllsdk.', '.kdssssssssssdk.', '.kddddddddddddk.', '.kkkkkkkkkkkkkk.', '..kk........kk..',
  ],
  cat: ['.o.....o.o..', '.o.....ooo..', '.o....okoko.', '..oooooooooo', '..owooowoow.', '..oooooooo..', '..o.o..o.o..'],
  gpurack: [
    'kkkkkkkkkkkkkkkkkk', 'kddddddddddddddddk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kddddddddddddddddk',
    'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kddddddddddddddddk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk',
    'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kddddddddddddddddk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kdkkkkkkkkkkkkkkdk', 'kddddddddddddddddk', 'kkkkkkkkkkkkkkkkkk', '.kk............kk.',
  ],
  blade: ['ssssssssssssss', 'sllslsllslslls', 'sllslsllslslls', 'ssssssssssssss'],
  bubble: ['..kkkkkkkkk..', '.kwwwwwwwwwk.', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', 'kwwwwwwwwwwwk', '.kwwwwwwwwwk.', '..kkkwwwkkk..', '....kwwk.....', '.....kk......'],
  idea: ['.yyyyy.', 'yyyyyyy', 'yyyyyyy', '.yyyyy.', '..yyy..', '..sss..', '..sss..'],
  tip: ['.yyyyy.', 'yyoooyy', 'yoyyyoy', 'yoyyyyy', 'yoyyyoy', 'yyoooyy', '.yyyyy.'],
  cheer: ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  neon: [
    'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk', 'k...........................k', 'k.ppp.p.p.ppp.ppp...bbb.bbb.k', 'k.p...p.p..p..p.p....b...b..k',
    'k.ppp.ppp..p..ppp....b...b..k', 'k...p.p.p..p..p......b...b..k', 'k.ppp.p.p.ppp.p.....bbb..b..k', 'k...........................k', 'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
  ],
};

export function drawPixels(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, flip = false) {
  const rows = PIXEL_ART[id];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = PALETTE[row[i]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x) + (flip ? row.length - 1 - i : i), Math.round(y) + j, 1, 1);
    }
  });
}
