import { renderFoodObject } from './renderObject';
import { formatError, formatPct, getGrade } from './score';
import type { CutResult, FoodObjectDef } from './types';

export interface ResultCardInput {
  obj: FoodObjectDef;
  targetLeftPct: number;
  cutResult: CutResult;
  errorPct: number;
  nickname?: string;
  challengeUrl: string;
  isChallengeMode?: boolean;
  friendErrorPct?: number;
  outcome?: 'win' | 'lose' | 'draw';
}

export interface GeneratedResultCard {
  dataUrl: string;
  blob: Blob | null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a crisp 720x900 PNG challenge card directly inside the browser (no server).
 */
export async function generateResultCard(
  input: ResultCardInput,
): Promise<GeneratedResultCard> {
  const width = 720;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  const grade = getGrade(input.errorPct);
  const targetRightPct = 100 - input.targetLeftPct;

  // Warm studio background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#fbf6ec');
  bgGrad.addColorStop(1, '#ede1cd');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Inner cream card frame
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(72, 50, 26, 0.12)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Header brand + badge
  ctx.fillStyle = '#8b7760';
  ctx.font = '700 24px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CUT & CHALLENGE', width / 2, 98);

  // Target ratio pill
  drawRoundedRect(ctx, width / 2 - 132, 126, 264, 58, 29);
  ctx.fillStyle = '#231f1b';
  ctx.fill();
  ctx.fillStyle = '#fff9ee';
  ctx.font = '800 30px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(`${input.targetLeftPct} : ${targetRightPct}`, width / 2, 165);

  // Cutting board stage circle for rendered sliced food
  ctx.save();
  drawRoundedRect(ctx, 84, 212, width - 168, 300, 28);
  ctx.fillStyle = '#f5ead7';
  ctx.fill();
  ctx.strokeStyle = '#e5d4b7';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.translate(width / 2, 362);
  renderFoodObject(ctx, {
    obj: input.obj,
    scale: 122,
    cutLine: input.cutResult.line,
    span: input.cutResult.intersectionSpan,
    splitProgress: 1,
    splitNormal: input.cutResult.normal,
  });
  ctx.restore();

  // Split actual ratio pills under food
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '700 22px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(
    `${input.obj.name}  ·  ${formatPct(input.cutResult.leftPct)} / ${formatPct(input.cutResult.rightPct)}`,
    width / 2,
    552,
  );

  // Main error metric
  const senderPrefix = input.nickname ? `${input.nickname}의 오차` : '내 오차';
  ctx.fillStyle = '#7e6f5d';
  ctx.font = '600 26px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(senderPrefix, width / 2, 608);

  ctx.fillStyle = '#231f1b';
  ctx.font = '900 84px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(formatError(input.errorPct), width / 2, 694);

  // Grade pill
  drawRoundedRect(ctx, width / 2 - 140, 718, 280, 48, 24);
  ctx.fillStyle = grade.bg;
  ctx.fill();
  ctx.fillStyle = grade.color;
  ctx.font = '800 24px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(grade.label, width / 2, 750);

  // Challenge hook line
  ctx.fillStyle = '#e04f3e';
  ctx.font = '800 28px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  const hook =
    input.isChallengeMode && input.outcome === 'win'
      ? '복수전 해볼래요? 이길 수 있어요?'
      : '이길 수 있어요? 링크 눌러 바로 도전!';
  ctx.fillText(hook, width / 2, 810);

  // Clean short host label
  let shortHost = 'cut-challenge.vercel.app';
  try {
    shortHost = new URL(input.challengeUrl).host || shortHost;
  } catch {
    // keep fallback
  }
  ctx.fillStyle = '#a0917e';
  ctx.font = '600 18px "Pretendard", "Noto Sans KR", system-ui, sans-serif';
  ctx.fillText(shortHost, width / 2, 845);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );

  return { dataUrl, blob };
}
